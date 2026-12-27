import { existsSync } from "node:fs";
import { fold } from "../grammar/fold";
import { print as write } from "../grammar/print";
import { trace } from "../grammar/trace";
import type { TracedRun } from "../standards/runs";
import { transcript } from "../text/transcript";
import { print } from "./ansi";
import { mappingOf, type Options } from "./options";
import { everySession, sessions, sessionsOf, type Session } from "./sessions";
import { runs } from "./sources";

const COLUMNS = 100;

export async function show(options: Options): Promise<number> {
  if (options.sources.length > 1) throw new Error("show takes one session, file or folder");
  const run = await newest(chosen(options.sources[0]), options);
  if (!run) throw new Error("no runs found; name a session, or a file or folder of traces");
  if (options.grammar) console.log(write(fold(trace(run.process))));
  else print(transcript(run, process.stdout.columns ?? COLUMNS));
  return 0;
}

function chosen(source: string | undefined): Session[] {
  const here = sessionsOf(process.cwd());
  if (source === undefined) return here.length ? here : everySession();
  if (existsSync(source)) return sessions(source);
  const named = [...here, ...everySession()].find(({ name }) => name.startsWith(source));
  if (!named) throw new Error(`no such session, file or folder: ${source}`);
  return [named];
}

async function newest(found: Session[], options: Options): Promise<TracedRun | null> {
  for (const { path } of found) {
    const run = (await runs(path, mappingOf(options))).at(-1);
    if (run) return run;
  }
  return null;
}
