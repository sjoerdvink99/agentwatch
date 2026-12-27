import { append } from "../src/collections";
import { compare, measure, type Difference } from "../src/compare/compare";
import { comparison } from "../src/compare/comparison";
import type { Fact } from "../src/compare/facts";
import { paired } from "../src/compare/pairing";
import { random } from "../src/compare/random";
import type { Case } from "../src/standards/cases";
import { runsOf } from "./runs";

export type Job =
  | { kind: "compare"; before: string; after: string }
  | { kind: "split"; name: string; seed: number }
  | { kind: "sample"; before: string; after: string; tasks: number; tries: number; seed: number }
  | { kind: "measure"; name: string; patterns: string[] };

export type Compared = { facts: Fact[]; differences: Difference[] };
type Measured = { solved: number; shares: number[] };
export type Results = { compare: Compared; split: Difference[]; sample: Difference[]; measure: Measured };

const HALF = 2;

function shuffled<T>(items: T[], seed: number): T[] {
  const next = random(seed);
  return items
    .map((item) => ({ item, key: next() }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);
}

function byTask(runs: Case[]): Map<string, Case[]> {
  const found = new Map<string, Case[]>();
  for (const run of runs) append(found, run.task, run);
  return found;
}

const taken = (runs: Case[], seed: number, from: number, to: number): Case[] =>
  [...byTask(shuffled(runs, seed)).values()].flatMap((tries) => tries.slice(from, to));

const listed = (before: Case[], after: Case[]): Difference[] => compare(paired(before, after).tasks);

function sampled({ before, after, tasks, tries, seed }: Extract<Job, { kind: "sample" }>): Difference[] {
  const [a, b] = [runsOf(before), runsOf(after)];
  const chosen = new Set(shuffled([...byTask(a).keys()], seed).slice(0, tasks));
  const kept = (runs: Case[]) =>
    taken(
      runs.filter(({ task }) => chosen.has(task)),
      seed,
      0,
      tries,
    );
  return listed(kept(a), kept(b));
}

function measured({ name, patterns }: Extract<Job, { kind: "measure" }>): Measured {
  const runs = runsOf(name);
  const { tasks } = paired(runs, runs);
  return { solved: runs.filter(({ solved }) => solved).length / runs.length, shares: patterns.map((pattern) => measure(tasks, pattern).a) };
}

export function perform(job: Job): Results[Job["kind"]] {
  switch (job.kind) {
    case "compare": {
      const { facts, differences } = comparison([job.before, job.after], paired(runsOf(job.before), runsOf(job.after)));
      return { facts, differences };
    }
    case "split": {
      const runs = runsOf(job.name);
      return listed(taken(runs, job.seed, 0, HALF), taken(runs, job.seed, HALF, 2 * HALF));
    }
    case "sample":
      return sampled(job);
    case "measure":
      return measured(job);
  }
}
