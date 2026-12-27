import { EventEmitter } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isColored, paint } from "../src/cli/ansi";
import { compare } from "../src/cli/compare";
import { find } from "../src/cli/find";
import { parsed, type Options } from "../src/cli/options";
import { show } from "../src/cli/show";
import { span } from "../src/text/line";
import { pathOf } from "../evaluation/runs";

const spawned = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ spawn: spawned }));
spawned.mockImplementation(() => new ChildProcess());

class ChildProcess extends EventEmitter {
  unref() {
    this.emit("error", new Error("no browser"));
  }
}

const folder = mkdtempSync(join(tmpdir(), "agentwatch-commands-"));
const home = join(folder, "home");
const at = (name: string) => join(folder, name);
const optionsOf = (...args: string[]): Options => {
  const { positionals, ...flags } = parsed(args);
  return { ...flags, sources: positionals };
};

async function onTerminal(stream: NodeJS.WriteStream, act: () => Promise<unknown>): Promise<void> {
  const real = Object.getOwnPropertyDescriptor(stream, "isTTY");
  Object.defineProperty(stream, "isTTY", { value: true, configurable: true });
  try {
    await act();
  } finally {
    if (real) Object.defineProperty(stream, "isTTY", real);
    else Reflect.deleteProperty(stream, "isTTY");
  }
}

let printed: string[];

beforeEach(() => {
  printed = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => void printed.push(line));
  vi.spyOn(process, "cwd").mockReturnValue("/work/app");
  vi.stubEnv("CLAUDE_CONFIG_DIR", home);
  vi.stubEnv("CODEX_HOME", home);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

writeFileSync(at("runs.jsonl"), '{"id":"a","process":"model -> tool.x@a! -> model -> tool.x@a!"}\n{"id":"b","process":"human -> model"}\n');
writeFileSync(at("small.jsonl"), '{"task":"fix","process":"tool.Edit -> tool.Read"}\n');
writeFileSync(at("events.jsonl"), '{"run":"r","who":"tool","what":"grep"}\n');

describe("commands", () => {
  it("prints the last run of a file or folder", async () => {
    expect(await show(optionsOf(at("runs.jsonl")))).toBe(0);
    expect(printed).toEqual(["b", "1 prompt", "", "❯ 1        answer", "  answer"]);
    printed = [];
    await show(optionsOf(at("events.jsonl"), "--grammar", "--trace", '{"run":"run","actor":"who","name":"what"}'));
    expect(printed.at(-1)).toBe("tool.grep");
    mkdirSync(at("mixed"));
    writeFileSync(at("mixed/run.jsonl"), '{"id":"r","process":"tool.found"}\n');
    writeFileSync(at("mixed/started.jsonl"), "");
    await show(optionsOf(at("mixed"), "--grammar"));
    expect(printed.at(-1)).toBe("tool.found");
  });

  it("says when there is nothing to show or search", async () => {
    await expect(show(optionsOf())).rejects.toThrow("no runs found");
    await expect(show(optionsOf(at("nowhere")))).rejects.toThrow("no such session, file or folder");
    await expect(show(optionsOf("a", "b"))).rejects.toThrow("show takes one session, file or folder");
    await expect(find(optionsOf("tool"))).rejects.toThrow("no Claude Code or Codex sessions of this folder");
  });

  it("reads the sessions of the folder when no source is named", async () => {
    const project = join(home, "projects", "-work-app");
    mkdirSync(project, { recursive: true });
    for (const name of ["one", "two"]) writeFileSync(join(project, `${name}.jsonl`), '{"id":"same","process":"model -> tool.Read"}\n');
    expect(await find(optionsOf("tool.Read"))).toBe(0);
    expect(printed.at(-1)).toBe("2 matches in 2 runs");
    await show(optionsOf("--grammar"));
    expect(printed.at(-1)).toBe("model -> tool.Read");
  });

  it("reads several sources, recent runs and runs without their files on request", async () => {
    writeFileSync(at("edits.jsonl"), '{"id":"a","process":"tool.edit@\\"a.ts\\"","time":[[1,2]]}\n{"id":"c","process":"tool.edit@\\"a.ts\\""}\n');
    const warned = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await find(optionsOf('tool@"a.ts"', at("runs.jsonl"), at("edits.jsonl"), "--json"));
    expect(JSON.parse(printed[0])).toMatchObject([{ run: "edits/a" }, { run: "c" }]);
    expect(warned).not.toHaveBeenCalled();
    expect(await find(optionsOf('tool@"a.ts"', at("edits.jsonl"), "--since", "7d", "--no-resources"))).toBe(1);
    expect(printed[1]).toBe("0 matches in 1 run");
    expect(warned).toHaveBeenCalledWith("agentwatch: kept 1 run without times");
  });

  it("tells how far it is in a large folder, and skips files from before a date", async () => {
    mkdirSync(at("many"));
    for (let index = 0; index < 200; index += 1) writeFileSync(at(`many/${index}.jsonl`), '{"process":"tool.many"}\n');
    utimesSync(at("many/0.jsonl"), 1, 1);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const told = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    await onTerminal(process.stderr, () => find(optionsOf("tool.many", at("many"), "--since", "7d", "--count")));
    expect(told.mock.calls.map(([text]) => text)).toEqual(["Reading 0 of 200 files\r", "\r\u001b[2K"]);
    expect(printed.at(-1)).toBe("199 matches in 199 runs");
  });

  it("finds a pattern in every run, as text or as JSON, and shows how to write one", async () => {
    expect(await find(optionsOf("tool!", at("runs.jsonl")))).toBe(0);
    expect(printed).toEqual(["a  tool.x@a!", "a  tool.x@a!", "2 matches in 2 runs"]);
    writeFileSync(at("dated.jsonl"), '{"id":"5e2d6f60-1111-4111-8111-111111111111","process":"tool.z","time":[[1.7e9,1.7e9]]}\n');
    await find(optionsOf("tool", at("dated.jsonl")));
    expect(printed[3]).toMatch(/^5e2d6f60 {2}2023-11-1\d \d\d:\d\d {2}tool\.z$/);
    expect(await find(optionsOf("agent", at("runs.jsonl"), "--json"))).toBe(1);
    expect(printed.at(-1)).toBe("[]");
    expect(await find(optionsOf())).toBe(1);
    expect(printed.at(-1)).toContain("any step");
  });

  it("opens one session by the start of its name", async () => {
    const project = join(home, "projects", "-elsewhere");
    mkdirSync(project, { recursive: true });
    writeFileSync(join(project, "1234abcd.jsonl"), '{"id":"s","process":"human -> tool.y!"}\n');
    expect(await show(optionsOf("1234", "--grammar"))).toBe(0);
    expect(printed.at(-1)).toBe("human -> tool.y!");
  });

  it("ranks what it found", async () => {
    await find(optionsOf("tool | human", at("runs.jsonl"), "--count"));
    expect(printed.at(-1)).toBe("3 matches in 2 runs");
    expect(printed[0]).toMatch(/2 .*tool\.x@a!/);
    expect(printed[1]).toMatch(/1 .*human/);
  });

  it("finds a pattern by its name", async () => {
    expect(await find(optionsOf("retry", at("runs.jsonl")))).toBe(0);
    expect(printed).toEqual(["a  tool.x@a! -> model -> tool.x@a!", "1 match in 2 runs"]);
    await expect(find(optionsOf("retires", at("runs.jsonl")))).rejects.toThrow("unknown step 'retires'");
  });

  it("searches the outline for a pattern of activities", async () => {
    expect(await find(optionsOf("start -> execute!", at("runs.jsonl")))).toBe(0);
    expect(printed).toEqual(["a  start -> execute!", "1 match in 2 runs"]);
  });
});

describe("compare", () => {
  const script = () => "page()";
  const step = { step_id: 1, source: "agent", message: "", tool_calls: [{ tool_call_id: "1", function_name: "Read", arguments: {} }] };

  it("prints what changed between two files, and writes the page", async () => {
    expect(await compare(optionsOf(pathOf("opus-4.7"), pathOf("opus-4.8"), "--out", at("page.html")), script)).toBe(0);
    expect(printed[0]).toBe("opus-4.7 → opus-4.8");
    expect(printed.at(-1)).toContain("page.html");
    expect(readFileSync(at("page.html"), "utf8")).toContain("<script>page()</script>");
    printed = [];
    await compare(optionsOf(pathOf("opus-4.7"), pathOf("opus-4.8"), "--json", "--no-resources"), script);
    expect(JSON.parse(printed[0])).toMatchObject({ tasks: 110, a: { name: "opus-4.7", runs: 550 }, differences: expect.any(Array) });
  });

  it("opens the page in a browser when there is a terminal", async () => {
    vi.stubEnv("NO_COLOR", "1");
    await onTerminal(process.stdout, async () => {
      for (const platform of ["darwin", "win32", "linux"] as const) {
        vi.spyOn(process, "platform", "get").mockReturnValue(platform);
        await compare(optionsOf(at("small.jsonl"), at("small.jsonl")), script);
      }
    });
    expect(spawned.mock.calls.map(([program]) => program as string)).toEqual(["open", "cmd", "xdg-open"]);
    const url = spawned.mock.calls[0][1][0] as string;
    expect(readFileSync(new URL(url), "utf8")).toMatch(/^<!doctype html>/);
  });

  it("prints only the text when there is no terminal and no file to write", async () => {
    await compare(optionsOf(at("small.jsonl"), at("small.jsonl")), script);
    expect(printed.at(-1)).toBe("No pattern changed by more than chance.");
  });

  it("reads the trials of a benchmark job, with their task and reward", async () => {
    for (const [job, reward] of [
      ["job-a", 0],
      ["job-b", 1],
    ] as const) {
      mkdirSync(at(`${job}/fix__1/agent`), { recursive: true });
      writeFileSync(
        at(`${job}/fix__1/agent/trajectory.json`),
        JSON.stringify({ schema_version: "ATIF-v1.2", session_id: "s", agent: { name: "a" }, steps: [step] }),
      );
      writeFileSync(at(`${job}/fix__1/result.json`), JSON.stringify({ task_name: "fix", verifier_result: { rewards: { reward } } }));
    }
    await compare(optionsOf(at("job-a"), at("job-b"), "--json"), script);
    expect(JSON.parse(printed[0])).toMatchObject({ tasks: 1, facts: [{ name: "solved", a: 0, b: 1 }, { name: "steps" }, { name: "failed" }] });
  });

  it("pairs two folders by the names of their files", async () => {
    for (const side of ["before", "after"]) {
      mkdirSync(at(side));
      writeFileSync(at(`${side}/fix-login.jsonl`), '{"id":"r","process":"tool.Read"}\n');
    }
    await compare(optionsOf(at("before"), at("after"), "--json"), script);
    expect(JSON.parse(printed[0])).toMatchObject({ tasks: 1, facts: [{ name: "steps" }, { name: "failed" }] });
  });

  it("says what is missing", async () => {
    await expect(compare(optionsOf("a"), script)).rejects.toThrow("compare takes two files");
    await expect(compare(optionsOf(at("runs.jsonl"), at("runs.jsonl")), script)).rejects.toThrow("no tasks in");
    writeFileSync(at("other.jsonl"), '{"task":"z","process":"tool.Read"}\n');
    await expect(compare(optionsOf(pathOf("opus-4.7"), at("other.jsonl")), script)).rejects.toThrow("no task in common");
  });
});

describe("colors", () => {
  const line = [span("a", "tool"), span("b"), span("c")];

  it("paints tones in a terminal, and only there", () => {
    expect(paint(line, true)).toBe("\u001b[36ma\u001b[0mbc");
    expect(paint(line, false)).toBe("abc");
    vi.stubEnv("NO_COLOR", "");
    expect([isColored({ isTTY: true }), isColored({ isTTY: false })]).toEqual([true, false]);
    vi.stubEnv("NO_COLOR", "1");
    expect(isColored({ isTTY: true })).toBe(false);
  });
});
