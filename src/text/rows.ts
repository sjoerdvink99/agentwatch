import type { Nested, Part, Phase, Turn } from "../grammar/outline";
import { clipped, span, width, type Line } from "./line";
import { called, callsLine, ending, shapeLine } from "./words";

export type Row = { depth: number; head: Line; detail: (columns: number) => Line; steps: number[] };

const [FIRST, MIDDLE, LAST] = ["┌ ", "│ ", "└ "];

export const rowsOf = (turns: Turn[]): Row[] => {
  let count = 0;
  return turns.flatMap((turn) => {
    if (turn.prompt === null) return partRows(turn.parts, 0);
    count += 1;
    const isAnswered = turn.parts.length > 0;
    const row: Row = {
      depth: 0,
      head: [span(`❯ ${count}`, "human")],
      detail: (columns) => (isAnswered ? ending(shapeLine(turn.shape), columns) : [span("no reply", "muted")]),
      steps: turn.steps,
    };
    return [row, ...partRows(turn.parts, 1)];
  });
};

const partRows = (parts: Part[], depth: number): Row[] =>
  parts.flatMap((part, index) => (part.t === "phase" ? [phaseRow(part, depth)] : nestedRows(part, bracket(part, parts[index - 1], parts[index + 1]), depth)));

function phaseRow(phase: Phase, depth: number): Row {
  const { actor, calls, steps, isFailed } = phase;
  const isAnswer = actor === "model" && !isFailed;
  return {
    depth,
    head: [span(isAnswer ? "answer" : actor, isFailed ? "fail" : actor)],
    detail: (columns) => (calls.length ? callsLine(phase, columns) : isFailed ? [span("failed", "fail")] : []),
    steps,
  };
}

function nestedRows({ step, steps, parts, shape }: Nested, before: string, depth: number): Row[] {
  const row: Row = {
    depth,
    head: [span(step.actor, step.failed ? "fail" : step.actor)],
    detail: (columns) => {
      const name: Line = [span(before, "agent"), span(called(step), "strong"), ...(step.failed ? [span(" failed", "fail")] : []), span("  ")];
      const own = clipped(name, columns);
      return [...own, ...ending(shapeLine(shape), Math.max(1, columns - width(own)))];
    },
    steps,
  };
  return [row, ...partRows(parts, depth + 1)];
}

function bracket({ group }: Nested, before?: Part, after?: Part): string {
  const isWith = (other?: Part) => group !== null && other?.t === "nested" && other.group === group;
  if (isWith(before)) return isWith(after) ? MIDDLE : LAST;
  return isWith(after) ? FIRST : "";
}
