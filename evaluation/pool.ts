import { once } from "node:events";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import type { Job, Results } from "./jobs";

const SPARE = 2;

export async function performed<K extends Job["kind"]>(jobs: Extract<Job, { kind: K }>[]): Promise<Results[K][]> {
  const results: Results[K][] = [];
  const waiting = [...jobs.entries()];
  const work = async () => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { execArgv: ["--import", "jiti/register"] });
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      worker.postMessage(next[1]);
      [results[next[0]]] = (await once(worker, "message")) as [Results[K]];
    }
    await worker.terminate();
  };
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() - SPARE)) }, work));
  return results;
}
