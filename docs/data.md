# Data

Every command reads files, folders and URLs, also when they are compressed with gzip, and detects the format by itself. Without a source, `find` and `show` read the Claude Code and Codex sessions of the current folder.

| Source | What it reads |
|---|---|
| OpenTelemetry GenAI, MCP | `gen_ai.operation.name`, `mcp.method.name` on spans, OTLP/JSON, Jaeger or Grafana Tempo exports |
| OpenInference (Phoenix, Arize), OpenLLMetry (Traceloop), Vercel AI SDK, Langfuse via OTel | `openinference.span.kind`, `traceloop.span.kind`, `ai.operationId`, `langfuse.observation.type` |
| MLflow | traces and spans, MLflow 2 and 3 (`mlflow.spanType`) |
| Langfuse | API and UI exports, as a trace with `observations` or as the observations |
| LangSmith | runs with `run_type` and `child_runs` |
| OpenAI Agents SDK | spans with `span_data` |
| Inspect AI | `.eval` archives, JSON logs and samples, with the timed model, tool and agent events of each sample |
| Chat transcripts | OpenAI Chat and Responses, Anthropic, Gemini, Amazon Bedrock Converse, LangChain, Pydantic AI, Google ADK sessions, ShareGPT datasets, Inspect AI samples without events |
| Claude Code | session files in `~/.claude/projects`, with their sub-agents |
| Codex CLI | rollout files in `~/.codex/sessions` |
| ATIF (Harbor) | trajectories with `steps`, and their sub-agent trajectories |
| SWE-agent, mini-SWE-agent | `.traj` trajectories |
| OpenHands | event streams, and evaluation output with a `history` |
| SWE-rebench | leaderboard trajectories |
| agentwatch runs | expressions, or `{ id, process, time }` |

Frameworks that emit OpenTelemetry GenAI or OpenInference (Google ADK, Strands, CrewAI, AutoGen, Semantic Kernel, Pydantic AI with Logfire, smolagents and others) read as OpenTelemetry.

- Spans that overlap in time become `||`, and children become a body `{…}`. Tool calls made in one model turn are parallel.
- A step fails (`!`) on an `ERROR` status, `error.type`, an `exception` event, a tool result marked as an error, or a non-zero exit code. When a chat transcript does not mark errors, the text of the result decides, by the exit code it reports or by how it opens, such as `Error:`.
- Sub-agents (a Claude Code `Task`, an OpenHands `delegate`, an ATIF sub-agent trajectory, an Inspect agent span) become `agent.name{…}`.
- A tool call with `file_path`, `notebook_path`, `path` or `filename` in its arguments touches that file, as in `tool.Edit@"src/app.ts"`. In a Claude Code session the path is made relative to the session's directory.
- A shell call keeps the program and its subcommand, as in `tool.Bash@"npm test"`, and never its arguments. Of a line with several commands it keeps the one that matters most, in the order commit, test, edit, execute and explore. A command that writes a file says so, as in `"sed -i"`, `"cat >"` or `"python3 >"`. Writes to `/tmp` do not count.
- An editor with modes is named by its mode, so `file_editor` with the command `view` is `tool.view`. Calls that only end or think, such as `finish`, `submit` and `think`, are left out. The code that Codex runs with `exec` is read as the tools it calls.
- Timestamps give each step its interval. Without them, steps keep their order.
- Broken lines, unknown fields, values of the wrong type and records that are not agent steps are skipped.
- Names and files are kept as they are, and quoted when they are not identifiers, as in `tool."web-search/v2"`.

## Tasks

`compare` pairs runs by their task and counts how many solved it:

| Source | Task | Solved |
|---|---|---|
| a file with one run per record | `task_id`, `instance_id`, `task_name` or `task` | `solved`, `resolved` or `reward`, as true or at least 1 |
| a Harbor job folder | `task_name` in the `result.json` of each trial | its `reward` |
| any other folder | the path of the file in the folder | not known |

Your own runs need one line each. Several lines with one task are several tries:

```json
{ "task": "fix-login", "solved": true, "messages": [] }
```

## Your own records

For records in no format above, one per step, `--trace` maps their fields to the grammar. It takes JSON or a file that holds it:

```bash
agentwatch find 'tool!' events.jsonl --trace '{"run": "session", "actor": "type", "name": "tool", "failed": "error"}'
```

| Channel | | Without it |
|---|---|---|
| `actor` | the step's actor | required |
| `name` | the step's name, as in `tool.search` | the name `actor` gives, if any |
| `resource` | the file, command or other resource the step touched, as in `tool.edit@"src/app.ts"` | no resource |
| `run` | the run the step belongs to | all records are one run |
| `step`, `parent` | the ids of the step and its parent, where the children of a step become its body `{…}` | steps do not nest |
| `start`, `end` | when the step started and ended | record order, and `end` is `start` |
| `failed` | whether it failed (`!`) | no step fails |

A channel is a field name. A dot reaches into nested objects, `"attributes.gen_ai.tool.name"`, unless the record has a key with that dot in it. Some channels take an object:

| Channel | Object | |
|---|---|---|
| `actor` | `{ "field": "kind", "map": { "llm_call": "model", "tool_call": "tool", "log": null } }` | values to actors, such as `model` or `tool.search`, where `null` drops the step and keeps its children |
| `name` | `{ "field": "tool", "map": { "open": "look", "goto": "look" } }` | values to names, where `null` leaves the step unnamed and other values keep their name |
| `failed` | `{ "field": "status", "equal": "error" }` | fails when the field equals the value, where a plain field fails when it is not `false`, `0` or empty |
| `start`, `end` | `{ "field": "start_ms", "unit": "ms" }` | numbers in `s`, `ms`, `us` or `ns` since any origin, where a plain field reads ISO 8601 text, or a number whose size tells its unit |

An actor value is an actor, an actor with a name such as `tool.search`, or a term of the standards in [`conventions.json`](../grammar/conventions.json) in any case, such as `LLM` for `model` or `retriever` for `tool.retrieve`. Steps with another value are dropped, and their children kept.

Within a run, steps are ordered by `start`, and steps that overlap in time run in parallel. A run that is one agent step becomes the body of that step.

## Adding a format

Every mapping from a telemetry convention, role or event to an actor is data, in [`grammar/conventions.json`](../grammar/conventions.json):

```json
{ "standard": "OpenInference", "key": "openinference.span.kind", "values": { "LLM": "model", "TOOL": "tool", "AGENT": "agent" } }
```

To support a new dialect, add a rule and a real-shaped case to [`grammar/standards.json`](../grammar/standards.json).
