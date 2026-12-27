import type { Mapping } from "./channels";
import { CASES } from "./conventions";
import { read, type Format } from "./read";
import { isObject, records, text, type Record_ } from "./records";
import type { TracedRun } from "./runs";

export type Case = TracedRun & { task: string; solved: boolean | null };

const PASSED = 1;

export const cases = (source: unknown, how?: Format | Mapping): Case[] =>
  records(source)
    .filter(isObject)
    .flatMap((record) => {
      const task = taskOf(record);
      const [run] = task === null ? [] : read([record], how);
      return task !== null && run ? [{ ...run, task, solved: solvedIn(record) }] : [];
    });

export const taskOf = (record: Record_): string | null => CASES.task.map((key) => text(record[key])).find(Boolean) ?? null;

export function isSolved(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  const score = value === "" ? NaN : Number(text(value) ?? NaN);
  return Number.isNaN(score) ? null : score >= PASSED;
}

const solvedIn = (record: Record_): boolean | null => isSolved(CASES.solved.map((key) => record[key]).find((value) => value !== undefined));
