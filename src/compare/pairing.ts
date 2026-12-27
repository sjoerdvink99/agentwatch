import { append } from "../collections";
import { isUnknown } from "../grammar/activity";
import { steps, type Node } from "../grammar/ast";
import { summary, type Summary } from "../grammar/outline";
import { trace } from "../grammar/trace";
import type { Case } from "../standards/cases";

export type Attempt = { id: string; solved: boolean | null; run: Node; summary: Summary };
export type Task = { name: string; a: Attempt[]; b: Attempt[] };
export type Pairing = { tasks: Task[]; unpaired: number };

export function paired(a: Case[], b: Case[]): Pairing {
  const [before, after] = [byTask(a), byTask(b)];
  const tasks = [...before].flatMap(([name, own]) => {
    const others = after.get(name);
    return others ? [{ name, a: own.map(attempt), b: others.map(attempt) }] : [];
  });
  const kept = tasks.reduce((total, task) => total + task.a.length + task.b.length, 0);
  return { tasks, unpaired: a.length + b.length - kept };
}

function byTask(cases: Case[]): Map<string, Case[]> {
  const found = new Map<string, Case[]>();
  for (const each of cases) append(found, each.task, each);
  return found;
}

function attempt({ id, solved, process }: Case): Attempt {
  const run = trace(process);
  return { id, solved, run, summary: summary(run) };
}

export type Unknown = { tools: string[]; share: number };

export function unknownIn(attempts: Attempt[]): Unknown {
  const tools = attempts.flatMap(({ run }) => steps(run).flatMap(([step]) => (step.actor === "tool" ? [step] : [])));
  const unknown = tools.filter(isUnknown);
  return { tools: [...new Set(unknown.map(({ name }) => name ?? "unnamed"))].sort(), share: unknown.length / Math.max(1, tools.length) };
}
