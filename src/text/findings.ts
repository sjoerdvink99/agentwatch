import { ascending } from "../collections";
import type { TracedRun } from "../standards/runs";
import { bar, moment, short, span, type Line } from "./line";
import { search, type Match } from "./search";

type Found = { run: string; at: string; text: string; steps: number[] };

const SHARE = 100;
const GROUPS = 20;
const BAR = 16;
const EARLIEST = Date.UTC(2000, 0) / 1000;

const isDated = (seconds: number): boolean => seconds >= EARLIEST;

function located({ run, text, steps }: Match): Found {
  const at = steps.map((step) => run.time[step]?.[0]).find((start) => start !== undefined);
  return { run: run.id, at: at !== undefined && isDated(at) ? moment(at) : "", text, steps };
}

const inOrder = (found: Found[]): Found[] => found.sort((a, b) => ascending(a.at, b.at));

export const found = (runs: TracedRun[], pattern: string): Found[] => inOrder(search(runs, pattern).map(located));

export function matchLines(matches: Found[]): Line[] {
  const names = matches.map(({ run }) => short(run));
  const width = Math.max(0, ...names.map((name) => name.length));
  return matches.map(({ at, text }, index) => [span(`${names[index].padEnd(width)}  `, "strong"), ...(at ? [span(`${at}  `, "muted")] : []), span(text)]);
}

export function countLines(matches: Found[]): Line[] {
  const counts = new Map<string, number>();
  for (const { text } of matches) counts.set(text, (counts.get(text) ?? 0) + 1);
  const ranked = [...counts].sort(([, a], [, b]) => b - a);
  const more = ranked.length - GROUPS;
  return [
    ...ranked
      .slice(0, GROUPS)
      .map(([text, count]): Line => [
        span(bar(count / ranked[0][1], BAR), "tool"),
        span(count.toLocaleString("en-US").padStart(7)),
        span(`${((SHARE * count) / matches.length).toFixed(1)}%  `.padStart(9), "muted"),
        span(text),
      ]),
    ...(more > 0 ? [[span(`and ${more.toLocaleString("en-US")} more`, "muted")]] : []),
  ];
}
