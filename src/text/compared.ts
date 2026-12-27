import type { Difference } from "../compare/compare";
import type { Comparison, Side } from "../compare/comparison";
import type { Fact } from "../compare/facts";
import { readingOf } from "../grammar/patterns";
import { percent, plural, span, type Line } from "./line";

const UNDER = 0.01;

export const FACTS: Record<Fact["name"], string> = { solved: "solved", steps: "tool steps per run", failed: "tool steps that fail" };

export const valueOf = (name: Fact["name"], value: number): string => (name === "steps" ? value.toFixed(0) : percent(value));

const padded = (share: number): string => percent(share).padStart(4);

export const unread = ({ name, unknown }: Side): string[] =>
  unknown.tools.length
    ? [
        `${unknown.share < UNDER ? "Under 1%" : percent(unknown.share)} of the tool steps of ${name} use tools agentwatch does not know and counts as execute: ${unknown.tools.join(", ")}`,
      ]
    : [];

export const leftOut = (count: number): string[] => (count ? [`${plural(count, "run")} left out because only one side has the task`] : []);

export function comparedLines({ a, b, unpaired, tasks, facts, differences }: Comparison): Line[] {
  const listed = differences.filter(({ isListed }) => isListed);
  const size = Math.max(0, ...listed.map(({ pattern }) => pattern.length)) + 2;
  return [
    [span(`${a.name} → ${b.name}`, "strong")],
    [
      span(
        `${plural(tasks.length, "task")}, ${a.runs} and ${b.runs} runs${leftOut(unpaired)
          .map((text) => `, ${text}`)
          .join("")}`,
        "muted",
      ),
    ],
    ...[a, b].flatMap(unread).map((text): Line => [span(text, "attention")]),
    ...(tasks.some(({ a: before, b: after }) => Math.min(before.length, after.length) < 2)
      ? [[span("Noise is not measured, because that needs two or more runs per task.", "muted")]]
      : []),
    ...facts.map(({ name, a: before, b: after, isReal }): Line => [
      span(`${FACTS[name]} ${valueOf(name, before)} → ${valueOf(name, after)}`),
      span(isReal ? "" : ", no more than chance", "muted"),
    ]),
    [],
    ...(listed.length ? listed.map((each) => differenceLine(each, size)) : [[span("No pattern changed by more than chance.")]]),
  ];
}

const differenceLine = ({ pattern, a, b, noise }: Difference, size: number): Line => [
  span(pattern.padEnd(size), "tool"),
  span(`${padded(a)} → ${padded(b)}`),
  span((noise === null ? "" : `noise ±${Math.round(noise * 100)}`).padStart(12), "muted"),
  span(`   ${readingOf(pattern)}`, "muted"),
];
