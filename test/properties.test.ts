import { describe, expect, it } from "vitest";
import { random } from "../src/compare/random";
import { steps } from "../src/grammar/ast";
import { find } from "../src/grammar/find";
import { fold } from "../src/grammar/fold";
import { parse } from "../src/grammar/parse";
import { print } from "../src/grammar/print";
import { trace } from "../src/grammar/trace";
import { expression } from "./generate";

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const PATTERNS = Array.from({ length: 300 }, (_, index) => index + 1);

const pair = (seed: number) => {
  const next = random(seed);
  return { run: trace(print(expression(next, 3, true))), pattern: print(expression(next, 2, false)) };
};

describe("generated expressions", () => {
  it.each(SEEDS)("prints and parses expression %i to a fixed point", (seed) => {
    const text = print(expression(random(seed), 4, false));
    expect(print(parse(text))).toBe(text);
  });

  it.each(SEEDS)("folds trace %i without changing what it says", (seed) => {
    const run = trace(print(expression(random(seed), 4, true)));
    expect(print(trace(fold(run)))).toBe(print(run));
    expect(print(fold(fold(run)))).toBe(print(fold(run)));
  });

  it.each(SEEDS)("finds each step of trace %i once", (seed) => {
    const run = trace(print(expression(random(seed), 4, true)));
    expect(find(run, "_").map((hit) => hit.steps)).toEqual(steps(run).map((_, index) => [index]));
  });

  it.each(PATTERNS)("finds pattern %i again by the text of each hit, at real steps", (seed) => {
    const { run, pattern } = pair(seed);
    for (const hit of find(run, pattern)) {
      expect(hit.steps.length).toBe(steps(trace(hit.text.replaceAll(/\(?\.\.\.\)?/g, "code.gap"))).length - (hit.text.match(/\.\.\./g)?.length ?? 0));
      expect(find(run, hit.text).length).toBeGreaterThan(0);
    }
  });

  it.each(PATTERNS)("finds pattern %i with something after or beside it", (seed) => {
    const { run, pattern } = pair(seed);
    if (!find(run, pattern).length) return;
    for (const wider of [`(${print(run)}) -> model.after`, `(${print(run)}) || model.beside`]) expect(find(wider, pattern).length).toBeGreaterThan(0);
  });

  it.each(PATTERNS)("binds the variables of pattern %i as substituting every value would", (seed) => {
    const { run, pattern: plain } = pair(seed);
    const pattern = plain.replaceAll(".read", ".$x").replaceAll("@a", "@$f");
    const substituted = ["read", "write", "search", "plan", "zz"].flatMap((name) =>
      ["a", "b", "zz"].map((resource) => pattern.replaceAll("$x", name).replaceAll("$f", resource)),
    );
    expect(find(run, pattern).length > 0).toBe(substituted.some((each) => find(run, each).length > 0));
  });
});
