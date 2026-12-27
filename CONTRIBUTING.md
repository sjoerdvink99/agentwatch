# Contributing

Bug reports, new trace formats and fixes are welcome. You need Node 22 or later.

```bash
git clone https://github.com/sjoerdvink99/agentwatch && cd agentwatch
npm ci
npm run check
```

`npm run check` runs what CI runs. `npm link` makes the working copy your `agentwatch` command, and `claude --plugin-dir plugin` starts Claude Code with the working copy of the plugin. Run `npm run build` after a change to see it in either.

| | |
|---|---|
| `src/grammar/` | parse and print expressions, and find patterns |
| `src/standards/` | read trace formats into the grammar |
| `src/compare/` | pair runs, find what changed and tell it from noise |
| `src/view/` | draw the comparison as SVG and as a page |
| `src/page/` | the script of that page |
| `src/text/` | what the terminal shows |
| `src/cli/` | the command |
| `src/index.ts` | the library |
| `grammar/` | test cases, the conventions of trace formats, and the named patterns, as data |
| `examples/` | real runs to try it on, also used by the tests |
| `evaluation/` | the comparisons behind the paper, and the script that builds `examples/` |

- A change to the grammar or a reader comes with a case in `grammar/*.json`.
- A new named pattern is an entry in `grammar/patterns.json` and should occur in real sessions.
- A new trace format is usually a rule in `grammar/conventions.json` and a case in `grammar/standards.json`, without code.
- Read the [design goals](docs/design.md) before you propose a feature.
- No comments in code. Name things so they read well.
- Note what users will see in `CHANGELOG.md`.

To release, date the *Unreleased* section of the changelog and run `npm version <x.y.z> && git push --follow-tags`. The tag publishes to npm.

Your work is released under the [MIT License](LICENSE). Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).
