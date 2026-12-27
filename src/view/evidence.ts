import { matchedCells } from "../compare/compare";
import type { Attempt, Task } from "../compare/pairing";
import { kindOf } from "../compare/shape";
import type { Node } from "../grammar/ast";
import type { Cell } from "../grammar/outline";
import { block, edge } from "./notation";
import { PANEL, SIDES, WIDTH, headed } from "./panels";
import { drawing, element, label, shortened } from "./svg";
import { MONO, color } from "./theme";

type Strip = { attempt: Attempt; hits: ReadonlySet<number> };
type Row = { index: number; name: string; a: Strip[]; b: Strip[] };

const [HEAD, NAME, GAP] = [30, 24, 14];
const [CELL, TALL, LINE, OUTCOME] = [11, 13, 17, 18];
const PER_LINE = Math.floor((PANEL - OUTCOME) / CELL) - 1;
const LONGEST = 44;
const FADED = 0.3;

export function evidence(tasks: Task[], pattern: Node, names: [a: string, b: string], limit: number): string {
  const searched = (attempt: Attempt): Strip => ({ attempt, hits: matchedCells(attempt, pattern) });
  const rows = tasks
    .map(({ name, a, b }, index): Row => ({ index, name, a: a.map(searched), b: b.map(searched) }))
    .sort((one, other) => changeOf(other) - changeOf(one))
    .slice(0, limit);
  let y = HEAD;
  const drawn = rows.map((row) => {
    const top = y;
    y += NAME + Math.max(heightOf(row.a), heightOf(row.b)) + GAP;
    return taskRow(row, top);
  });
  return drawing(WIDTH, y, "The runs of each task, with the pattern marked", ...headed(names), ...drawn);
}

const matched = (strips: Strip[]): number => strips.filter(({ hits }) => hits.size).length;

const changeOf = ({ a, b }: Row): number => Math.abs(matched(b) / b.length - matched(a) / a.length);

const linesOf = ({ attempt }: Strip): number => Math.max(1, Math.ceil(attempt.summary.cells.length / PER_LINE));

const heightOf = (strips: Strip[]): number => strips.reduce((total, each) => total + linesOf(each) * LINE, 0);

const taskRow = (row: Row, top: number): string =>
  element(
    "g",
    {},
    element("line", { x1: 0, x2: WIDTH, y1: top - 4, y2: top - 4, stroke: color("rule") }),
    label(0, top + 13, shortened(row.name, LONGEST), { "font-size": 11, "font-family": MONO, fill: color("quiet") }),
    ...SIDES.flatMap(([side, left]) => [
      label(left + PANEL, top + 13, `in ${matched(row[side])} of ${row[side].length} runs`, { "font-size": 11, "text-anchor": "end", fill: color("quiet") }),
      column(row[side], `${row.index} ${side}`, left, top + NAME),
    ]),
  );

function column(strips: Strip[], place: string, left: number, top: number): string {
  let y = top;
  return strips
    .map((each, index) => {
      const drawn = strip(each, `${place} ${index}`, left, y);
      y += linesOf(each) * LINE;
      return drawn;
    })
    .join("");
}

export const wordOf = ({ actor, failed }: Cell): string => `${actor}${failed ? "!" : ""}`;

function strip({ attempt, hits }: Strip, place: string, left: number, top: number): string {
  const { id, solved, summary } = attempt;
  const placeOf = (index: number): [x: number, y: number] => [left + OUTCOME + (index % PER_LINE) * CELL, top + Math.floor(index / PER_LINE) * LINE];
  const cells = summary.cells.map((cell, index) => {
    const [x, y] = placeOf(index);
    const drawn = cell.actor === "human" ? edge(x + CELL - 5, y, TALL) : block(kindOf(cell.actor), x, y, CELL - 1, TALL, cell.failed);
    return element("g", { "data-word": wordOf(cell), "data-tip": wordOf(cell), opacity: cell.actor === "human" || hits.has(index) ? null : FADED }, drawn);
  });
  const [x, y] = placeOf(Math.max(0, summary.cells.length - 1));
  return element(
    "g",
    { class: "strip", "data-run": place, role: "button", tabindex: 0, "aria-label": `${id}: ${summary.cells.map(wordOf).join(", ")}` },
    solved === null ? "" : label(left, top + 11, solved ? "✓" : "–", { fill: color(solved ? "ink" : "quiet") }),
    ...cells,
    element("g", { "data-word": "end", "data-tip": "end" }, edge(x + CELL + 1, y, TALL)),
  );
}
