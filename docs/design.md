# Design

agentwatch is for people who build, choose or study agents. Models and harnesses change often, and a score does not say whether the two still work together.

## What people want to do

| | Task | Question | Where |
|---|---|---|---|
| T1 | Detect | Did the way of working change, by more than noise? | the facts and *What changed* |
| T2 | Locate | Where in the work did it change? | *When in the run* |
| T3 | Verify | Which runs show it, and on which tasks? | *In which runs* |
| T4 | Ask | Does the change I expected occur? | the pattern field, `find` |
| T5 | Build | How do I use this in my own tool or study? | the library, `--json`, saved figures |

## Design goals

1. **One grammar.** A run, its outline and a pattern share one syntax. Every mark is a pattern that anyone can read, change and run, as text, in words or as a drawing.
2. **Noise first.** Agents differ from run to run. A difference is shown next to the noise, and listed only when chance does not explain it.
3. **One meaning per mark.** Color is the activity and nothing else. Before is always left or a ring, after is always right or a dot, and a cross is a failure. This holds in every view and every comparison.
4. **From the difference to the run.** Every number leads to the runs behind it, and every run opens as its expression.
5. **Say only what the trace shows.** A test ran or failed. That it passed is not in a trace. Tools without a known label are named.
6. **Nothing to set up.** Formats are detected, and the page is one file that works offline.
7. **Structure, never content.** agentwatch keeps who acted, on what, when and whether it failed. It never shows prompts, answers or arguments.
8. **Easy to build on.** The grammar has no dependencies. Named patterns, trace formats and kinds of work are data and not code.

## What it leaves out

agentwatch describes what happened. It does not say which way of working is better, define what an agent may do, block a call, run agents, or store runs.

## What it builds on

| Finding | Source | Here |
|---|---|---|
| Developers must read long histories to see where an agent went wrong | [AGDebugger](https://arxiv.org/abs/2503.02068), CHI 2025 | the outline |
| Long event sequences are read after simplification, by aggregating, summarizing or segmenting | [Monroe et al.](https://www.cs.umd.edu/~ben/Monroe2013Temporal.pdf), TVCG 2013, and [Zinat et al.](https://mail.hdi.cs.umd.edu/papers/EvtSeqnTasks_VIS24.pdf), VIS 2024 | the rules of the [outline](grammar.md#outline) |
| Agents repeat identical actions, fix without testing and stop without a test | [Bouzenia and Pradel](https://arxiv.org/abs/2506.18824), ASE 2025 | `retry`, `loop`, `untested` |

The closest work is [Graphectory](https://arxiv.org/abs/2512.02393), OOPSLA 2026. It labels the steps of a trajectory with phases and writes them as a string such as `L5P5LPV`. [AgentLTL](https://arxiv.org/abs/2607.02599) checks traces with temporal logic over a linear sequence of calls. In agentwatch, traces, their outline and patterns share one syntax, which also covers agents at the same time, nesting, files and failures.
