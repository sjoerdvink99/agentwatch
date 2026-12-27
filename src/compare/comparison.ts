import { summary } from "../grammar/outline";
import { parse } from "../grammar/parse";
import { print } from "../grammar/print";
import { trace } from "../grammar/trace";
import { compare, type Difference } from "./compare";
import { facts, type Fact } from "./facts";
import { unknownIn, type Attempt, type Pairing, type Task, type Unknown } from "./pairing";
import { shape, type Layer } from "./shape";

export type Side = { name: string; runs: number; unknown: Unknown };
export type Comparison = { a: Side; b: Side; unpaired: number; tasks: Task[]; facts: Fact[]; differences: Difference[]; shape: Layer[] };

type PackedAttempt = { id: string; solved: boolean | null; process: string };
type PackedTask = { name: string; a: PackedAttempt[]; b: PackedAttempt[] };
export type Packed = Omit<Comparison, "tasks"> & { tasks: PackedTask[] };

export function comparison([a, b]: [string, string], { tasks, unpaired }: Pairing): Comparison {
  return {
    a: side(
      a,
      tasks.flatMap((task) => task.a),
    ),
    b: side(
      b,
      tasks.flatMap((task) => task.b),
    ),
    unpaired,
    tasks,
    facts: facts(tasks),
    differences: compare(tasks),
    shape: shape(tasks),
  };
}

const side = (name: string, attempts: Attempt[]): Side => ({ name, runs: attempts.length, unknown: unknownIn(attempts) });

const packedAttempt = ({ id, solved, run }: Attempt): PackedAttempt => ({ id, solved, process: print(run) });

export const pack = ({ tasks, ...rest }: Comparison): Packed => ({
  ...rest,
  tasks: tasks.map(({ name, a, b }) => ({ name, a: a.map(packedAttempt), b: b.map(packedAttempt) })),
});

function unpackedAttempt({ id, solved, process }: PackedAttempt): Attempt {
  const run = trace(parse(process));
  return { id, solved, run, summary: summary(run) };
}

export const unpack = ({ tasks, ...rest }: Packed): Comparison => ({
  ...rest,
  tasks: tasks.map(({ name, a, b }) => ({ name, a: a.map(unpackedAttempt), b: b.map(unpackedAttempt) })),
});
