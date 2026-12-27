# agentwatch

See what changes in how an agent works when its model or harness changes. `agentwatch compare before after` works without set-up. The grammar is the center: one syntax for a run (trace), its outline, and what to find in runs (pattern). Every mark in a view is a pattern. `docs/design.md` holds the tasks and design goals. A feature that serves none of them does not belong here, and neither do rules that judge or block a run.

## Layout

- `src/grammar/`: `ast`, `parse`, `print`, `trace` (ground an expression), `fold` (repeats), `find` (a pattern in a trace), with `like` (one step against another), `bind` (the values of variables) `patterns` (the named patterns), `say` (a pattern in words) and `level` (whether a pattern searches the outline or every step). `activity` tells what a tool step was for. `outline` rewrites a trace into prompts, activities and steps, and its `summary` writes that as one trace to search in.
- `src/standards/`: one reader per family of trace formats, `read.ts` to detect them, `cases.ts` for the task and outcome of a run, `commands.ts` to name shell steps by program and subcommand, `scripts.ts` for the calls inside Codex scripts, `channels.ts` and `mapping.ts` for `--trace`.
- `src/compare/`: pure. `pairing` joins runs by task, `candidates` lists the sequences to test, `statistics` holds the test, interval and noise, `compare` measures and ranks patterns, `facts` compares outcome, length and failures, `shape` tells what the runs do from start to end, and `comparison` joins them and packs them for the page.
- `src/view/`: pure functions from a comparison to SVG and HTML. `notation` draws a pattern. `differences`, `progress` and `evidence` are the views, `run` one run in a dialog, `theme` the colors, `style` the CSS, `page` the document and its state. Color means activity and nothing else.
- `src/page/main.ts`: the script of the page, bundled to `dist/page.js`. It holds state and events only.
- `src/text/`: what the terminal shows, pure and without Node.
- `src/cli/`: Node only. `main` loads one module per command, and `cases` finds the runs of a benchmark in files and folders.
- `src/index.ts`: the library.
- `grammar/`: `fixtures.json` (grammar cases), `standards.json` and `mappings.json` (reader cases), `inspect.eval` (an archive for the tests), `conventions.json` (telemetry to actors, and how harnesses write modes, failures and tasks), `activities.json` (the words that tell the activity of a tool or command), `patterns.json` (the named patterns).
- `examples/`: real runs from SWE-rebench, structure only, for the docs, the tests and the evaluation.
- `evaluation/`: `plan.json` names the configurations and comparisons, `fetch` builds `examples/` from the dataset, `evaluate` writes `results.md` and `results.json` with the `jobs` in a `pool` of workers.
- `plugin/`: the Claude Code plugin with the `compare` skill, installed through `.claude-plugin/marketplace.json`.

## Commands

- `npm run check`: types, lint, formatting, tests with coverage thresholds, and build.
- `npm run build`: the command, the page script, and the library with its types. `npm run format`: Prettier for everything but Markdown.
- `npm run evaluate`: every comparison of the evaluation, in about a minute. Run it after a change to the grammar, a reader or the statistics. `npm run fetch` rebuilds `examples/`.
- `npm link`: the working copy as the `agentwatch` command. `claude plugin validate plugin` checks the plugin.
- `npm version <x.y.z> && git push --follow-tags`: release to npm. `package.json` holds the only version.

## Rules

- No comments in code. Name things so they read well.
- No runtime dependencies. No unused code, files or exports.
- A change to the grammar or a reader gets a case in `grammar/*.json`.
- Invalid input fails with a message that says where. Readers skip what they cannot read.
- Views show the structure of a run, never its text or the arguments of a command.
- A tool with a wrong label looks like a change in behavior. Before trusting a difference between harnesses, check how each names its tools, reports failures and ends a run, and report unknown tools.
- Two halves of the same runs must show no difference. `test/compare.test.ts` checks this.
- Say only what a trace shows. A test ran or failed, never passed.
- The pictures in `docs/assets` are drawn from real sessions by `test/docs.test.ts`. After a change to the view, `npx vitest run -u` redraws them. Staged examples say so.
- Keep the docs in step with the code, and short.
- Never credit Claude in commits or pull requests.
