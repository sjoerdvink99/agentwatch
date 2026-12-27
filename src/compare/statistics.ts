import { remember } from "../collections";
import { random } from "./random";

export type Count = { hits: number; of: number };

const FLIPS = 10_000;
const RESAMPLES = 2_000;
const SEED = 20_270_331;
const NORMAL_95 = 1.96;
const [LOW, HIGH] = [0.025, 0.975];
const ROUNDING = 1e-9;
const FALSE_DISCOVERIES = 0.05;

export const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

const flips = new Map<number, Int8Array>();
const resamples = new Map<number, Uint32Array>();

function flipsFor(size: number): Int8Array {
  const room = 2 ** Math.ceil(Math.log2(Math.max(1, size)));
  return remember(flips, room, () => {
    const next = random(SEED);
    return Int8Array.from({ length: FLIPS * room }, () => (next() < 0.5 ? -1 : 1));
  });
}

const resamplesOf = (size: number): Uint32Array =>
  remember(resamples, size, () => {
    const next = random(SEED);
    return Uint32Array.from({ length: RESAMPLES * size }, () => Math.floor(next() * size));
  });

export function chance(changes: number[]): number {
  const moved = changes.filter((change) => change !== 0);
  const observed = Math.abs(moved.reduce((sum, change) => sum + change, 0)) - ROUNDING;
  const signs = flipsFor(moved.length);
  let asLarge = 1;
  for (let round = 0; round < FLIPS; round += 1) {
    let sum = 0;
    for (let at = 0; at < moved.length; at += 1) sum += signs[round * moved.length + at] * moved[at];
    if (Math.abs(sum) >= observed) asLarge += 1;
  }
  return asLarge / (FLIPS + 1);
}

export function interval(changes: number[]): [low: number, high: number] {
  const size = changes.length;
  const picks = resamplesOf(size);
  const means = Float64Array.from({ length: RESAMPLES }, (_, round) => {
    let sum = 0;
    for (let at = 0; at < size; at += 1) sum += changes[picks[round * size + at]];
    return sum / Math.max(1, size);
  }).sort();
  return [means[Math.floor(LOW * RESAMPLES)], means[Math.ceil(HIGH * RESAMPLES) - 1]];
}

export function noise(tasks: Count[][]): number | null {
  const counts = tasks.flat();
  if (!counts.length || counts.some(({ of }) => of < 2)) return null;
  const variance = counts.reduce((sum, { hits, of }) => sum + ((hits / of) * (1 - hits / of)) / (of - 1), 0);
  return (NORMAL_95 * Math.sqrt(variance)) / tasks.length;
}

export function discoveries(chances: number[]): boolean[] {
  const ranked = [...chances].sort((a, b) => a - b);
  const last = ranked.findLastIndex((each, index) => each <= (FALSE_DISCOVERIES * (index + 1)) / ranked.length);
  return chances.map((each) => last >= 0 && each <= ranked[last]);
}
