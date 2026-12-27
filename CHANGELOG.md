# Changelog

## Unreleased

The first release as agentwatch, a grammar of agent processes to see what a new model or harness changes.

- **Compare.** `agentwatch compare before after` pairs the runs of the same tasks and ranks what changed, next to the noise between runs. It opens one offline page with what changed, when in the run it occurs and the runs that show it.
- **Linked by the grammar.** Every mark on the page is a pattern, as text, in words and as a drawing. Click a mark or drag over a run to write one, and click a run to read its expression. Each view saves as an SVG figure.
- **The grammar.** A run is an expression, and so are its outline and a pattern to find in it. `start` and `end` are the edges of a turn, and `...~test` is anything but a test.
- **Activities.** `explore`, `edit`, `document`, `test`, `execute`, `commit` and `plan` are words of the grammar, and each stands for every tool step of its kind, whatever the harness calls its tools.
- **Patterns.** `agentwatch find` takes a pattern, and `--count` ranks what it found. A pattern of activities searches the outline. `collision`, `broken`, `untested`, `loop`, `retry` and `streak` have a name.
- **One run.** `agentwatch show` prints a run as an outline or as one expression.
- **Data.** Claude Code, Codex, Harbor, SWE-agent, SWE-rebench, OpenHands, OpenTelemetry, Inspect AI and more, also compressed with gzip.
- **A library.** The grammar, the readers and the comparison, with types.
- **In Claude Code.** `/agentwatch:compare` lets Claude compare and search runs.
- **Evaluation.** Thirteen comparisons over 10,009 real runs, with a script that repeats them.
