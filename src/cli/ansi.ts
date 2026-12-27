import type { Line, Span, Tone } from "../text/line";

const ESCAPE = "\u001b[";
const RESET = `${ESCAPE}0m`;
const CODES: Record<Tone, string> = {
  plain: "",
  strong: "1",
  muted: "2",
  fail: "31",
  good: "32",
  attention: "1;33",
  explore: "36",
  edit: "35",
  document: "35",
  test: "33",
  execute: "94",
  commit: "32",
  plan: "37",
  model: "37",
  tool: "36",
  agent: "1;36",
  human: "1;94",
  code: "37",
  _: "37",
};

export const CLEAR_LINE = `${ESCAPE}2K`;

export const isColored = (stream: { isTTY?: boolean }): boolean => Boolean(stream.isTTY) && !process.env.NO_COLOR;

const painted = ({ text, tone }: Span): string => (CODES[tone] ? `${ESCAPE}${CODES[tone]}m${text}${RESET}` : text);

export const paint = (line: Line, colored: boolean): string =>
  line
    .map((each) => (colored ? painted(each) : each.text))
    .join("")
    .trimEnd();

export function print(lines: Line[]): void {
  for (const line of lines) console.log(paint(line, isColored(process.stdout)));
}
