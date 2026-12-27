import { matchedCells } from "../compare/compare";
import type { Attempt } from "../compare/pairing";
import { step, steps, type Node } from "../grammar/ast";
import { fold } from "../grammar/fold";
import { passages, type Passage } from "../grammar/outline";
import { THEN, print } from "../grammar/print";
import { plural } from "../text/line";
import { wordOf } from "./evidence";
import { notation } from "./notation";
import { element, escaped } from "./svg";

const ARROW = escaped(THEN.trim());

const expression = (text: string): string => element("code", {}, escaped(text).replaceAll(ARROW, element("i", {}, ARROW)));

export function opened(attempt: Attempt, pattern: Node, task: string, title: string): string {
  const { run, solved, summary } = attempt;
  const hits = matchedCells(attempt, pattern);
  const all = steps(run);
  const failed = all.filter(([each]) => each.failed).length;
  const said = [title, solved === null ? "" : solved ? "solved the task" : "did not solve the task", plural(all.length, "step"), `${failed} failed`];
  const line = ({ cells, node }: Passage, index: number): string => {
    const own = cells.map((cell) => summary.cells[cell]);
    const drawn = own.map(({ actor, failed: isFailed }) => notation(step(actor, { failed: isFailed }), actor)).join("");
    return element(
      "li",
      { class: cells.some((cell) => hits.has(cell)) ? "hit" : null },
      element("span", { class: "blocks" }, drawn),
      element("span", { class: "word" }, own.map(wordOf).map(escaped).join(" ")),
      expression(`${index ? THEN.trimStart() : ""}${print(fold(node))}`),
    );
  };
  return [
    element(
      "header",
      {},
      element("div", {}, element("h2", { id: "run" }, escaped(task)), element("p", {}, escaped(said.filter(Boolean).join(" · ")))),
      element("button", { type: "button", "data-copy": print(fold(run)) }, "Copy expression"),
      element("button", { type: "button", "data-close": "" }, "Close"),
    ),
    element("h3", {}, "Outline"),
    expression(print(fold(summary.process))),
    element("h3", {}, "Every step"),
    element("ol", {}, ...passages(run, summary.cells).map(line)),
  ].join("");
}
