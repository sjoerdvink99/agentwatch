import { describe, expect, it } from "vitest";
import { find, fold, parse, print, read, steps, trace } from "../src";

describe("the library", () => {
  it("reads records, finds a pattern in them and writes what it found", () => {
    const [run] = read([
      { role: "user", content: "go" },
      { role: "assistant", content: null, tool_calls: [{ id: "1", function: { name: "search", arguments: "{}" } }] },
      { role: "tool", tool_call_id: "1", content: "found" },
    ]);
    expect(run.process).toBe("human -> model -> tool.search");
    expect(find(run.process, "model -> tool.$x")).toEqual([{ text: "model -> tool.search", steps: [1, 2] }]);
    expect(steps(trace(run.process)).map(([{ actor }]) => actor)).toEqual(["human", "model", "tool"]);
    expect(print(fold(parse("tool -> tool")))).toBe("tool{2}");
  });
});
