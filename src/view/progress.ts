import { MOMENTS, type Layer, type Profile, type Sides } from "../compare/shape";
import { percent } from "../text/line";
import { PANEL, SIDES, WIDTH, headed } from "./panels";
import { drawing, element, label } from "./svg";
import { color, colorOn } from "./theme";

const [TOP, HEIGHT, BELOW, BAND] = [26, 150, 24, 34];
const FLOOR = TOP + HEIGHT + BELOW + BAND;
const ROOMY = 0.12;

const xOf = (left: number, moment: number): number => left + (moment / (MOMENTS - 1)) * PANEL;

const area = (left: number, lower: Profile, upper: Profile, yOf: (share: number) => number): string => {
  const points = [...upper.map((share, moment) => [moment, share]), ...lower.map((share, moment) => [moment, share]).reverse()];
  return `M${points.map(([moment, share]) => `${xOf(left, moment).toFixed(1)} ${yOf(share).toFixed(1)}`).join("L")}Z`;
};

export function progress(layers: Layer[], occurs: Sides<Profile>, names: [a: string, b: string]): string {
  const most = Math.max(...occurs.a, ...occurs.b);
  const panels = SIDES.flatMap(([side, left]) => [
    ...stack(layers, side, left),
    element("path", { d: area(left, Array<number>(MOMENTS).fill(0), occurs[side], (share) => FLOOR - (most ? share / most : 0) * BAND), fill: color("ink") }),
    element("line", { x1: left, x2: left + PANEL, y1: FLOOR, y2: FLOOR, stroke: color("ink") }),
    label(left, FLOOR + 16, "start of the run", { "font-size": 11, fill: color("quiet") }),
    label(left + PANEL, FLOOR + 16, "end", { "font-size": 11, "text-anchor": "end", fill: color("quiet") }),
  ]);
  return drawing(
    WIDTH,
    FLOOR + 22,
    "The activities of the runs from start to end",
    ...headed(names),
    ...panels,
    label(0, FLOOR - BAND - 6, "where the pattern occurs", { "font-size": 11, fill: color("quiet") }),
    label(PANEL, FLOOR - BAND - 6, `at most ${percent(most)} of runs at once`, { "font-size": 11, "text-anchor": "end", fill: color("quiet") }),
  );
}

function stack(layers: Layer[], side: "a" | "b", left: number): string[] {
  const yOf = (share: number): number => TOP + HEIGHT - share * HEIGHT;
  let lower: Profile = Array<number>(MOMENTS).fill(0);
  return layers.flatMap(({ kind, ...profiles }) => {
    const upper = profiles[side].map((share, moment) => lower[moment] + share);
    const drawn = element("path", { d: area(left, lower, upper, yOf), fill: color(kind), stroke: color("surface"), "stroke-width": 1 });
    const inner = profiles[side].map((share, moment) => (moment > 3 && moment < MOMENTS - 4 ? share : 0));
    const widest = inner.indexOf(Math.max(...inner));
    const name =
      inner[widest] > ROOMY
        ? label(xOf(left, widest), yOf(lower[widest] + inner[widest] / 2) + 4, kind, {
            "text-anchor": "middle",
            "font-weight": 600,
            fill: colorOn(kind),
          })
        : "";
    lower = upper;
    return [element("g", { class: "mark", "data-pattern": kind, role: "button", tabindex: 0, "aria-label": kind }, drawn, name)];
  });
}
