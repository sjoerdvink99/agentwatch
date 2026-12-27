<p align="center"><img src="docs/assets/logo.svg" width="96" alt=""></p>

<h1 align="center">agentwatch</h1>

<p align="center">See what changes in how an agent works when its model or harness changes, in a grammar of agent processes.</p>

<p align="center"><a href="https://github.com/sjoerdvink99/agentwatch/actions/workflows/ci.yml"><img src="https://github.com/sjoerdvink99/agentwatch/actions/workflows/ci.yml/badge.svg" alt="CI"></a> <a href="https://www.npmjs.com/package/agentwatch"><img src="https://img.shields.io/npm/v/agentwatch" alt="npm"></a> <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License"></a></p>

A new model or a new version of a harness can solve as many tasks as before and still work in another way. agentwatch compares the runs before and after, and tells what changed apart from run-to-run noise.

```bash
npx agentwatch compare before.jsonl after.jsonl
```

There is nothing to set up, and your runs stay on your machine. To try it, take [real runs](examples/NOTICE.txt) of two models in the same harness:

```bash
RUNS=https://github.com/sjoerdvink99/agentwatch/raw/main/examples
npx agentwatch compare $RUNS/opus-4.6.jsonl.gz $RUNS/opus-4.7.jsonl.gz
```

Opus 4.7 solves about as many tasks as Opus 4.6. But it has a failed edit in 83% of its runs, up from 7%. The page starts with what changed:

<p align="center"><img src="docs/assets/differences.svg" width="560" alt="Patterns with their share of runs for both models. A failed edit goes from 7% to 83%."></p>

Choose a pattern to see when in the run it occurs:

<p align="center"><img src="docs/assets/progress.svg" width="784" alt="The share of runs in each activity from start to end, for both models. Failed edits come halfway through the runs of Opus 4.7."></p>

Below that are the runs themselves, with the pattern marked:

<p align="center"><img src="docs/assets/evidence.svg" width="784" alt="Runs of three tasks as rows of colored blocks. Failed edits are marked with a cross."></p>

## The grammar

A run, its outline and what you look for in it are written in one language:

```text
trace     human -> model -> tool.Read@"app.ts" -> model -> tool.Edit@"app.ts"!
outline   explore -> edit!
pattern   edit -> ...~test -> end
```

The trace says what one run did, and the outline says it in activities. The pattern finds a run that changed code and stopped without a test. agentwatch also says a pattern in words and draws it as blocks. `->` is then, `||` at the same time, `|` or, and `!` failed. `...~test` is anything but a test. Every mark in the views is such a pattern, which you can read, change and run.

## Commands

| You want to | Run |
|---|---|
| see what a new model or harness changes | `agentwatch compare before.jsonl after.jsonl` |
| find a pattern in your runs | `agentwatch find 'tool.Bash@"npm test"!'` |
| read one run as an outline | `agentwatch show` |

Without a file, the last two read the Claude Code and Codex sessions of your folder. agentwatch also reads Harbor jobs, SWE-agent, OpenHands, OpenTelemetry, Inspect AI and [other traces](docs/data.md).

## Build on it

The grammar and the readers are a typed library without dependencies:

```ts
import { readFileSync } from "node:fs";
import { find, read } from "agentwatch";

for (const run of read(readFileSync("session.jsonl", "utf8"))) console.log(find(run.process, "tool! -> model -> _"));
```

## In Claude Code

```text
/plugin install agentwatch --marketplace sjoerdvink99/agentwatch
```

`/agentwatch:compare` lets Claude compare sets of runs and answer questions about them.

## Documentation

- [Usage](docs/usage.md) covers the page and the commands.
- [Grammar](docs/grammar.md) defines the language.
- [Data](docs/data.md) lists the traces it reads and how to map your own.
- [Design](docs/design.md) says who it is for and what guides it.
- [Evaluation](evaluation/README.md) compares 20 sets of real runs and checks for false findings.

[Contributions](CONTRIBUTING.md) are welcome. Cite agentwatch with [CITATION.cff](CITATION.cff). Released under the [MIT License](LICENSE).
