import { PATTERNS } from "../grammar/patterns";
import { span, type Line } from "./line";

const EXAMPLES: [pattern: string, meaning: string][] = [
  ["test!", "a test that failed"],
  ['tool.Bash@"npm test"!', "a command that failed"],
  ['tool@"README.md"', "every step on a file"],
  ["tool.$x@$f! -> ... -> tool.$x@$f~!", "a failure that worked later"],
  ["edit -> ...~test -> commit", "a commit of untested code"],
  ["agent{ tool! }", "a sub-agent with a failed call"],
];

const SYMBOLS = [
  [
    ["->", "then"],
    ["||", "at the same time"],
    ["|", "or"],
    ["!", "failed"],
    ["~!", "did not fail"],
    ["@", "file or command"],
  ],
  [
    ["_", "any step"],
    ["...", "anything"],
    ["...~x", "anything but x"],
    ["start", "the start of a turn"],
    ["end", "the end of a turn"],
    ["$x", "the same name"],
  ],
];

const WIDTH = Math.max(...EXAMPLES.map(([pattern]) => pattern.length)) + 2;

const row = (pattern: string, meaning: string): Line => [span(pattern.padEnd(WIDTH), "tool"), span(meaning, "muted")];

const paired = (pairs: [Line, string][]): Line => pairs.flatMap(([sign, meaning]) => [...sign, span(` ${meaning}   `, "muted")]);

export const SEARCHING: Line[] = [
  [span("Find a pattern by its name, or write one", "strong")],
  ...PATTERNS.map(({ name, meaning }) => row(name, meaning)),
  ...EXAMPLES.map(([pattern, meaning]) => row(pattern, meaning)),
  [],
  ...SYMBOLS.map((symbols) => paired(symbols.map(([symbol, meaning]) => [[span(symbol, "strong")], meaning]))),
];
