import { Window } from "happy-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runsOf } from "../evaluation/runs";
import { comparison, pack, type Comparison } from "../src/compare/comparison";
import { paired } from "../src/compare/pairing";
import type { Case } from "../src/standards/cases";
import { FEW, begun, page, parts, runAt } from "../src/view/page";
import { LOGO } from "../src/view/logo";

const compared = comparison(["opus-4.6", "opus-4.7"], paired(runsOf("opus-4.6"), runsOf("opus-4.7")));
const alone = (process: string, task = "x"): Case[] => [{ id: "r", task, process, time: [], solved: null }];
const written = (from: Comparison, script = "") => page(from, JSON.stringify(pack(from)), script);

describe("the page", () => {
  it("opens on the largest difference and marks it in every part", () => {
    const state = begun(compared);
    expect(state).toEqual({ pattern: "edit!", limit: FEW, isWhole: false });
    const drawn = parts(compared, state);
    expect(drawn.reading).toContain("<strong>a failed edit</strong>");
    expect(drawn.reading).toMatch(/In 7% of the runs before and 83% after\. Repeating the same runs moves this by up to \d points\./);
    expect(drawn.differences).toContain("7% → 83%");
    expect(drawn.progress).toMatch(/at most \d+% of runs at once/);
    expect(drawn.evidence).toContain("in 5 of 5 runs");
  });

  it("shows the largest changes first and every change on request", () => {
    const rows = (isWhole: boolean) => parts(compared, { ...begun(compared), isWhole }).differences.split("data-pattern=").length - 1;
    expect(rows(false)).toBeLessThan(rows(true));
    expect(rows(true)).toBe(compared.differences.filter(({ isListed }) => isListed).length);
  });

  it("escapes what comes from a trace", () => {
    const [bad, tool] = ["<img src=x>", "</script><b>"];
    const from = comparison([bad, "b"], paired(alone(`tool."${tool}"`, bad), alone("tool.Read", bad)));
    const html = written(from);
    expect(html).not.toContain(bad);
    expect(html).not.toContain(tool);
    expect(parts(from, begun(from)).evidence).not.toContain(bad);
  });

  it("says when nothing changed, when noise is unknown and what was left out", () => {
    const from = comparison(["a", "b"], paired(alone("human -> tool.frob"), [...alone("human -> tool.frob"), ...alone("tool", "y")]));
    const drawn = parts(from, begun(from));
    expect(drawn.differences).toContain("No pattern changed");
    expect(drawn.reading).toContain("Noise needs two or more runs per task");
    expect(written(from)).toContain("1 run left out");
    expect(written(from)).toContain("does not know and counts as execute: frob");
  });

  it("draws long names, long runs on several lines and a pattern that occurs nowhere", () => {
    const long = Array.from({ length: 40 }, () => "tool.Read -> tool.Edit!").join(" -> ");
    const name = "a".repeat(60);
    const from = comparison(["a", "b"], paired(alone(`human -> ${long} -> agent.a{ tool.Read }`, name), alone("tool.Edit -> tool.Edit!", name)));
    expect(parts(from, { pattern: "retry", limit: 1, isWhole: false }).evidence).toContain("…");
    const absent = parts(from, { pattern: "commit", limit: 1, isWhole: false });
    expect(absent.progress).toContain("at most 0% of runs at once");
    expect(Object.values(absent).join("")).not.toMatch(/NaN|undefined|Infinity/);
  });

  it("opens a run as its outline and every step, with the pattern marked", () => {
    const from = comparison(["a", "b"], paired(alone("human -> tool.Read"), alone('human -> model -> tool."<b>" -> model -> tool.Edit@"a.ts"! -> model')));
    const html = runAt(from, { ...begun(from), pattern: "edit!" }, "0 b 0");
    expect(html).toContain("b, run 1 of 1 · 6 steps · 1 failed");
    expect(html).not.toContain("<b>");
    expect(html.match(/<li class="hit">/g)).toHaveLength(1);
    expect(html).toContain('data-copy="human -&gt; model -&gt; tool.&quot;&lt;b&gt;&quot; -&gt; model -&gt; tool.Edit@&quot;a.ts&quot;! -&gt; model"');
    const place = `${compared.tasks.findIndex(({ b }) => b.some(({ solved }) => solved === false))} b 0`;
    expect(runAt(compared, begun(compared), place)).toMatch(/opus-4\.7, run 1 of 5 · (did not solve|solved) the task/);
  });

  it("shows the logo without loading anything", () => {
    const html = written(compared);
    expect(html).toContain(`<span class="logo">${LOGO}</span>`);
    expect(html).not.toMatch(/(src|href)="http/);
  });
});

describe("the page in a browser", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function opened() {
    const window = new Window({ innerWidth: 1200 });
    window.document.write(written(compared));
    for (const name of ["document", "Element", "CSS"] as const) vi.stubGlobal(name, window[name]);
    vi.stubGlobal("innerWidth", 1200);
    await import("../src/page/main");
    const { document } = window;
    const one = (selector: string) => {
      const found = document.querySelector(selector);
      if (!found) throw new Error(`nothing matches ${selector}`);
      return found;
    };
    const press = (target: string | { dispatchEvent: (event: never) => unknown }, type = "click", init = {}) => {
      const event = new (type === "keydown" ? window.KeyboardEvent : window.MouseEvent)(type, { bubbles: true, cancelable: true, ...init });
      (typeof target === "string" ? one(target) : target).dispatchEvent(event as never);
    };
    const cells = () => [...one("#evidence .strip").querySelectorAll("[data-word]")];
    const input = one("input[name=pattern]") as unknown as HTMLInputElement;
    return { window, one, press, cells, input };
  }

  it("links the list, the chart, the legend and the pattern", async () => {
    const { one, press, input, window } = await opened();
    expect(input.value).toBe("edit!");
    press('#differences [data-pattern="explore -> end"]');
    expect(input.value).toBe("explore -> end");
    expect(one("output").textContent).toContain("exploring, then stops");
    press('#progress [data-pattern="test"]', "keydown", { key: "Enter" });
    expect(input.value).toBe("test");
    press('.legend [data-pattern="edit"]');
    expect(input.value).toBe("edit");
    press('#progress [data-pattern="test"]', "keydown", { key: "a" });
    expect(input.value).toBe("edit");
    input.value = "edit -> (";
    input.dispatchEvent(new window.Event("input", { bubbles: true }) as unknown as Event);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(one("output").textContent).toContain("expected a step");
  });

  it("writes the blocks that were dragged over as a pattern", async () => {
    const { press, cells, input, one } = await opened();
    const words = () => cells().map((cell) => cell.getAttribute("data-word"));
    const first = ["start", ...words().slice(1, 3)].join(" -> ");
    press(cells()[2], "pointerdown");
    press(cells()[0], "pointermove");
    expect(one("#evidence").querySelectorAll(".picked")).toHaveLength(3);
    press(cells()[0], "pointerup");
    expect(input.value).toBe(first);
    const last = cells().length - 1;
    const ending = `${words()[last - 1]} -> end`;
    press(cells()[last - 1], "pointerdown");
    press(cells()[last], "pointerup");
    expect(input.value).toBe(ending);
    press(cells()[1], "pointerdown");
    press("h1", "pointerup");
    expect(one("#evidence").querySelectorAll(".picked")).toHaveLength(0);
    expect(input.value).toBe(ending);
  });

  it("opens a run by a click or a key, copies its expression and closes it", async () => {
    const { one, press, cells, input } = await opened();
    const dialog = one("dialog") as unknown as HTMLDialogElement;
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    press(cells()[1], "pointerdown");
    press(cells()[1], "pointerup");
    expect([dialog.open, input.value]).toEqual([true, "edit!"]);
    press("[data-copy]");
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^human -> /));
    await vi.waitFor(() => expect(one("[data-copy]").textContent).toBe("Copied"));
    press("[data-close]");
    expect(dialog.open).toBe(false);
    press("#evidence .strip", "keydown", { key: "Enter" });
    expect(dialog.open).toBe(true);
    press("dialog");
    expect(dialog.open).toBe(false);
  });

  it("shows everything on request, explains marks and saves a figure", async () => {
    const { one, press, cells, window } = await opened();
    for (const button of ["#more", "#whole"]) {
      press(button);
      expect((one(button) as unknown as HTMLButtonElement).hidden).toBe(true);
    }
    press(cells()[1], "pointermove", { clientX: 5, clientY: 5 });
    expect(one("#tip").textContent).toBe(cells()[1].getAttribute("data-tip"));
    press("h1", "pointermove");
    expect((one("#tip") as unknown as HTMLElement).hidden).toBe(true);
    const saved: Blob[] = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      saved.push(blob as Blob);
      return "blob:x";
    });
    press("[data-save=progress]");
    expect(await saved[0].text()).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg".*#/s);
    one("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  });

  it("fails loudly when a part of the page is missing", async () => {
    vi.stubGlobal("document", new Window().document);
    await expect(import("../src/page/main")).rejects.toThrow("the page has no #data");
  });
});
