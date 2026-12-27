#!/usr/bin/env node
import { version } from "../../package.json";
import { PATTERNS } from "../grammar/patterns";
import { parsed, type Options } from "./options";

const USAGE = `agentwatch: a grammar of agent processes, to see what a new model or harness changes

  agentwatch compare <before> <after>   what changed between two sets of runs of the same tasks
  agentwatch find <pattern> [<runs>]    every place where a pattern occurs
  agentwatch show [<run>]               one run as an outline, or the newest session of this folder

<runs> is one or more files, folders or URLs. Without it, the Claude Code and Codex sessions of this folder.
<pattern> is an expression in the grammar, or a name: ${PATTERNS.map(({ name }) => name).join(", ")}.

  --out <file>        have compare write its page to a file instead of opening it
  --json              print the result as JSON
  --count             have find rank what it found
  --grammar           have show write the run as an expression
  --since <when>      keep runs since a date such as 2026-12-01, or a span such as 7d or 12h
  --trace <mapping>   map the fields of your records, as JSON or a JSON file
  --no-resources      leave out files and commands

  agentwatch compare opus-4.7.jsonl opus-4.8.jsonl
  agentwatch find 'edit -> ...~test -> end'
  agentwatch find 'tool! -> model -> _' --count`;

type Command = (options: Options) => Promise<number>;

const COMMANDS = new Map<string, () => Promise<Command>>([
  ["compare", async () => (await import("./compare")).compare],
  ["show", async () => (await import("./show")).show],
  ["find", async () => (await import("./find")).find],
]);

async function run(args: string[]): Promise<number> {
  const { positionals, ...flags } = parsed(args);
  if (flags.version || flags.help) {
    console.log(flags.version ? version : USAGE);
    return 0;
  }
  const [first = "show"] = positionals;
  const command = COMMANDS.get(first);
  if (!command) throw new Error(`unknown command ${JSON.stringify(first)}, expected one of ${[...COMMANDS.keys()].join(", ")}`);
  return (await command())({ ...flags, sources: positionals.slice(1) });
}

const args = process.argv.slice(2);

try {
  process.exitCode = await run(args);
} catch (error) {
  console.error(`agentwatch: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = args[0] === "find" ? 2 : 1;
}
