import { activityOf } from "../grammar/activity";
import type { Gap, Node, Repeat, Step } from "../grammar/ast";
import { kindOf } from "../compare/shape";
import { drawing, element, label } from "./svg";
import { color, colorOn, type Color } from "./theme";

type Drawn = { width: number; height: number; at: (x: number, y: number) => string };

const SIZE = 16;
const SPACE = 2;
const PADDING = 4;
const EDGE = { width: 3, height: SIZE + 6 };
const DOTS = 14;
const CHARACTER = 8;
const CORNER = 0.3;
const RADIUS = 2.5;

const line = (x1: number, y1: number, x2: number, y2: number, stroke: string): string =>
  element("line", { x1, y1, x2, y2, stroke, "stroke-width": 1.6, "stroke-linecap": "round" });

export function block(fill: Color, x: number, y: number, width: number, height: number, isFailed: boolean): string {
  const [middle, center, reach] = [x + width / 2, y + height / 2, Math.min(width, height) * CORNER];
  const cross = isFailed
    ? [
        line(middle - reach, center - reach, middle + reach, center + reach, colorOn(fill)),
        line(middle - reach, center + reach, middle + reach, center - reach, colorOn(fill)),
      ]
    : [];
  return element("rect", { x, y, width, height, rx: RADIUS, fill: color(fill) }) + cross.join("");
}

export const edge = (x: number, y: number, height: number): string => element("rect", { x, y, width: EDGE.width, height, rx: 1.5, fill: color("ink") });

const outlined = (x: number, y: number, width: number, height: number, stroke: string): string =>
  element("rect", { x: x + 0.75, y: y + 0.75, width: width - 1.5, height: height - 1.5, rx: RADIUS, fill: "none", stroke, "stroke-width": 1.5 });

const EDGES: Drawn = { width: EDGE.width, height: EDGE.height, at: (x, y) => edge(x, y, EDGE.height) };

const dots = (x: number, y: number): string => [1, 6, 11].map((left) => element("circle", { cx: x + left + 1, cy: y, r: 1.3, fill: color("quiet") })).join("");

function stepped(step: Step): Drawn {
  if (step.actor === "human") return EDGES;
  const isOpen = step.actor === "_" || (step.actor === "tool" && step.name === null);
  const tint = isOpen ? "quiet" : kindOf(activityOf(step) ?? step.actor);
  if (step.negated)
    return {
      width: SIZE,
      height: SIZE,
      at: (x, y) => outlined(x, y, SIZE, SIZE, color(tint)) + line(x + 3, y + SIZE - 3, x + SIZE - 3, y + 3, color(tint)),
    };
  if (step.body) return framed(drawnOf(step.body), tint);
  return {
    width: SIZE,
    height: SIZE,
    at: (x, y) =>
      isOpen
        ? outlined(x, y, SIZE, SIZE, color(tint)) + block("surface", x + 3, y + 3, SIZE - 6, SIZE - 6, step.failed)
        : block(tint, x, y, SIZE, SIZE, step.failed),
  };
}

const framed = (inner: Drawn, tint: Color): Drawn => {
  const [width, height] = [inner.width + 2 * PADDING, inner.height + 2 * PADDING];
  return { width, height, at: (x, y) => outlined(x, y, width, height, color(tint)) + inner.at(x + PADDING, y + PADDING) };
};

const beside = (items: Drawn[], space = SPACE): Drawn => {
  const height = Math.max(0, ...items.map((item) => item.height));
  return {
    width: items.reduce((total, item) => total + item.width, space * Math.max(0, items.length - 1)),
    height,
    at: (x, y) => {
      let left = x;
      return items
        .map((item) => {
          const drawn = item.at(left, y + (height - item.height) / 2);
          left += item.width + space;
          return drawn;
        })
        .join("");
    },
  };
};

const stacked = (items: Drawn[]): Drawn => ({
  width: Math.max(0, ...items.map((item) => item.width)),
  height: items.reduce((total, item) => total + item.height, SPACE * Math.max(0, items.length - 1)),
  at: (x, y) => {
    let top = y;
    return items
      .map((item) => {
        const drawn = item.at(x, top);
        top += item.height + SPACE;
        return drawn;
      })
      .join("");
  },
});

const written = (text: string): Drawn => ({
  width: text.length * CHARACTER,
  height: SIZE,
  at: (x, y) => label(x + 1, y + SIZE - 4, text, { fill: color("quiet") }),
});

const GAP: Drawn = { width: DOTS, height: SIZE, at: (x, y) => dots(x, y + SIZE / 2) };

const gapped = ({ without }: Gap): Drawn => (without ? beside([GAP, stepped({ ...without, negated: true }), GAP]) : GAP);

const repeated = ({ node, lo, hi, parallel }: Repeat): Drawn =>
  beside([drawnOf(node), written(`${parallel ? "‖" : "×"}${lo === hi ? lo : `${lo}${hi === null ? "+" : `–${hi}`}`}`)]);

function drawnOf(node: Node): Drawn {
  switch (node.t) {
    case "step":
      return stepped(node);
    case "seq":
      return beside(node.items.map(drawnOf));
    case "par":
      return stacked(node.items.map(drawnOf));
    case "alt":
      return beside(
        node.items.flatMap((item, index) => (index ? [written("or"), drawnOf(item)] : [drawnOf(item)])),
        PADDING,
      );
    case "repeat":
      return repeated(node);
    case "gap":
      return gapped(node);
    case "start":
    case "end":
      return EDGES;
  }
}

export function notated(node: Node, x: number, middle: number, width: number): string {
  const drawn = drawnOf(node);
  const scale = Math.min(1, width / Math.max(1, drawn.width));
  return element(
    "g",
    { transform: `translate(${x} ${Math.round(middle - (drawn.height * scale) / 2)}) scale(${Math.round(scale * 100) / 100})` },
    drawn.at(0, 0),
  );
}

export function notation(node: Node, title: string): string {
  const { width, height, at } = drawnOf(node);
  return drawing(width, height, title, at(0, 0));
}
