import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import cases from "../grammar/standards.json";
import { corpus } from "../src/cli/corpus";
import { files, isFolder, isUrl, label, moment, records, runs, since, unique } from "../src/cli/sources";
import type { TracedRun } from "../src/standards/runs";

const ARCHIVE = fileURLToPath(new URL("../grammar/inspect.eval", import.meta.url));
const lines = (path: string, items: object[]) => writeFileSync(path, items.map((item) => JSON.stringify(item)).join("\n"));

function stored(entries: [name: string, content: string][]): Buffer {
  const [locals, centrals]: [Buffer[], Buffer[]] = [[], []];
  let at = 0;
  for (const [name, content] of entries) {
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt32LE(content.length, 20);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(at, 42);
    locals.push(local, Buffer.from(name + content));
    centrals.push(central, Buffer.from(name));
    at += local.length + name.length + content.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

let messages = 0;

const claude = (type: "user" | "assistant", content: unknown, extra: object = {}) => ({
  type,
  sessionId: "s",
  uuid: String((messages += 1)),
  timestamp: "2026-11-25T10:00:00Z",
  message: { role: type, content },
  isSidechain: false,
  ...extra,
});

describe("files", () => {
  it("reads the samples of an Inspect archive", async () => {
    const inspect = cases.find((each) => each.reader === "inspect");
    expect((await runs(ARCHIVE)).map((run) => [run.id, run.process])).toEqual([["s1:1", inspect?.expected]]);
    expect(await records(ARCHIVE)).toHaveLength(1);
  });

  it("reads the samples of an archive in order, also when they are not compressed", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "agentwatch-files-")), "two.eval");
    writeFileSync(
      path,
      stored([
        ["samples/b.json", '{"process":"tool"}'],
        ["header.json", "{}"],
        ["samples/a.json", '{"process":"model"}'],
      ]),
    );
    expect(await records(path)).toEqual([{ process: "model" }, { process: "tool" }]);
    writeFileSync(path, stored([["samples/a.json", "{}"]]).subarray(0, 60));
    expect(await records(path)).toEqual([]);
  });

  it("reads an empty file as no records", async () => {
    const empty = join(mkdtempSync(join(tmpdir(), "agentwatch-files-")), "empty.jsonl");
    writeFileSync(empty, "");
    expect(await records(empty)).toEqual([]);
  });

  it("reads a URL as it reads a file, archives included, and says when it cannot", async () => {
    const served = new Map([
      ["/runs.jsonl", Buffer.from('{"id":"1","process":"model -> tool"}\n')],
      ["/task.eval", readFileSync(ARCHIVE)],
    ]);
    const server = createServer((request, response) => {
      const body = served.get(request.url ?? "");
      response.writeHead(body ? 200 : 404).end(body);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      expect(isUrl(root) && !isUrl("runs.jsonl")).toBe(true);
      expect((await runs(`${root}/runs.jsonl`)).map((run) => run.process)).toEqual(["model -> tool"]);
      expect(await records(`${root}/task.eval`)).toHaveLength(1);
      await expect(records(`${root}/missing.jsonl`)).rejects.toThrow(/cannot fetch .*missing\.jsonl: 404/);
    } finally {
      server.close();
    }
  });

  it("reads a Claude Code session with the sub-agent sessions beside it", async () => {
    const folder = mkdtempSync(join(tmpdir(), "agentwatch-files-"));
    const task = { type: "tool_use", id: "t1", name: "Task", input: { subagent_type: "Explore" } };
    lines(join(folder, "s.jsonl"), [
      claude("user", "Look around."),
      claude("assistant", [task]),
      claude("user", [{ type: "tool_result", tool_use_id: "t1" }], { toolUseResult: { agentId: "a1" } }),
    ]);
    mkdirSync(join(folder, "s", "subagents"), { recursive: true });
    const side = { isSidechain: true, agentId: "a1" };
    lines(join(folder, "s", "subagents", "agent-a1.jsonl"), [
      claude("user", "Look around.", side),
      claude("assistant", [{ type: "tool_use", id: "g", name: "Glob", input: {} }], side),
      claude("user", [{ type: "tool_result", tool_use_id: "g" }], side),
    ]);
    const [run] = await runs(join(folder, "s.jsonl"));
    expect(run.process).toBe("human -> model -> agent.Explore{ model -> tool.Glob }");
    writeFileSync(join(folder, "s", "subagents", "agent-a1.meta.json"), JSON.stringify({ toolUseId: "t1" }));
    lines(join(folder, "s.jsonl"), [claude("user", "Look around."), claude("assistant", [task])]);
    expect((await runs(join(folder, "s.jsonl")))[0].process).toBe(run.process);
    expect(files(folder)).toEqual([join(folder, "s.jsonl")]);
  });

  it("lists the traces of a folder, and keeps the ids of its files apart", async () => {
    const folder = mkdtempSync(join(tmpdir(), "agentwatch-files-"));
    mkdirSync(join(folder, "nested"));
    writeFileSync(join(folder, "a.jsonl"), '{"id":"1","process":"model -> tool"}');
    writeFileSync(join(folder, "nested", "b.json"), '{"id":"1","process":"model"}');
    writeFileSync(join(folder, "notes.txt"), '{"id":"2","process":"tool"}');
    expect(isFolder(folder) && !isFolder(join(folder, "a.jsonl"))).toBe(true);
    expect(files(folder)).toEqual([join(folder, "a.jsonl"), join(folder, "nested", "b.json")]);
    const found = await corpus({ sources: [folder] });
    expect(found.map((run) => [run.id, run.process])).toEqual([
      ["1", "model -> tool"],
      ["b/1", "model"],
    ]);
  });

  it("names a source after its file or folder", () => {
    expect([label("runs/before.jsonl"), label("logs/"), label("trace.eval")]).toEqual(["before", "logs", "trace"]);
    const earlier = [{ id: "1", process: "model", time: [null] }];
    expect(unique(earlier, [...earlier, { id: "2", process: "tool", time: [null] }], "b").map((run) => run.id)).toEqual(["b/1", "2"]);
  });
});

describe("since", () => {
  const dated: TracedRun[] = [
    { id: "old", process: "model", time: [[1_000, 1_001]] },
    { id: "new", process: "model", time: [[90_000, 90_001]] },
    { id: "untimed", process: "model", time: [null] },
  ];

  it("keeps runs that start late enough, and runs without times", () => {
    const untimed = vi.fn();
    expect(since(dated, moment("1d", 100_000), untimed).map((run) => run.id)).toEqual(["new", "untimed"]);
    expect(since(dated, moment("48h", 100_000), untimed).map((run) => run.id)).toEqual(["old", "new", "untimed"]);
    expect(since(dated, moment("1970-01-01T12:00:00Z", 0), untimed).map((run) => run.id)).toEqual(["new", "untimed"]);
    expect(since(dated, moment("1970-01-01T12:00", 0), untimed).map((run) => run.id)).toEqual(["new", "untimed"]);
    expect(since(dated, moment("1970-01-01T13:00:00+01:00", 0), untimed).map((run) => run.id)).toEqual(["new", "untimed"]);
    expect(since(dated, moment("1970-01-02", 0), untimed).map((run) => run.id)).toEqual(["new", "untimed"]);
    expect(untimed).toHaveBeenCalledWith(1);
    expect(since(dated.slice(0, 2), moment("1d", 100_000), untimed)).toHaveLength(1);
    expect(untimed).toHaveBeenCalledTimes(6);
  });

  it("rejects what is neither a date nor a span", () => {
    for (const when of ["soon", "Dec 1 2026", "2026-13-45"]) expect(() => moment(when, 0)).toThrow(/--since expects a date/);
  });
});
