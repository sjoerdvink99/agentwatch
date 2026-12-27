import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import { append, ascending } from "../src/collections";
import { cases } from "../src/standards/cases";
import plan from "./plan.json";
import { pathOf } from "./runs";

const COLUMNS = ["trajectory_id", "instance_id", "agent_config_id", "resolved", "trajectory"];
const DOWNLOADS = 6;

const names = new Map(Object.entries(plan.configurations).map(([name, id]) => [id, name]));
const kept = new Map<string, { task: string; id: string; solved: boolean | null; process: string }[]>();

async function read(shard: number): Promise<void> {
  const file = `train-${String(shard).padStart(5, "0")}-of-${String(plan.shards).padStart(5, "0")}.parquet`;
  const response = await fetch(`${plan.source}/${file}`);
  if (!response.ok) throw new Error(`cannot fetch ${file}: ${response.status} ${response.statusText}`);
  for (const row of await parquetReadObjects({ file: await response.arrayBuffer(), columns: COLUMNS, compressors })) {
    const name = names.get(String(row.agent_config_id));
    if (name === undefined) continue;
    for (const { task, id, solved, process } of cases([{ ...row, resolved: Number(row.resolved) }])) append(kept, name, { task, id, solved, process });
  }
}

const waiting = Array.from({ length: plan.shards }, (_, shard) => shard);
const work = async () => {
  for (let shard = waiting.shift(); shard !== undefined; shard = waiting.shift()) await read(shard);
};
await Promise.all(Array.from({ length: DOWNLOADS }, work));

for (const [name, runs] of kept) {
  const lines = runs.sort((a, b) => ascending(a.task, b.task) || ascending(a.id, b.id)).map((run) => JSON.stringify(run));
  writeFileSync(pathOf(name), gzipSync(`${lines.join("\n")}\n`, { level: 9 }));
}
