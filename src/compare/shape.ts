import { remember } from "../collections";
import { isActivity } from "../grammar/activity";
import type { Activity, Actor, Node } from "../grammar/ast";
import type { Cell } from "../grammar/outline";
import { matchedCells } from "./compare";
import type { Attempt, Task } from "./pairing";
import { mean } from "./statistics";

export const KINDS = ["explore", "edit", "test", "execute", "document", "commit", "plan", "agent", "model"] as const satisfies (Activity | "agent" | "model")[];
export type Kind = (typeof KINDS)[number];

export type Sides<T> = { a: T; b: T };
export type Profile = number[];

export const MOMENTS = 40;

export const kindOf = (actor: Actor): Kind => (isActivity(actor) || actor === "agent" || actor === "model" ? actor : "execute");

const passed = new WeakMap<Cell[], number[]>();

const cellsOverTime = ({ summary: { cells } }: Attempt): number[] =>
  remember(passed, cells, () => {
    const all = cells.flatMap(({ actor, steps }, index) => (actor === "human" ? [] : steps.map(() => index)));
    return all.length ? Array.from({ length: MOMENTS }, (_, moment) => all[Math.floor(((moment + 0.5) / MOMENTS) * all.length)]) : [];
  });

function profile(sets: Attempt[][], holds: (attempt: Attempt) => (cell: number) => boolean): Profile {
  const each = sets.map((attempts) =>
    attempts.map((attempt) => {
      const isHeld = holds(attempt);
      return cellsOverTime(attempt).map((cell) => Number(isHeld(cell)));
    }),
  );
  return Array.from({ length: MOMENTS }, (_, moment) => mean(each.map((runs) => mean(runs.map((run) => run[moment] ?? 0)))));
}

const sided = (tasks: Task[], holds: (attempt: Attempt) => (cell: number) => boolean): Sides<Profile> => ({
  a: profile(
    tasks.map(({ a }) => a),
    holds,
  ),
  b: profile(
    tasks.map(({ b }) => b),
    holds,
  ),
});

export type Layer = Sides<Profile> & { kind: Kind };

export const shape = (tasks: Task[]): Layer[] =>
  KINDS.map((kind) => ({
    kind,
    ...sided(
      tasks,
      ({ summary }) =>
        (cell) =>
          kindOf(summary.cells[cell].actor) === kind,
    ),
  })).filter(({ a, b }) => [...a, ...b].some(Boolean));

export const occurrence = (tasks: Task[], pattern: Node): Sides<Profile> =>
  sided(tasks, (attempt) => {
    const matched = matchedCells(attempt, pattern);
    return (cell) => matched.has(cell);
  });
