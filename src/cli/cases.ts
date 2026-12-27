import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { cases, isSolved, taskOf, type Case } from "../standards/cases";
import type { Mapping } from "../standards/channels";
import { read } from "../standards/read";
import { mapping as objectOf } from "../standards/records";
import { unplaced } from "../standards/timed";
import { mappingOf, type Options } from "./options";
import { files, isFolder, label, records } from "./sources";

const TRIAL = /[\\/]agent[\\/]trajectory\.json$/;
const RESULT = "result.json";

export async function casesIn(source: string, options: Options): Promise<Case[]> {
  const paths = files(source);
  const trials = paths.filter((path) => TRIAL.test(path));
  const how = mappingOf(options);
  const found: Case[] = [];
  for (const path of trials.length ? trials : paths) found.push(...(await casesOf(path, source, how)));
  if (!found.length)
    throw new Error(`no tasks in ${source}; a record names its task with task_id, instance_id, task_name or task, and a folder with the name of the file`);
  return options["no-resources"] ? found.map((each) => ({ ...each, ...unplaced(each) })) : found;
}

async function casesOf(path: string, source: string, how: Mapping | undefined): Promise<Case[]> {
  const content = await records(path);
  const named = cases(content, how);
  if (named.length || !isFolder(source)) return named;
  const result = resultOf(path);
  const task = taskOf(result) ?? relative(source, join(dirname(path), label(path)));
  return read(content, how).map((run) => ({ ...run, task, solved: isSolved(objectOf(objectOf(result.verifier_result).rewards).reward) }));
}

function resultOf(path: string): Record<string, unknown> {
  const beside = join(dirname(dirname(path)), RESULT);
  return TRIAL.test(path) && existsSync(beside) ? objectOf(JSON.parse(readFileSync(beside, "utf8"))) : {};
}
