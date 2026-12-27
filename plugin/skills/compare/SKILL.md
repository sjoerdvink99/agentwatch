---
name: compare
description: Compare runs of LLM agents with agentwatch to see what a new model, harness version or prompt changed in how the agent works, and search or summarize agent traces. Use when asked what changed after a model or harness upgrade, why a benchmark score moved, or to look at, debug or search agent runs, such as Claude Code or Codex sessions, Harbor jobs, SWE-agent or OpenHands trajectories, OpenTelemetry spans, Inspect AI .eval logs, or any JSONL of agent steps.
---

# agentwatch

agentwatch writes every run of an agent as an expression in a small grammar, such as `human -> model -> tool.search! -> model`, compares two sets of runs, and finds patterns in many runs at once.

## 1. Get the facts

A source is a file, a folder or a URL, and the format is detected. Without a source, every command but `compare` reads the Claude Code and Codex sessions of the current folder.

```bash
npx -y agentwatch@latest compare before.jsonl after.jsonl --json
npx -y agentwatch@latest compare before.jsonl after.jsonl --out compare.html
npx -y agentwatch@latest find 'tool! -> model -> _' --count logs/
npx -y agentwatch@latest show 7f3c2a10 --grammar
```

- `compare` pairs runs by task. In its JSON, `facts` holds the share of runs that `solved` their task, the tool `steps` per run and the share of them that `failed`. In `differences`, `a` and `b` are the shares of runs with a pattern, `change` is the difference, `noise` how far two sets of the same runs would differ, `isReal` says that chance does not explain it, and `isListed` leaves out what a shorter pattern already says. `noise` is null with one run per task. `--out` writes a page for the user to open.
- `find` prints every match of a pattern with its run and time. It exits with 1 when there is none. `--count` ranks the matches. A pattern of only activities searches the outline of a run, and any other pattern searches every step. A pattern is an expression or a name: `collision`, `broken`, `untested`, `loop`, `retry` or `streak`.
- `show` prints one run as an outline, or with `--grammar` as one expression.

Records in no known format need a mapping of their fields. Actors are `model`, `tool`, `agent`, `human` and `code`:

```bash
npx -y agentwatch@latest find 'tool!' events.jsonl --trace '{"run": "session", "actor": {"field": "type", "map": {"llm": "model"}}, "name": "tool", "failed": "error"}'
```

## 2. Write the pattern

| Written | Means |
|---|---|
| `tool.Edit@"src/app.ts"!` | an actor, its name, the file it touched, and that it failed |
| `tool.Bash@"npm test"~!` | a shell command by program and subcommand, that did not fail |
| `test!` `edit@"src/app.ts"` | an activity, which stands for every tool step of its kind: `explore`, `edit`, `document`, `test`, `execute`, `commit`, `plan` |
| `->` `\|\|` `\|` | then, at the same time, or. One operator per process, so write `model -> (tool.a \|\| tool.b)` |
| `{2,5}` `*` `+` `?` `[]` | repeats in sequence, and `[]` parallel copies |
| `agent.worker{ tool! }` | a sub-agent with such a step inside, at any depth |
| `tool.a \|\| tool.b` | both at the same time. Others may be there too |
| `_` `...` `~tool.Bash` | any one step, anything in between, any step but that one |
| `...~test` `start` `end` | anything but a test in between, and the start and end of a turn, as in `edit -> ...~test -> model -> end` |
| `tool.$x` `tool@$f` | a variable: the same name or file throughout |

Names and files that are not identifiers are quoted, as in `tool."web-search"`. A pattern is found anywhere in a run, so it only says what must be there.

## 3. Report back

Say what changed, by how much, and how large the noise is. Report a change only when `isReal` is true. If both the model and the harness changed, say that the runs cannot tell which one caused it. When `unknown` names tools with a large share, say that their label may explain a difference.

A change in how an agent works is not better or worse by itself. Put it next to `solved` in `facts`, and do not claim that one caused the other.

A trace knows failures by exit code only. In `npm test | tail` a failed test is not marked, so never report that tests passed.

Answer the question first. Give the numbers you read and what they count, quote the expressions, and include the command so the user can run it again.
