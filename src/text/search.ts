import type { Node } from "../grammar/ast";
import { find, type Hit } from "../grammar/find";
import { levelOf } from "../grammar/level";
import { summary } from "../grammar/outline";
import { patternOf } from "../grammar/patterns";
import { trace } from "../grammar/trace";
import type { TracedRun } from "../standards/runs";

export type Match = Hit & { run: TracedRun };

export function search(runs: TracedRun[], text: string): Match[] {
  const pattern = patternOf(text);
  const isOutline = levelOf(pattern) === "outline";
  return runs.flatMap((run) => (isOutline ? outlined(run, pattern) : find(trace(run.process), pattern)).map((hit) => ({ ...hit, run })));
}

function outlined(run: TracedRun, pattern: Node): Hit[] {
  const { process, cells } = summary(trace(run.process));
  return find(process, pattern).map(({ text, steps }) => ({
    text,
    steps: cells.filter(({ at, size }) => steps.some((step) => step >= at && step < at + size)).flatMap((cell) => cell.steps),
  }));
}
