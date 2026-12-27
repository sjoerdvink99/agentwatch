import type { Node } from "../grammar/ast";
import { outline, type Turn } from "../grammar/outline";
import { PATTERNS } from "../grammar/patterns";
import { trace } from "../grammar/trace";
import type { Interval, TracedRun } from "../standards/runs";
import { failures } from "./failures";
import { clipped, dotted, duration, plural, span, width, type Line } from "./line";
import { rowsOf, type Row } from "./rows";
import { search } from "./search";
import { facts } from "./words";

const [HEAD, INDENT, CLOCK, NESTED] = [11, 2, 6, 6];

export function transcript(run: TracedRun, columns: number): Line[] {
  const process = trace(run.process);
  const turns = outline(process);
  return [[span(run.id, "strong")], summed(process, turns, run.time), ...noted(run), [], ...rowsOf(turns).map((row) => drawn(row, run.time, columns))];
}

function drawn(row: Row, time: Interval[], columns: number): Line {
  const taken = elapsed(row.steps.map((step) => time[step]));
  const start: Line = [span(" ".repeat(INDENT * Math.min(row.depth, NESTED))), ...row.head, span(" ".repeat(Math.max(1, HEAD - width(row.head))))];
  const room = Math.max(1, columns - (time.some(Boolean) ? CLOCK : 0) - 1 - width(start));
  const line = clipped([...start, ...row.detail(room)], columns);
  return taken === null ? line : [...line, span(duration(taken).padStart(Math.max(0, columns - width(line))), "muted")];
}

const noted = (run: TracedRun): Line[] =>
  PATTERNS.flatMap(({ name, meaning }) => {
    const { length } = search([run], name);
    return length ? [[span(name, "attention"), span(`  ${meaning}${length > 1 ? ` ×${length}` : ""}`)]] : [];
  });

function elapsed(intervals: Interval[]): number | null {
  let [start, end] = [Infinity, -Infinity];
  for (const interval of intervals) {
    if (!interval) continue;
    start = Math.min(start, interval[0]);
    end = Math.max(end, interval[1]);
  }
  return end > start ? end - start : null;
}

function summed(process: Node, turns: Turn[], time: Interval[]): Line {
  const failed = failures(process);
  const unresolved = failed.filter(({ isRecovered }) => !isRecovered).length;
  const taken = elapsed(time);
  const prompts = turns.filter(({ prompt }) => prompt !== null).length;
  const done = facts(turns);
  return dotted([
    ...(prompts ? [[span(plural(prompts, "prompt"), "muted")]] : []),
    ...(taken === null ? [] : [[span(duration(taken), "muted")]]),
    ...(done.length ? [done] : []),
    ...(failed.length
      ? [[span(`${failed.length} failed, `, "muted"), unresolved ? span(`${unresolved} never worked`) : span("all worked later", "muted")]]
      : []),
  ]);
}
