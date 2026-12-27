import { label, shortened } from "./svg";

export const WIDTH = 784;
export const PANEL = 376;
export const SIDES = [
  ["a", 0],
  ["b", WIDTH - PANEL],
] as const;

export const headed = (names: [a: string, b: string]): string[] =>
  SIDES.map(([, left], index) => label(left, 14, shortened(names[index], 44), { "font-size": 13, "font-weight": 600 }));
