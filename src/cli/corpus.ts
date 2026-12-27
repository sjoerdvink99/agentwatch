import { statSync } from "node:fs";
import type { TracedRun } from "../standards/runs";
import { unplaced } from "../standards/timed";
import { plural } from "../text/line";
import { CLEAR_LINE } from "./ansi";
import { mappingOf, type Options } from "./options";
import { sessionsOf } from "./sessions";
import { files, isUrl, label, moment, runs, since, unique } from "./sources";

export async function corpus(options: Options): Promise<TracedRun[]> {
  const mapping = mappingOf(options);
  const from = options.since === undefined ? null : moment(options.since, Date.now() / 1000);
  const found: TracedRun[] = [];
  const paths = options.sources.length ? options.sources.flatMap(files) : here();
  for (const [index, path] of paths.entries()) {
    progress(index, paths.length);
    if (from !== null && !isUrl(path) && statSync(path).mtimeMs / 1000 < from) continue;
    const read = unique(found, await runs(path, mapping), label(path));
    found.push(...(from === null ? read : since(read, from, untimed)));
  }
  progress(paths.length, paths.length);
  return options["no-resources"] ? found.map(unplaced) : found;
}

const MANY = 200;

function progress(done: number, all: number): void {
  if (all < MANY || !process.stderr.isTTY || (done % MANY && done !== all)) return;
  process.stderr.write(done === all ? `\r${CLEAR_LINE}` : `Reading ${done.toLocaleString("en-US")} of ${all.toLocaleString("en-US")} files\r`);
}

const untimed = (count: number) => console.error(`agentwatch: kept ${plural(count, "run")} without times`);

function here(): string[] {
  const paths = sessionsOf(process.cwd()).map(({ path }) => path);
  if (!paths.length) throw new Error("no Claude Code or Codex sessions of this folder; name a file, a folder or a URL of records");
  return paths;
}
