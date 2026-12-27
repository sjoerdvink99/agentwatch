import { describe, expect, it } from "vitest";
import fixtures from "../grammar/fixtures.json";
import { levelOf } from "../src/grammar/level";
import { parse } from "../src/grammar/parse";
import { PATTERNS, readingOf } from "../src/grammar/patterns";
import { notation } from "../src/view/notation";

describe("a pattern in words", () => {
  it.each(fixtures.say)("reads %s as %s", (text, expected) => {
    expect(readingOf(text)).toBe(expected);
  });

  it("is the meaning of a named pattern", () => {
    expect(PATTERNS.map(({ name }) => readingOf(name))).toEqual(PATTERNS.map(({ meaning }) => meaning));
  });
});

describe("the level of a pattern", () => {
  it.each(fixtures.level)("of %s is the %s", (text, expected) => {
    expect(levelOf(parse(text))).toBe(expected);
  });
});

describe("a pattern as a drawing", () => {
  const drawn = (text: string) => notation(parse(text), text);
  const count = (text: string, tag: string) => drawn(text).split(`<${tag}`).length - 1;

  it.each(fixtures.roundtrip)("draws %s", (text) => {
    expect(drawn(text)).toMatch(/^<svg .*<\/svg>$/s);
    expect(drawn(text)).not.toMatch(/NaN|undefined/);
  });

  it("has a block per step, a cross per failure, a bar per edge and dots per gap", () => {
    expect([count("edit -> test", "rect"), count("edit -> test", "line")]).toEqual([2, 0]);
    expect([count("edit! -> test", "rect"), count("edit! -> test", "line")]).toEqual([2, 2]);
    expect(count("start -> edit -> end", "rect")).toBe(3);
    expect(count("edit -> ... -> test", "circle")).toBe(3);
  });

  it("writes how often a part repeats", () => {
    expect(["edit{2}", "edit{2,}", "edit{2,3}", "agent[2,]"].map((text) => />([×‖][^<]+)</.exec(drawn(text))?.[1])).toEqual(["×2", "×2+", "×2–3", "‖2+"]);
  });
});
