# Usage

agentwatch reads runs from files, folders and URLs. Nothing is uploaded. It needs Node 20 or later.

```bash
npx agentwatch
```

To keep the command, run `npm install -g agentwatch`.

## Compare

```bash
agentwatch compare opus-4.7.jsonl opus-4.8.jsonl
agentwatch compare jobs/before jobs/after --out page.html
```

Give the runs before and after a change, on the same tasks. Change the model or the harness and keep the other the same, otherwise you cannot tell which one made the difference. [Data](data.md#tasks) says how a run names its task.

It prints what changed and opens a page. The page is one file that works offline, so you can send it to others. It holds the names of files and commands, which `--no-resources` leaves out.

The top of the page says how many runs solved their task, how many tool steps they took and how many of those failed, and whether each changed by more than chance.

### What changed

![Patterns and their share of runs before and after](assets/differences.svg)

Each row is a pattern, drawn as blocks, in words and as text. The ring is its share of runs before and the dot its share after. The gray band is run-to-run noise. If nothing had changed, the dot would be in the band in 95% of comparisons.

Click a row to see that pattern in the other two views. The field takes any [pattern](grammar.md#patterns).

### When in the run

![The share of runs in each activity from start to end](assets/progress.svg)

Every run is stretched to the same length. The colors show the share of runs in each activity at that point, and the black shape shows where the pattern occurs.

### In which runs

![The runs of each task, with the pattern marked](assets/evidence.svg)

Each row is a run and each block an activity. A cross is a failure, a bar is the start or end of a turn, and a check mark means that the run solved the task. The pattern has full color. Tasks where it changed most come first.

Click a run to open it as an expression, with its outline and the steps behind each activity. Drag over blocks to search for that sequence in all runs. **Save SVG** writes a view as a figure for a paper.

### How it decides

1. Only tasks that both sides have count. The share of a pattern is taken per task first and then averaged, so each task weighs the same.
2. It tests every sequence of up to three activities that occurs, with the start and the end of a turn, and the named patterns.
3. A sign-flip test over the tasks says how likely a change is by chance. The Benjamini-Hochberg procedure keeps the expected share of false findings at 5%.
4. A longer pattern is listed only when it changed more than every shorter one inside it.
5. Noise comes from runs of the same task, so it needs two or more runs per task. The test works with one.

Tools that agentwatch does not know count as `execute`. They are named above the results, because a tool with a wrong label looks like a change in behavior.

## Search

`find` and `show` read the sessions of Claude Code and Codex in the current folder, or the runs you name.

```bash
agentwatch find 'tool.Bash@"npm test"!'
agentwatch find 'edit -> ...~test -> end'
agentwatch find 'tool! -> model -> _' --count
agentwatch show 7f3c2a10
```

- `find` prints every match of a pattern. A pattern of activities searches the [outline](grammar.md#outline), any other searches every step. It exits with 1 when there is none and with 2 when the pattern is not valid.
- `show` prints one run as an [outline](grammar.md#outline), by the start of its id or by its file. Without either it takes the newest session.

| Option | Does |
|---|---|
| `--out` | write the page of `compare` to a file |
| `--json` | print JSON |
| `--count` | rank what `find` found |
| `--grammar` | have `show` write the run as an expression |
| `--since` | keep runs since a span such as `7d`, or an ISO 8601 date, in `find` |
| `--trace` | [map](data.md#your-own-records) the fields of your own records |
| `--no-resources` | leave out files and commands |

### Named patterns

These have a name in [`grammar/patterns.json`](../grammar/patterns.json). Use the name wherever a pattern goes.

| Name | Finds | Pattern |
|---|---|---|
| `collision` | agents that change one file at the same time | `agent{ edit@$f \| document@$f }[2,]` |
| `broken` | an agent that stops while its last test failed | `test! -> ...~test -> model -> end` |
| `untested` | an agent that changes code and stops without a test | `edit -> ...~test -> model -> end` |
| `loop` | an agent that edits one file and fails its test, three times in a row | `(edit@$f -> ...~test -> test! -> ...~edit){3,}` |
| `retry` | an agent that repeats what just failed | `tool.$x@$f! -> model -> tool.$x@$f!` |
| `streak` | an agent that fails three times in a row | `(tool! -> model){3,}` |

`broken` and `untested` do not look at edits and tests inside a sub-agent.

## Build on it

```ts
import { cases, comparison, find, paired, parse, print, read } from "agentwatch";
```

| Function | Does |
|---|---|
| `read(records, format?)` | reads records in any [known format](data.md) into runs with an `id`, a `process` and a `time` for each step |
| `cases(records, format?)` | reads runs with their `task` and whether they `solved` it |
| `comparison(names, paired(before, after))` | gives the facts, the differences and the shape of two sets of cases |
| `find(run, pattern)` | gives each match as an expression and the positions of its steps |
| `parse(text)`, `print(node)` | turn text into a typed tree and back |
| `outline(node)`, `summary(node)` | give the outline of a trace as parts, and as one expression to search in |
| `activityOf(step)` | tells the activity of a step |
| `say(node)`, `levelOf(node)` | write a pattern in words, and tell whether it searches the outline or every step |
| `trace(process)`, `steps(node)`, `fold(node)` | write out every step, list the steps, and fold what repeats |

## What is shown

A trace knows whether a command failed by its exit code. In `npm test | tail` that code is the one of `tail`, so agentwatch says that a test ran and never that it passed.

agentwatch shows who acted, which tool, which file or command, when, and whether it failed. Of a command it keeps the program and its subcommand, such as `git push`. It never shows prompts, answers, arguments or the contents of files.
