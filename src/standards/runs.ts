import { MAX_STEPS, stepCount } from "../grammar/ast";
import { print } from "../grammar/print";
import { trace } from "../grammar/trace";
import { isObject, text } from "./records";
import type { Timed } from "./timed";

export type Interval = [start: number, end: number] | null;
export type TracedRun = { id: string; process: string; time: Interval[] };

export function run(id: string, { node, time }: Timed): TracedRun | null {
  return stepCount(node) > MAX_STEPS ? null : { id, process: print(node), time };
}

export const expressions = (items: unknown[]): TracedRun[] => items.flatMap((item) => expression(item) ?? []);

function expression(item: unknown): TracedRun | null {
  const record = typeof item === "string" ? { process: item } : isObject(item) ? item : null;
  if (!record || typeof record.process !== "string") return null;
  try {
    const count = stepCount(trace(record.process));
    const time = Array.isArray(record.time) && record.time.length === count ? record.time.map(interval) : Array<Interval>(count).fill(null);
    return { id: text(record.id) ?? "", process: record.process, time };
  } catch {
    return null;
  }
}

function interval(value: unknown): Interval {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [start, end] = value as unknown[];
  return typeof start === "number" && typeof end === "number" && Number.isFinite(end - start) && end >= start ? [start, end] : null;
}
