import { describe, expect, it } from "vitest";
import { isWithin } from "../src/compare/candidates";
import { compare, measure } from "../src/compare/compare";
import { comparison, pack, unpack } from "../src/compare/comparison";
import { facts } from "../src/compare/facts";
import { paired, unknownIn } from "../src/compare/pairing";
import { random } from "../src/compare/random";
import { MOMENTS, occurrence, shape } from "../src/compare/shape";
import { chance, discoveries, interval, noise } from "../src/compare/statistics";
import { patternOf } from "../src/grammar/patterns";
import { cases, isSolved, type Case } from "../src/standards/cases";
import { comparedLines } from "../src/text/compared";
import { plain } from "../src/text/line";
import { runsOf } from "../evaluation/runs";

const [OLD, NEW, OTHER] = ["opus-4.6", "opus-4.7", "claude-code-opus-4.7"].map(runsOf);

const tried = (task: string, ...processes: string[]): Case[] =>
  processes.map((process, index) => ({ id: `${task}-${index}`, task, process, time: [], solved: index === 0 }));

function halved(runs: Case[], seed: number): [Case[], Case[]] {
  const next = random(seed);
  const shuffled = runs
    .map((each) => ({ each, key: next() }))
    .sort((a, b) => a.key - b.key)
    .map(({ each }) => each);
  const seen = new Map<string, number>();
  const sides: [Case[], Case[]] = [[], []];
  for (const each of shuffled) {
    const count = seen.get(each.task) ?? 0;
    seen.set(each.task, count + 1);
    if (count < 4) sides[count % 2].push(each);
  }
  return sides;
}

describe("the statistics", () => {
  it("find a steady change unlikely and a balanced one likely", () => {
    expect(chance(Array.from({ length: 20 }, () => 0.4))).toBeLessThan(0.001);
    expect(chance([1, -1, 1, -1, 0])).toBe(1);
    expect(chance([0, 0])).toBe(1);
  });

  it("give an interval around the mean change", () => {
    const [low, high] = interval([0.2, 0.4, 0.3, 0.1, 0.5, 0.3]);
    expect(low).toBeGreaterThan(0.1);
    expect(high).toBeLessThan(0.5);
    expect(interval([0.5, 0.5])).toEqual([0.5, 0.5]);
  });

  it("measure noise from repeated runs, and not from single ones", () => {
    const [split, steady] = [
      { hits: 1, of: 2 },
      { hits: 2, of: 2 },
    ];
    expect(noise([[steady, steady]])).toBe(0);
    expect(noise([[split, split]])).toBeCloseTo(1.96 * Math.sqrt(0.5));
    expect(noise([[{ hits: 1, of: 1 }, steady]])).toBeNull();
    expect(noise([])).toBeNull();
  });

  it("keep the share of false discoveries low", () => {
    expect(discoveries([0.001, 0.8, 0.02, 0.9])).toEqual([true, false, true, false]);
    expect(discoveries([0.04, 0.8, 0.9])).toEqual([false, false, false]);
  });
});

describe("pairing", () => {
  it("keeps the tasks both sides have, and counts the rest", () => {
    const { tasks, unpaired } = paired([...tried("x", "model -> tool.Read"), ...tried("y", "tool.Read")], tried("x", "tool.Edit", "tool.Edit"));
    expect(tasks.map(({ name, a, b }) => [name, a.length, b.length])).toEqual([["x", 1, 2]]);
    expect(unpaired).toBe(1);
  });

  it("names the tools it does not know", () => {
    const { tasks } = paired(tried("x", "tool.Read -> tool.frobnicate -> tool"), tried("x", "tool.Bash@ls"));
    expect(unknownIn(tasks[0].a)).toEqual({ tools: ["frobnicate", "unnamed"], share: 2 / 3 });
    expect(unknownIn(tasks[0].b)).toEqual({ tools: [], share: 0 });
  });

  it("reads the task and the outcome of a record", () => {
    const process = "model -> tool.Read";
    const found = cases([
      { task_id: "a", reward: "1.0", process },
      { instance_id: "b", resolved: 0, process },
      { task: "c", process },
      { process },
      { task: "d" },
    ]);
    expect(found.map(({ task, solved }) => [task, solved])).toEqual([
      ["a", true],
      ["b", false],
      ["c", null],
    ]);
    expect([true, "", "no", null].map(isSolved)).toEqual([true, null, null, null]);
  });
});

describe("a comparison of real runs", () => {
  const listed = (a: Case[], b: Case[]) => compare(paired(a, b).tasks).filter(({ isListed }) => isListed);
  const upgraded = comparison(["old", "new"], paired(OLD, NEW));
  const changed = upgraded.differences.filter(({ isListed }) => isListed);

  it("finds that Opus 4.7 fails more edits than Opus 4.6 in the same harness", () => {
    const [first] = changed;
    expect(first).toMatchObject({ pattern: "edit!", isReal: true });
    expect([first.a, first.b].map((share) => Math.round(share * 100))).toEqual([7, 83]);
    expect(Math.abs(first.change)).toBeGreaterThan(first.noise ?? 1);
    expect([first.low < first.change, first.change < first.high]).toEqual([true, true]);
  });

  it("finds more when the harness changes, and leaves out what a shorter pattern says", () => {
    const found = listed(NEW, OTHER);
    expect(found.length).toBeGreaterThan(changed.length);
    for (const { pattern, change } of found) {
      expect(found.some((other) => isWithin(other.pattern, pattern) && Math.abs(other.change) >= Math.abs(change))).toBe(false);
    }
  });

  it("finds nothing between two halves of the same runs", () => {
    const found = [OLD, NEW, OTHER].flatMap((runs, index) => listed(...halved(runs, index + 1)));
    expect(found).toEqual([]);
  });

  it("finds nothing when the same model and harness ran again", () => {
    expect(listed(runsOf("mimo-v2.5-pro"), runsOf("mimo-v2.5-pro-again"))).toEqual([]);
  });

  it("measures any pattern, in the outline or in every step", () => {
    const { tasks } = paired(OLD, NEW);
    expect(measure(tasks, "tool.edit!").b).toBeGreaterThan(0.4);
    expect(measure(tasks, "retry").pattern).toBe("retry");
    expect(() => measure(tasks, "edit ->")).toThrow("expected a step");
  });

  it("reports the same in the terminal", () => {
    const lines = comparedLines(upgraded).map(plain);
    expect(lines.slice(0, 7)).toEqual([
      "old → new",
      "110 tasks, 550 and 550 runs",
      "solved 48% → 53%, no more than chance",
      "tool steps per run 47 → 43",
      "tool steps that fail 4% → 10%",
      "",
      expect.stringMatching(/^edit! +7% → {2}83% +noise ±\d {3}a failed edit$/),
    ]);
    const same = comparison(["a", "b"], paired(tried("x", "tool.frob"), [...tried("x", "tool.frob"), ...tried("y", "tool.frob")]));
    expect(comparedLines(same).map(plain)).toEqual([
      "a → b",
      "1 task, 1 and 1 runs, 1 run left out because only one side has the task",
      "100% of the tool steps of a use tools agentwatch does not know and counts as execute: frob",
      "100% of the tool steps of b use tools agentwatch does not know and counts as execute: frob",
      "Noise is not measured, because that needs two or more runs per task.",
      "solved 100% → 100%, no more than chance",
      "tool steps per run 1 → 1, no more than chance",
      "tool steps that fail 0% → 0%, no more than chance",
      "",
      "No pattern changed by more than chance.",
    ]);
  });

  it("survives being written to a page and read again", () => {
    expect(unpack(JSON.parse(JSON.stringify(pack(upgraded))))).toEqual(upgraded);
  });
});

describe("the facts", () => {
  it("leave out what no run says", () => {
    const unknown = tried("x", "model").map((each) => ({ ...each, solved: null }));
    expect(facts(paired(unknown, unknown).tasks).map(({ name, a, b }) => [name, a, b])).toEqual([["steps", 0, 0]]);
  });
});

describe("the shape", () => {
  const { tasks } = paired(tried("x", "human -> tool.Read{3} -> tool.Edit"), tried("x", "tool.Bash@pytest", "tool.Bash@pytest -> agent.a{ tool.Edit }"));
  const sum = (profile: number[]) => profile.reduce((total, share) => total + share, 0) / MOMENTS;

  it("says what the runs do from their first step to their last", () => {
    expect(shape(tasks).map(({ kind, a, b }) => [kind, sum(a), sum(b)])).toEqual([
      ["explore", 0.75, 0],
      ["edit", 0.25, 0],
      ["test", 0, expect.any(Number)],
      ["agent", 0, expect.any(Number)],
    ]);
  });

  it("adds up to every run at every moment", () => {
    const layers = shape(paired(OLD, NEW).tasks);
    for (const side of ["a", "b"] as const) {
      for (let moment = 0; moment < MOMENTS; moment += 1) expect(layers.reduce((total, layer) => total + layer[side][moment], 0)).toBeCloseTo(1);
    }
  });

  it("says where a pattern occurs", () => {
    const { a, b } = occurrence(tasks, patternOf("edit -> end"));
    expect([a[0], a[MOMENTS - 1], sum(b)]).toEqual([0, 1, 0]);
  });
});
