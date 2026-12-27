import type { Cell } from "../grammar/outline";
import { THEN } from "../grammar/print";
import type { Attempt } from "./pairing";

const LONGEST = 3;
const [START, END, FAILED] = ["start", "end", "!"];

export function candidates(attempts: Attempt[]): string[] {
  const found = new Set<string>();
  for (const { summary } of attempts) for (const words of turnsOf(summary.cells)) for (const pattern of sequencesIn(words)) found.add(pattern);
  return [...found].sort();
}

function turnsOf(cells: Cell[]): string[][] {
  const turns: string[][] = [[]];
  for (const { actor, failed } of cells) {
    if (actor === "human") turns.push([]);
    else turns[turns.length - 1].push(`${actor}${failed ? FAILED : ""}`);
  }
  return turns.filter((words) => words.length).map((words) => [START, ...words, END]);
}

const sequencesIn = (words: string[]): string[] =>
  words.flatMap((_, from) =>
    Array.from({ length: Math.min(LONGEST, words.length - from) }, (__, length) => words.slice(from, from + length + 1))
      .filter((part) => part.some((word) => word !== START && word !== END))
      .flatMap((part) => [part, part.map((word) => word.replace(FAILED, ""))])
      .filter((part) => part.every((word, index) => word !== part[index + 1]))
      .map((part) => part.join(THEN)),
  );

const wordsOf = (pattern: string): string[] => pattern.split(THEN);

export function isWithin(shorter: string, longer: string): boolean {
  const [inner, outer] = [wordsOf(shorter), wordsOf(longer)];
  if (inner.length >= outer.length) return false;
  return outer.some((_, from) => inner.every((word, index) => outer[from + index] === word || outer[from + index] === `${word}${FAILED}`));
}
