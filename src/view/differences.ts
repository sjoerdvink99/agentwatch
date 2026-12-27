import type { Difference } from "../compare/compare";
import { patternOf, readingOf } from "../grammar/patterns";
import { percent } from "../text/line";
import { notated } from "./notation";
import { drawing, element, label, shortened } from "./svg";
import { MONO, color } from "./theme";

const [WIDTH, ROW, HEAD, KEY, GROUPS] = [560, 46, 36, 28, 12];
const [NOTATION, WORDS, FROM, TO] = [8, 88, 352, 464];
const [LONGEST_WORDS, LONGEST_PATTERN] = [42, 38];
const DOT = 5;
const SHOWN = 5;

const xOf = (share: number): number => FROM + Math.min(1, Math.max(0, share)) * (TO - FROM);

type Group = { title: string; rows: Difference[]; hidden: number };

export function differences(found: Difference[], names: [a: string, b: string], chosen: string, isWhole: boolean): string {
  const grouped = (title: string, rows: Difference[]): Group[] => {
    const shown = rows.slice(0, isWhole ? rows.length : SHOWN);
    return rows.length ? [{ title, rows: shown, hidden: rows.length - shown.length }] : [];
  };
  const groups = [
    ...grouped(
      `More often in ${names[1]}`,
      found.filter(({ change }) => change > 0),
    ),
    ...grouped(
      `Less often in ${names[1]}`,
      found.filter(({ change }) => change < 0),
    ),
  ];
  let y = KEY;
  const drawn = groups.map((group) => {
    const top = y;
    y += HEAD + group.rows.length * ROW + GROUPS;
    return section(group, top, chosen);
  });
  return drawing(WIDTH, y, "Patterns whose share of runs changed", key(names), ...drawn);
}

const ring = (x: number, y: number): string => element("circle", { cx: x, cy: y, r: DOT - 1, fill: color("surface"), stroke: color("ink"), "stroke-width": 2 });
const dot = (x: number, y: number): string => element("circle", { cx: x, cy: y, r: DOT, fill: color("ink") });

const key = ([a, b]: [string, string]): string =>
  [
    ring(NOTATION + DOT, 9),
    label(NOTATION + 16, 13, shortened(a, 26), { fill: color("quiet") }),
    dot(NOTATION + 196, 9),
    label(NOTATION + 207, 13, shortened(b, 26), { fill: color("quiet") }),
    element("rect", { x: 404, y: 3, width: 18, height: 12, rx: 3, fill: color("band") }),
    label(428, 13, "run-to-run noise", { fill: color("quiet") }),
  ].join("");

const section = ({ title, rows, hidden }: Group, top: number, chosen: string): string =>
  element(
    "g",
    {},
    label(NOTATION, top + 22, title, { "font-size": 14, "font-weight": 600 }),
    hidden ? label(WIDTH - 8, top + 22, `and ${hidden} more`, { "text-anchor": "end", fill: color("quiet") }) : "",
    ...rows.map((each, index) => row(each, top + HEAD + index * ROW, each.pattern === chosen)),
  );

function row(each: Difference, top: number, isChosen: boolean): string {
  const { pattern, a, b, noise } = each;
  const y = top + ROW / 2;
  const reading = readingOf(pattern);
  const shares = `${percent(a)} → ${percent(b)}`;
  return element(
    "g",
    { class: "mark", "data-pattern": pattern, "aria-label": `${reading}, ${shares}`, "aria-pressed": String(isChosen), tabindex: 0, role: "button" },
    element("rect", { x: 0, y: top + 1, width: WIDTH, height: ROW - 2, rx: 6, fill: isChosen ? color("raised") : "transparent" }),
    notated(patternOf(pattern), NOTATION, y, WORDS - NOTATION - 10),
    label(WORDS, y - 3, shortened(reading, LONGEST_WORDS), { "font-size": 13 }),
    label(WORDS, y + 13, shortened(pattern, LONGEST_PATTERN), { "font-size": 11, "font-family": MONO, fill: color("quiet") }),
    element("line", { x1: FROM, x2: TO, y1: y, y2: y, stroke: color("rule"), "stroke-width": 2, "stroke-linecap": "round" }),
    noise === null ? "" : element("rect", { x: xOf(a - noise), y: y - 7, width: xOf(a + noise) - xOf(a - noise), height: 14, rx: 3, fill: color("band") }),
    element("line", { x1: xOf(a), x2: xOf(b), y1: y, y2: y, stroke: color("ink"), "stroke-width": 2 }),
    ring(xOf(a), y),
    dot(xOf(b), y),
    label(WIDTH - 8, y + 4, shares, { "font-size": 12, "text-anchor": "end", style: "font-variant-numeric:tabular-nums" }),
  );
}
