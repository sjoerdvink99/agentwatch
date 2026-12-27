import { describe, expect, it } from "vitest";
import cases from "../grammar/standards.json";
import { random } from "../src/compare/random";
import { MAX_STEPS, steps } from "../src/grammar/ast";
import { trace } from "../src/grammar/trace";
import { commandOf } from "../src/standards/commands";
import { read, type Format } from "../src/standards/read";

const chat = { "gen_ai.operation.name": "chat" };
const tool = { "gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": "search" };

const fromOTel = (input: unknown) => read(input, "otel");
const fromMessages = (input: unknown) => read(input, "messages");
const FORMATS = [undefined, "runs", ...new Set(cases.map(({ reader }) => reader))] as (Format | undefined)[];
const isWellFormed = (runs: ReturnType<typeof read>) => runs.forEach((run) => expect(run.time).toHaveLength(steps(trace(run.process)).length));

describe("readers are total", () => {
  it.each([null, undefined, 3, true])("reject %s with a TypeError", (input) => {
    for (const format of FORMATS) expect(() => read(input, format)).toThrow(TypeError);
  });

  it("reads JSON Lines text and skips broken lines", () => {
    const lines = [JSON.stringify({ role: "user", content: "hi" }), "{broken", JSON.stringify({ role: "assistant", content: "hello" })].join("\n");
    expect(read(lines).map((run) => run.process)).toEqual(["human -> model"]);
  });

  it.each([[[]], [{}], [[1, "x", null, []]], [[{ traceId: "t", spanId: "1", name: "GET /" }]]])("drop records without agent steps: %j", (input) => {
    expect(fromOTel(input)).toEqual([]);
  });

  it("breaks parent cycles", () => {
    const runs = fromOTel([
      { traceId: "t", spanId: "1", parentSpanId: "2", attributes: chat },
      { traceId: "t", spanId: "2", parentSpanId: "1", attributes: tool },
    ]);
    expect(runs.map((run) => run.process)).toEqual(["model{ tool.search }"]);
    isWellFormed(runs);
  });

  it("keeps spans without ids apart", () => {
    const runs = fromOTel([
      { traceId: "t", attributes: chat, startTimeUnixNano: "1" },
      { traceId: "t", attributes: chat, startTimeUnixNano: "2000000000" },
    ]);
    expect(runs[0].process).toBe("model -> model");
  });

  it("does not mistake an operation name for a tool name", () => {
    const runs = fromOTel([{ traceId: "t", spanId: "1", name: "execute_tool", attributes: { "gen_ai.operation.name": "execute_tool" } }]);
    expect(runs[0].process).toBe("tool");
  });

  it("turns unreadable times into unknown intervals", () => {
    const [run] = fromOTel([{ traceId: "t", spanId: "1", startTimeUnixNano: "soon", attributes: chat }]);
    expect(run.time).toEqual([null]);
    isWellFormed([run]);
  });

  it.each([[[]], [{}], [["hi", 3]], [[[{ foo: 1 }]]], [[[{ role: "system", content: "x" }]]]])("drop conversations without turns: %j", (input) => {
    expect(fromMessages(input)).toEqual([]);
  });

  it("reads a conversation with malformed blocks", () => {
    const runs = fromMessages([
      [
        { role: "user", content: "hi" },
        { role: "assistant", content: [null, 3, { type: "tool_use", id: "a", name: "x" }], tool_calls: "no" },
      ],
    ]);
    expect(runs.map((run) => run.process)).toEqual(["human -> model -> tool.x"]);
    isWellFormed(runs);
  });

  it("reads timestamps strictly and in UTC", () => {
    const at = (value: unknown) => read([{ role: "user", content: "hi", timestamp: value }])[0].time[0]?.[0] ?? null;
    expect(at("2026-01-01T00:00:00Z")).toBe(1767225600);
    expect(at("2026-01-01 01:00:00+01:00")).toBe(1767225600);
    expect(at("2026-01-01T00:00:00")).toBe(1767225600);
    expect(at(1767225600000)).toBe(1767225600);
    expect(["2026-02-30", "2026-01-01T24:00:00Z", "Jan 1 2026", "1e400", "2026-01-01T00:00:00+25:00"].map(at)).toEqual([null, null, null, null, null]);
  });

  it("skips a run with too many steps, and one that is not a trace", () => {
    const called = Array.from({ length: MAX_STEPS }, () => ({ name: "x" }));
    expect(fromMessages([[{ role: "assistant", tool_calls: called }]])).toEqual([]);
    expect(read(["model | tool", "model"]).map((run) => run.process)).toEqual(["model"]);
  });

  it("keeps the times of a run only when they are intervals", () => {
    expect(read([{ process: "model -> tool -> tool", time: [[0, 1], 3, [2, 1]] }])[0].time).toEqual([[0, 1], null, null]);
  });

  it("follows sub-agents to a limit", () => {
    const nest = (depth: number): object => ({
      trajectory_id: `t${depth}`,
      schema_version: "ATIF-v1.2",
      steps: [
        {
          source: "agent",
          tool_calls: [{ tool_call_id: "1", function_name: "ask" }],
          observation: { results: [{ source_call_id: "1", subagent_trajectory_ref: { trajectory_id: `t${depth - 1}` } }] },
        },
      ],
      subagent_trajectories: depth ? [nest(depth - 1)] : [],
    });
    const [run] = read(nest(40));
    expect(run.process.match(/agent\.ask/g)).toHaveLength(25);
    isWellFormed([run]);
  });

  it("survives mutated records of every standard", () => {
    const junk: unknown[] = [
      null,
      0,
      -1,
      3.5,
      true,
      "",
      "x",
      "ERROR",
      "2026-13-45T99:00:00Z",
      "1e400",
      [],
      {},
      [null],
      1e30,
      "Task",
      "__proto__",
      "constructor",
    ];
    const next = random(5);
    const pick = <T>(items: T[]): T => items[Math.floor(next() * items.length)];
    for (let round = 0; round < 600; round += 1) {
      const each = pick(cases);
      const document = structuredClone(each.input) as unknown;
      for (let edit = 0; edit < 1 + Math.floor(next() * 4); edit += 1) {
        const slots: [Record<string, unknown> | unknown[], string | number][] = [];
        const visit = (node: unknown) => {
          if (Array.isArray(node)) node.forEach((child, index) => (slots.push([node, index]), visit(child)));
          else if (node && typeof node === "object")
            Object.entries(node).forEach(([key, child]) => (slots.push([node as Record<string, unknown>, key]), visit(child)));
        };
        visit(document);
        if (slots.length) {
          const [owner, key] = pick(slots);
          (owner as Record<string | number, unknown>)[key] = structuredClone(pick(junk));
        }
      }
      for (const format of [each.reader as Format, undefined]) isWellFormed(read(document, format));
    }
  });
});

describe("the name of a shell step", () => {
  it.each([
    ["npm test -- --run", "npm test"],
    ["npm run test:unit", "npm run test:unit"],
    ["CI=1 sudo -E env A=b pytest -q", "pytest"],
    ["timeout 60 python3 -m pytest", "python3 pytest"],
    ["git -C /app status", "git"],
    ["cd app && ls | head", "ls"],
    ["cd app", "cd"],
    ["cat > a.txt << EOF\nrm -rf /\nEOF", "cat >"],
    ["cat a.txt > /tmp/b.txt", "cat"],
    ["sed -i s/a/b/ a.txt", "sed -i"],
    ["./run.sh", "run.sh"],
    [["bash", "-lc", "npm test"], "npm test"],
    [["ls", "-la"], "ls"],
    ["$(which node)", null],
    [undefined, null],
  ])("of %j is %s", (command, name) => {
    expect(commandOf({ command })).toBe(name);
  });
});
