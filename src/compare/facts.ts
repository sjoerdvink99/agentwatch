import { steps } from "../grammar/ast";
import { changed, type Change } from "./compare";
import type { Attempt, Task } from "./pairing";
import { discoveries, mean } from "./statistics";

export type Fact = Change & { name: "solved" | "steps" | "failed"; isReal: boolean };

const toolsOf = ({ run }: Attempt) => steps(run).flatMap(([step]) => (step.actor === "tool" ? [step] : []));

const VALUES: Record<Fact["name"], (attempt: Attempt) => number | null> = {
  solved: ({ solved }) => (solved === null ? null : Number(solved)),
  steps: (attempt) => toolsOf(attempt).length,
  failed: (attempt) => {
    const tools = toolsOf(attempt);
    return tools.length ? tools.filter(({ failed }) => failed).length / tools.length : null;
  },
};

export function facts(tasks: Task[]): Fact[] {
  const found = (Object.keys(VALUES) as Fact["name"][]).flatMap((name) => {
    const known = (attempts: Attempt[]): number[] => attempts.map(VALUES[name]).filter((value) => value !== null);
    const pairs = tasks.map(({ a, b }) => [known(a), known(b)]).filter((sides) => sides.every((values) => values.length));
    return pairs.length ? [{ name, ...changed(pairs.map(([a, b]) => [mean(a), mean(b)])) }] : [];
  });
  const real = discoveries(found.map((each) => each.chance));
  return found.map((each, index) => ({ ...each, isReal: real[index] }));
}
