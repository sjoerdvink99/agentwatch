import { describe, expect, it } from "vitest";
import words from "../grammar/activities.json";
import { random } from "../src/compare/random";
import { activityOf } from "../src/grammar/activity";
import { sequence, step, stepCount } from "../src/grammar/ast";
import { find } from "../src/grammar/find";
import { fold } from "../src/grammar/fold";
import { outline, passages, summary, type Part } from "../src/grammar/outline";
import { print } from "../src/grammar/print";
import { trace } from "../src/grammar/trace";
import { SESSIONS } from "./examples";
import { expression } from "./generate";

const GENERATED = Array.from({ length: 100 }, (_, seed) => print(trace(expression(random(seed), 4, true))));

const shapes = (process: string) => outline(trace(process)).map(({ shape }) => print(fold(shape)));
const written = (part: Part): string =>
  part.t === "phase" ? print(fold(part.node)) : `${print({ ...part.step, body: null })}{ ${part.parts.map(written).join(" / ")} }`;
const parts = (process: string) => outline(trace(process)).flatMap((turn) => turn.parts.map(written));
const callsIn = (found: Part[]): (number | undefined)[] =>
  found.flatMap((part) => (part.t === "phase" ? part.calls.map(({ steps }) => steps.at(-1)) : callsIn(part.parts)));

describe("the activity of a step", () => {
  it.each([
    ["Read", null, "explore"],
    ["mcp__drive__searchFiles", null, "explore"],
    ["Edit", "a.ts", "edit"],
    ["Edit", "notes/README.md", "document"],
    ["apply_patch", null, "edit"],
    ["TodoWrite", null, "plan"],
    ["Frobnicate", null, "execute"],
    ["Bash", null, "execute"],
    ["Bash", "git diff", "explore"],
    ["Bash", "git push", "commit"],
    ["Bash", "sed", "explore"],
    ["Bash", "sed -i", "edit"],
    ["Bash", "cat >", "edit"],
    ["Bash", "npm run test:unit", "test"],
    ["Bash", "npx vitest", "test"],
    ["Bash", "uv run ruff", "test"],
    ["Bash", "node", "execute"],
  ])("%s on %s is %s", (name, resource, activity) => {
    expect(activityOf(step("tool", { name, resource }))).toBe(activity);
  });

  it("is itself for an activity, and none for a model, a person or an agent", () => {
    expect([step("test"), step("code"), step("tool")].map(activityOf)).toEqual(["test", "execute", "execute"]);
    expect([step("model"), step("human"), step("agent")].map(activityOf)).toEqual([null, null, null]);
  });

  it("has each word once", () => {
    for (const table of [words.tools, words.commands]) {
      const all = Object.values(table).flat();
      expect(new Set(all).size).toBe(all.length);
    }
  });
});

describe("the outline as a trace", () => {
  it("is ground, and gives every cell the steps it stands for", () => {
    for (const process of [...GENERATED, ...SESSIONS.map((run) => run.process)]) {
      const run = trace(process);
      const { process: found, cells } = summary(run);
      expect(print(trace(found))).toBe(print(found));
      expect(cells.reduce((total, { size }) => total + size, 0)).toBe(stepCount(found));
      expect(cells.map(({ at }) => at)).toEqual(cells.map((_, index) => cells.slice(0, index).reduce((total, { size }) => total + size, 0)));
      const covered = cells.flatMap(({ steps }) => steps);
      expect(new Set(covered).size).toBe(covered.length);
      for (const at of covered) expect(at).toBeLessThan(stepCount(run));
    }
  });

  it("splits the trace into passages that add up to it", () => {
    for (const process of [...GENERATED, ...SESSIONS.map((run) => run.process)]) {
      const run = trace(process);
      const { cells } = summary(run);
      const found = passages(run, cells);
      const held = run.t === "step" && run.body ? run.body : run;
      expect(print(sequence(found.map(({ node }) => node)))).toBe(print(held));
      found.slice(1).forEach((each, index) => expect(each.cells).not.toEqual(found[index].cells));
    }
    const run = trace("human -> model -> tool.Read -> model -> tool.Edit! -> model");
    expect(passages(run, summary(run).cells).map(({ cells, node }) => [cells, print(node)])).toEqual([
      [[0], "human"],
      [[1], "model -> tool.Read"],
      [[2], "model -> tool.Edit!"],
      [[], "model"],
    ]);
  });

  it("points a match in it to the right cells, also beside agents at work at the same time", () => {
    const run = trace("human -> (agent.b{ tool.Read -> tool.Edit } || agent.a{ tool.Edit! }) -> tool.Bash@pytest");
    const { process, cells } = summary(run);
    expect(print(process)).toBe("human -> (agent.a{ edit! } || agent.b{ explore -> edit }) -> test");
    const [hit] = find(process, "agent.b -> test");
    expect(cells.filter(({ at }) => hit.steps.includes(at)).map(({ actor, steps }) => [actor, steps.length])).toEqual([
      ["agent", 3],
      ["test", 1],
    ]);
  });
});

describe("the outline", () => {
  it("splits a run into prompts, and says how each went", () => {
    expect(shapes('human -> model -> tool.Read -> model -> tool.Edit@"a.ts" -> model -> tool.Bash@"npm test"! -> model -> human -> model')).toEqual([
      "explore -> edit -> test!",
      "model",
    ]);
    expect(shapes("human -> human -> model")).toEqual(["", "model"]);
  });

  it("joins what belongs together", () => {
    expect(parts("tool.Read@a -> model -> tool.Grep -> model -> tool.Read@a")).toEqual(["explore@a -> explore.Grep -> explore@a"]);
    expect(shapes("tool.Edit -> tool.Read -> tool.Edit -> tool.Read -> tool.Bash@pytest")).toEqual(["edit -> explore -> test"]);
    expect(shapes("tool.Edit -> tool.Bash@pytest! -> tool.Edit -> tool.Bash@pytest! -> tool.Edit -> tool.Bash@pytest")).toEqual([
      "(edit -> test!){2} -> edit -> test",
    ]);
    expect(shapes("tool.TodoWrite -> tool.Read -> tool.TodoWrite -> tool.Read")).toEqual(["explore"]);
    expect(shapes("tool.TodoWrite")).toEqual(["plan"]);
  });

  it("orders what ran at once by activity, and keeps that it ran at once", () => {
    expect(parts("tool.Bash@pytest || tool.Read@a || tool.Read@b")).toEqual(["explore@a || explore@b", "test@pytest"]);
  });

  it("keeps a failure apart from what then worked, but never a look that found nothing", () => {
    expect(shapes("tool.Bash@pytest! -> model -> tool.Bash@pytest")).toEqual(["test! -> test"]);
    expect(shapes("tool.Bash@pytest! -> model -> tool.Bash@pytest!")).toEqual(["test!"]);
    expect(shapes("tool.Grep!")).toEqual(["explore"]);
    expect(shapes("human -> model!")).toEqual(["model!"]);
  });

  it("nests what an agent did, and opens a run that is one agent", () => {
    expect(parts("tool.Read -> (agent.a{ tool.Read } || agent.b{ tool.Edit }!)")).toEqual(["explore.Read", "agent.a{ explore.Read }", "agent.b!{ edit.Edit }"]);
    expect(shapes("tool.Read -> (agent.a{ tool.Read } || agent.b{ tool.Edit }!)")).toEqual(["explore -> (agent.a || agent.b!)"]);
    expect(shapes("agent -> model")).toEqual(["agent"]);
    expect(outline(trace("agent.main{ human -> tool.Read }"))).toMatchObject([{ prompt: 1, steps: [1, 2] }]);
  });

  it("holds every step of every run exactly once", () => {
    for (const process of [...SESSIONS.map((each) => each.process), ...GENERATED]) {
      const run = trace(process);
      const turns = outline(run);
      const unwrapped = run.t === "step" && run.body ? 1 : 0;
      const all = turns.flatMap(({ steps }) => steps);
      expect(all).toEqual(Array.from({ length: stepCount(run) - unwrapped }, (_, index) => index + unwrapped));
      const calls = turns.flatMap((turn) => callsIn(turn.parts));
      expect(new Set(calls).size).toBe(calls.length);
    }
  });

  it("writes activities that the pattern language finds in the run itself", () => {
    const process = 'human -> tool.Read@"a.ts" -> tool.Edit@"a.ts" -> tool.Bash@"npm test"!';
    for (const each of outline(trace(process))[0].parts) expect(find(process, written(each))).toHaveLength(1);
  });
});
