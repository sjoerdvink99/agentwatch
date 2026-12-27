import { describe, expect, it } from "vitest";
import { outline } from "../src/grammar/outline";
import { PATTERNS } from "../src/grammar/patterns";
import { trace } from "../src/grammar/trace";
import type { TracedRun } from "../src/standards/runs";
import { clipped, duration, plain, plural, span, width } from "../src/text/line";
import { search } from "../src/text/search";
import { transcript } from "../src/text/transcript";
import { callsLine, ending, facts, shapeLine } from "../src/text/words";
import { SESSIONS } from "./examples";

const run = (process: string, time: TracedRun["time"] = []): TracedRun => ({ id: "r", process, time });
const texts = (process: string, pattern: string) => search([run(process)], pattern).map(({ text }) => text);

describe("lines", () => {
  it("clips, measures and spells durations and counts", () => {
    expect(plain(clipped([span("abc"), span("defg"), span("h")], 5))).toBe("abcd…");
    expect(width([span("abc"), span("de")])).toBe(5);
    expect([0.04, 12.4, 90, 5400, 400_000].map(duration)).toEqual(["0.0s", "12s", "2m", "2h", "5d"]);
    expect([plural(1, "step"), plural(1200, "step")]).toEqual(["1 step", "1,200 steps"]);
  });
});

describe("the named patterns", () => {
  it("are absent from a clean run, and some occur in real sessions", () => {
    for (const { name } of PATTERNS) expect(texts("human -> model -> tool.Read -> model", name)).toEqual([]);
    expect(search(SESSIONS, "retry").length).toBeGreaterThan(0);
  });

  it.each([
    ["broken", "human -> tool.Bash@pytest! -> model", 1],
    ["broken", "human -> tool.Bash@pytest! -> tool.Bash@pytest -> model", 0],
    ["untested", "human -> tool.Edit@a -> model", 1],
    ["untested", "human -> model -> tool.Edit@a", 0],
    ["untested", "human -> tool.Edit@'a.md' -> model", 0],
    ["loop", "(tool.Edit@a -> model -> tool.Bash@pytest! -> tool.Read){3}", 1],
    ["loop", "(tool.Edit@a -> tool.Bash@pytest!){2} -> tool.Edit@a -> tool.Bash@pytest", 0],
    ["loop", "tool.Edit@a -> tool.Bash@pytest! -> tool.Edit@b -> tool.Bash@pytest! -> tool.Edit@a -> tool.Bash@pytest!", 0],
  ])("%s in %s is found %i times", (name, process, count) => {
    expect(texts(process.replaceAll("'", '"'), name)).toHaveLength(count);
  });

  it("are found by name or by what they say", () => {
    for (const { name, pattern } of PATTERNS) expect(search(SESSIONS, name)).toEqual(search(SESSIONS, pattern));
    expect(texts("model -> tool.a! -> model -> tool.a!", "retry")).toEqual([]);
    expect(texts("model -> tool.a@x! -> model -> tool.a@x!", "retry")).toEqual(["tool.a@x! -> model -> tool.a@x!"]);
  });
});

describe("the wording", () => {
  const detail = (process: string, columns = 80) => {
    const [part] = outline(trace(process))[0].parts;
    return part.t === "phase" ? plain(callsLine(part, columns)) : "";
  };

  it("names files first, says what failed and what then worked, and counts the rest", () => {
    expect(detail('tool.Grep -> tool.Read@"src/a.ts" -> tool.Read@"src/a.ts"')).toBe("a.ts ×2, Grep");
    expect(detail("tool.Bash@pytest! -> tool.Bash@pytest!")).toBe("pytest failed ×2");
    expect(detail("tool.Read@a! -> tool.Read@b")).toBe("a failed, b");
    expect(detail("tool.Read@a! -> tool.Read@a")).toBe("a failed ×1, then worked");
    expect(detail("tool.Read@abcdef -> tool.Read@ghijkl -> tool.Read@mnopqr", 18)).toBe("abcdef, ghijkl +1");
    expect(detail('tool.Bash@"sed -i" -> tool.Read -> tool.Edit@a')).toBe("a, sed · explored ×1");
    expect(detail("tool.mcp__drive__search")).toBe("search");
  });

  it("keeps the end of a shape that does not fit", () => {
    const line = shapeLine(outline(trace("tool.Read -> tool.Edit -> tool.Bash@pytest! -> tool.Edit -> tool.Bash@pytest"))[0].shape);
    expect(plain(line)).toBe("explore → edit → test ✗ → edit → test");
    expect(plain(ending(line, 20))).toBe("… edit → test");
    expect(plain(ending(line, 40))).toBe(plain(line));
  });

  it("writes what repeats once, and what ran at once with a plus", () => {
    const line = (process: string) => plain(shapeLine(outline(trace(process))[0].shape));
    expect(line("tool.Edit -> tool.Bash@pytest! -> tool.Edit -> tool.Bash@pytest!")).toBe("(edit → test ✗) ×2");
    expect(line("agent.a{ model } || agent.a{ model } || agent.b{ model }")).toBe("a ×2 + b");
  });

  it.each([
    ["human -> tool.Edit@a -> tool.Bash@pytest", "1 file edited · tested"],
    ["human -> (tool.Edit@a || tool.Bash@pytest)", "1 file edited · tested"],
    ["human -> (tool.Bash@pytest || tool.Edit@a)", "1 file edited · tested"],
    ["human -> tool.Bash@pytest -> tool.Edit@a", "1 file edited · untested"],
    ["human -> tool.Edit@a -> tool.Edit@b", "2 files edited · untested"],
    ["human -> tool.Bash@pytest -> tool.Bash@'sed -i' -> tool.Bash@'git commit'", "edited files · untested · committed"],
    ["human -> tool.Edit@a -> tool.Bash@pytest!", "1 file edited · tests failed"],
    ["human -> tool.Edit@'README.md'", "1 file edited"],
    ["human -> tool.Read", ""],
    ["human -> agent{ tool.Edit@a }", "1 file edited · untested"],
  ])("sums up %s as %s", (process, expected) => {
    expect(plain(facts(outline(trace(process.replaceAll("'", '"')))))).toBe(expected);
  });
});

describe("the transcript", () => {
  const written = (process: string, time: TracedRun["time"] = [], columns = 60) => transcript(run(process, time), columns).map(plain);

  it("sums up a run, names its patterns and writes every row", () => {
    expect(written('human -> model -> tool.Read@"a.ts" -> tool.Edit@"a.ts" -> tool.Bash@"npm test"! -> model')).toEqual([
      "r",
      "1 prompt · 1 file edited · tests failed · 1 failed, 1 never worked",
      "broken  the agent stopped while its last test failed",
      "",
      "❯ 1        explore → edit → test ✗",
      "  explore    a.ts",
      "  edit       a.ts",
      "  test       npm test failed",
    ]);
  });

  it("writes a run without a prompt from its first activity", () => {
    expect(written("tool.Read -> tool.Edit!")).toEqual(["r", "1 failed, 1 never worked", "", "explore    Read", "edit       Edit failed"]);
  });

  it("nests agents, and joins those that worked at once", () => {
    const process = "human -> (agent.a{ tool.Read } || agent.b{ tool.Edit }! || agent.c) -> agent.d{ model! }";
    expect(written(process).slice(3)).toEqual([
      "❯ 1        a + b ✗ + c → d",
      "  agent      ┌ a  explore",
      "    explore    Read",
      "  agent      │ b failed  edit",
      "    edit       Edit",
      "  agent      └ c",
      "  agent      d  answer ✗",
      "    model      failed",
    ]);
  });

  it("writes how long things took, and which prompt had no reply", () => {
    expect(written("human -> model -> tool.a! -> human", [null, [0, 2], [2, 65], [70, 70]], 50)).toEqual([
      "r",
      "2 prompts · 1m · 1 failed, 1 never worked",
      "",
      "❯ 1        execute ✗                            1m",
      "  execute    a failed                           1m",
      "❯ 2        no reply",
    ]);
  });
});
