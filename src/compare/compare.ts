import type { Node } from "../grammar/ast";
import { find } from "../grammar/find";
import { levelOf } from "../grammar/level";
import { PATTERNS, patternOf } from "../grammar/patterns";
import { candidates, isWithin } from "./candidates";
import type { Attempt, Task } from "./pairing";
import { chance, discoveries, interval, mean, noise, type Count } from "./statistics";

export type Change = { a: number; b: number; change: number; low: number; high: number; chance: number };
export type Measure = Change & { pattern: string; noise: number | null };
export type Difference = Measure & { isReal: boolean; isListed: boolean };

const [RAREST, COMMONEST] = [0.05, 0.95];

const searched = ({ run, summary }: Attempt, pattern: Node): Node => (levelOf(pattern) === "outline" ? summary.process : run);

export function matchedCells({ run, summary }: Attempt, pattern: Node): ReadonlySet<number> {
  const isOutline = levelOf(pattern) === "outline";
  const taken = new Set(find(isOutline ? summary.process : run, pattern).flatMap(({ steps }) => steps));
  const isTaken = summary.cells.map(({ at, size, steps }) =>
    (isOutline ? Array.from({ length: size }, (_, offset) => at + offset) : steps).some((step) => taken.has(step)),
  );
  return new Set(isTaken.flatMap((each, index) => (each ? [index] : [])));
}

const rate = ({ hits, of }: Count): number => hits / of;

function counted(tasks: Task[], pattern: Node): { a: Count; b: Count }[] {
  const count = (attempts: Attempt[]): Count => ({
    hits: attempts.filter((attempt) => find(searched(attempt, pattern), pattern).length > 0).length,
    of: attempts.length,
  });
  return tasks.map(({ a, b }) => ({ a: count(a), b: count(b) }));
}

export function changed(pairs: [a: number, b: number][]): Change {
  const [a, b] = [mean(pairs.map(([before]) => before)), mean(pairs.map(([, after]) => after))];
  const changes = pairs.map(([before, after]) => after - before);
  const [low, high] = interval(changes);
  return { a, b, change: b - a, low, high, chance: chance(changes) };
}

const measured = (pattern: string, counts: { a: Count; b: Count }[]): Measure => ({
  pattern,
  ...changed(counts.map(({ a, b }) => [rate(a), rate(b)])),
  noise: noise(counts.map(({ a, b }) => [a, b])),
});

export const measure = (tasks: Task[], pattern: string): Measure => measured(pattern, counted(tasks, patternOf(pattern)));

export function compare(tasks: Task[]): Difference[] {
  const patterns = [...candidates(tasks.flatMap(({ a, b }) => [...a, ...b])), ...PATTERNS.map(({ name }) => name)];
  const found = patterns.flatMap((pattern) => {
    const counts = counted(tasks, patternOf(pattern));
    const share = mean(counts.flatMap(({ a, b }) => [rate(a), rate(b)]));
    return share >= RAREST && share <= COMMONEST ? [measured(pattern, counts)] : [];
  });
  const real = discoveries(found.map((each) => each.chance));
  return found
    .map((each, index) => ({ ...each, isReal: real[index], isListed: real[index] && !found.some((other) => explains(other, each)) }))
    .sort((one, other) => Math.abs(other.change) - Math.abs(one.change) || one.chance - other.chance);
}

const explains = (shorter: Measure, longer: Measure): boolean =>
  Math.abs(shorter.change) + (shorter.noise ?? 0) >= Math.abs(longer.change) && isWithin(shorter.pattern, longer.pattern);
