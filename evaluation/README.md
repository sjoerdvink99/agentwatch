# Evaluation

Does agentwatch find what changed, and does it stay silent when nothing did? [The results](results.md) come from 20 configurations of models and harnesses on the same 110 tasks, 10,009 runs in total.

```bash
npm run evaluate
npm run fetch
```

`evaluate` runs every comparison in about a minute and writes `results.md` and `results.json`. `fetch` rebuilds `examples/` from the dataset, which is a download of about 700 MB. [`plan.json`](plan.json) names the configurations and comparisons.

## Data

The runs come from [SWE-rebench Leaderboard Trajectories](https://huggingface.co/datasets/nebius/SWE-rebench-leaderboard-trajectories) by Nebius, licensed under CC BY 4.0. Most configurations have five runs per task. The comparisons change one thing at a time, which is the model, the harness, the effort, the provider or nothing.

## A case

The prompt of the scaffold describes `edit`, `replace` and `open` as commands for the terminal. Opus 4.7 calls them as tools of their own, and the harness rejects those calls. That happens in 430 of its 550 runs, in none of Opus 4.6, in 57 of Opus 4.8 and in 6 of Opus 5. In Claude Code, the same Opus 4.7 has a failed edit in 11% of its runs instead of 83%. The score hides this, because the share of solved tasks from Opus 4.6 to 4.7 changed no more than chance explains.

## Limits

- People have not yet checked the activity labels. A tool with a wrong label looks like a change in behavior.
- Harnesses report failures in their own way, so a difference in failures between harnesses is partly a difference in reporting.
- Junie is left out, because its trajectories do not say which tool ran or whether it failed.
- All tasks are repairs of Python repositories.
