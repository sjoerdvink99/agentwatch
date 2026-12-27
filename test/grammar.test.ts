import { describe, expect, it } from "vitest";
import fixtures from "../grammar/fixtures.json";
import { steps } from "../src/grammar/ast";
import { find } from "../src/grammar/find";
import { fold } from "../src/grammar/fold";
import { ParseError, parse } from "../src/grammar/parse";
import { print } from "../src/grammar/print";
import { TraceError, trace } from "../src/grammar/trace";

describe("grammar fixtures", () => {
  it.each(fixtures.roundtrip)("prints %s canonically", (text) => {
    expect(print(parse(text))).toBe(text);
  });

  it.each(fixtures.canonical)("canonicalizes %s", (text, expected) => {
    expect(print(parse(text))).toBe(expected);
  });

  it.each(fixtures.errors as [string, number, string][])("rejects %s at %i: %s", (text, position, reason) => {
    expect(() => parse(text)).toThrow(ParseError);
    expect(() => parse(text)).toThrow(expect.objectContaining({ position, reason }));
  });

  it.each(fixtures.traces as [string, number | null][])("grounds %s", (text, count) => {
    if (count === null) expect(() => trace(text)).toThrow(TraceError);
    else expect(steps(trace(text))).toHaveLength(count);
  });

  it.each(fixtures.find as [string, string, [string, number[]][]][])("in %s finds %s", (run, pattern, expected) => {
    expect(find(run, pattern).map((hit) => [hit.text, hit.steps])).toEqual(expected);
  });

  it.each(fixtures.fold)("folds %s", (run, expected) => {
    expect(print(fold(trace(run)))).toBe(expected);
  });
});

describe("the grammar", () => {
  it("prints each node of a list on its own, whatever its position", () => {
    const nodes = Array.from({ length: 8 }, () => trace("tool.read"));
    expect(nodes.map(print)).toEqual(Array(8).fill("tool.read"));
  });

  it("folds a pattern as it folds a trace", () => {
    expect(print(fold(parse("start -> test -> test -> ... -> (edit | edit) -> tool*")))).toBe("start -> test{2} -> ... -> (edit | edit) -> tool*");
  });

  it("refuses what is not text or an expression", () => {
    expect(() => parse(null as unknown as string)).toThrow("parse expects a string, found null");
    expect(() => trace(3 as unknown as string)).toThrow("trace expects an expression string or a Node, found number");
  });

  it("finds a repeat over a very long run", () => {
    const [hit] = find("(model -> tool!){20000}", "(model -> tool!){3,}");
    expect(hit.text).toBe("(model -> tool!){20000}");
    expect(hit.steps).toHaveLength(40_000);
  });
});
