import { writeFileSync } from "node:fs";
import type { Difference } from "../src/compare/compare";
import { mean } from "../src/compare/statistics";
import { percent } from "../src/text/line";
import type { Compared, Job } from "./jobs";
import plan from "./plan.json";
import { performed } from "./pool";

const SPLITS = 5;
const DRAWS = 5;
const SHOWN = 3;
const SIZES = [10, 20, 40, 80];
const TRIES = [1, 5];
const BANDS = [
  { name: "20 points or more", from: 0.2, to: Infinity },
  { name: "10 to 20 points", from: 0.1, to: 0.2 },
  { name: "under 10 points", from: 0, to: 0.1 },
];

type Pair = { before: string; after: string };
type Sample = Extract<Job, { kind: "sample" }>;

const listed = (found: Difference[]): Difference[] => found.filter(({ isListed }) => isListed);
const table = (head: string[], rows: string[][]): string => [head, head.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");
const code = (pattern: string): string => `\`${pattern.replaceAll("|", "\\|")}\``;
const moved = ({ a, b }: { a: number; b: number }): string => `${percent(a)} → ${percent(b)}`;

function comparisonRow({ change, before, after }: Pair & { change: string }, { facts, differences }: Compared): string[] {
  const solved = facts.find(({ name }) => name === "solved");
  const found = listed(differences);
  const largest = found.slice(0, SHOWN).map((each) => `${code(each.pattern)} ${moved(each)}`);
  return [change, before, after, solved ? `${moved(solved)}${solved.isReal ? "" : " (chance)"}` : "", String(found.length), largest.join("<br>")];
}

function recovered(full: Difference[], sample: Difference[], { from, to }: (typeof BANDS)[number]): number[] {
  const real = new Map(sample.filter(({ isReal }) => isReal).map(({ pattern, change }) => [pattern, Math.sign(change)]));
  return listed(full)
    .filter(({ change }) => Math.abs(change) >= from && Math.abs(change) < to)
    .map(({ pattern, change }) => Number(real.get(pattern) === Math.sign(change)));
}

const compares = plan.comparisons.map(({ before, after }) => ({ kind: "compare" as const, before, after }));
const splits = plan.splits.flatMap((name) => Array.from({ length: SPLITS }, (_, seed) => ({ kind: "split" as const, name, seed: seed + 1 })));
const samples: Sample[] = plan.samples.flatMap(({ before, after }) =>
  SIZES.flatMap((tasks) =>
    TRIES.flatMap((tries) => Array.from({ length: DRAWS }, (_, seed) => ({ kind: "sample" as const, before, after, tasks, tries, seed: seed + 1 }))),
  ),
);
const measures = plan.tracked.configurations.map((name) => ({ kind: "measure" as const, name, patterns: plan.tracked.patterns }));

const compared = await performed(compares);
const halves = await performed(splits);
const drawn = await performed(samples);
const tracked = await performed(measures);

const fullOf = ({ before, after }: Pair): Difference[] =>
  compared[plan.comparisons.findIndex((each) => each.before === before && each.after === after)].differences;

const alarms = halves.filter((found) => listed(found).length);

const sampleRows = SIZES.flatMap((tasks) =>
  TRIES.map((tries) => [
    String(tasks),
    String(tries),
    ...BANDS.map((band) =>
      percent(
        mean(samples.flatMap((sample, index) => (sample.tasks === tasks && sample.tries === tries ? recovered(fullOf(sample), drawn[index], band) : []))),
      ),
    ),
  ]),
);

const report = `# Results

Written by \`npm run evaluate\` from the runs in \`examples/\`.

## What each change did

*Listed* counts the patterns that changed by more than chance and are not explained by a shorter one. The last column has the ${SHOWN} largest.

${table(
  ["change", "before", "after", "solved", "listed", "largest"],
  plan.comparisons.map((each, index) => comparisonRow(each, compared[index])),
)}

## Runs that did not change

Each of ${plan.splits.length} configurations was split at random into two sets with two runs per task, ${SPLITS} times. ${alarms.length} of ${halves.length} splits listed a pattern.

## How many runs it takes

The share of the patterns listed with all runs that is found again, with the same direction, in a random part of them. It is the mean of ${plan.samples.length} comparisons with ${DRAWS} draws each.

${table(["tasks", "runs per task", ...BANDS.map(({ name }) => name)], sampleRows)}

## One pattern across versions

${table(
  ["configuration", "solved", ...plan.tracked.patterns.map(code)],
  plan.tracked.configurations.map((name, index) => [name, percent(tracked[index].solved), ...tracked[index].shares.map(percent)]),
)}
`;

const results = {
  comparisons: plan.comparisons.map((each, index) => ({ ...each, facts: compared[index].facts, differences: listed(compared[index].differences) })),
  splits: splits.map(({ name, seed }, index) => ({ name, seed, listed: listed(halves[index]).map(({ pattern }) => pattern) })),
};

writeFileSync(new URL("./results.md", import.meta.url), report);
writeFileSync(new URL("./results.json", import.meta.url), `${JSON.stringify(results, null, 2)}\n`);
