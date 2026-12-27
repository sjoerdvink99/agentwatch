import type { Kind } from "../compare/shape";

const COLORS = {
  surface: "#ffffff",
  raised: "#f4f4f2",
  ink: "#191919",
  quiet: "#666666",
  rule: "#e4e4e1",
  band: "#dcdcd8",
  explore: "#257de0",
  edit: "#f47230",
  test: "#00b894",
  execute: "#d0d0cc",
  document: "#a3195b",
  commit: "#4a2bb8",
  plan: "#e8b500",
  agent: "#7d3c0a",
  model: "#7c7c79",
};

export type Color = keyof typeof COLORS;

const DEEP = new Set<Color>(["document", "commit", "agent"] satisfies Kind[]);

export const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
export const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";

export const color = (name: Color): string => COLORS[name];

export const colorOn = (name: Color): string => color(DEEP.has(name) ? "surface" : "ink");
