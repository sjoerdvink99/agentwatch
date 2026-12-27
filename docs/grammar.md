# Grammar

An expression describes an agent process. A *trace* says what happened in one run, and a *pattern* says what to find in runs. Both use one syntax. Steps compose in sequence, in parallel or as a choice, repeat, and nest a process inside a step.

```text
process  ::= term -> term -> …                                       sequence
           | term || term || …                                       parallel
           | term | term | …                                         choice
term     ::= step | (process) | gap | start | end | term repeat
gap      ::= ... | ...~step                                          anything, anything but a step
step     ::= ~ word .key @key {process} outcome                      all but word optional
outcome  ::= ! | ~!                                                  failed, did not fail
word     ::= actor | activity | _
actor    ::= model | tool | agent | human | code
activity ::= explore | edit | document | test | execute | commit | plan
key      ::= name | string | $name
repeat   ::= * | + | ? | {n} | {n,} | {n,m} | [] | [n] | [n,] | [n,m]
```

The words on either side of `::=` stand for a part, `…` continues the pattern, and the rest is written as shown. A *name* has letters, digits and `_`, and does not start with a digit. A *string* is double-quoted as in JSON and writes any other key, such as `tool."web-search"` or `@"src/app.ts"`. *n* and *m* are counts, and *n* is at most *m*. A `{` followed by a count is a repeat, otherwise a body.

## Steps

A step is one thing an agent did. Its actor says what kind of thing:

| Actor | Is | Example |
|---|---|---|
| `model` | one inference | `model.plan` |
| `tool` | an action the model chose | `tool.search` |
| `agent` | a delegated process with its own context | `agent.worker{ model -> tool }` |
| `human` | input, approval or feedback | `human.approve` |
| `code` | deterministic harness logic | `code.check` |

Only the actor or the activity is required. `.` names the step, `@` the file it touched or the command it ran, a body `{ … }` the process that ran in its own context, and `!` that it failed:

```text
tool.Edit@"src/app.ts"!
tool.Bash@"npm test"
```

## Activities

An actor says who did a step. An activity says what a tool step was for:

| Activity | Is | Example |
|---|---|---|
| `explore` | reading and searching | `tool.Read`, `tool.Bash@"git diff"` |
| `edit` | changing code | `tool.Edit@"src/app.ts"`, `tool.Bash@"sed -i"` |
| `document` | changing prose | `tool.Edit@"README.md"` |
| `test` | tests, linters, type checks and builds | `tool.Bash@"npm test"` |
| `execute` | any other command or tool | `tool.Bash@node` |
| `commit` | committing and pushing | `tool.Bash@"git push"` |
| `plan` | keeping a to-do list | `tool.TodoWrite` |

An activity stands for every tool step of its kind, so `test!` finds `tool.Bash@"npm test"!`. The words that decide are data in [`grammar/activities.json`](../grammar/activities.json).

## Composition

| | Written | Means |
|---|---|---|
| sequence | `model -> tool` | one after the other |
| parallel | `tool.read \|\| tool.grep` | at the same time |
| choice | `agent.billing \| agent.tech` | one of them |

A process joins its terms with one operator, so there is no precedence to learn. `model -> tool || code` is an error, and `model -> (tool || code)` says what it means.

## Repetition

A term repeats in sequence with `{n,m}` or as parallel copies with `[n,m]`. Leave out `m` for no limit. Repeats bind to the term before them and stack, so `tool[2]{3}` is three rounds of two parallel calls.

| Written | Means |
|---|---|
| `(model -> tool){2,5}` | two to five times, one after the other |
| `tool[5]` | five copies at the same time |
| `a*`, `a+`, `a?` | `a{0,}`, `a{1,}`, `a{0,1}` |
| `a{n}`, `a[n]` | `n` times, `n` copies |
| `a[]` | `a[0,]`, any number of copies |

`(model -> tool){6}` is six rounds of one call. `model -> tool[]` is a model step with any number of calls at once.

## Nesting

A body runs a whole process inside one step, in a context of its own. Two sub-agents at work at the same time are written as:

```text
agent.explore{ model -> tool.Grep } || agent.test{ model -> tool.Bash@"npm test"! }
```

## Traces

A trace says exactly what one run did, so it has no choice, nothing left open, and every repeat has one count. You never write one. agentwatch [reads](data.md) your records into one trace per run. Every expression prints in one canonical form, in which parallel branches are sorted.

A trace is a partial order of steps. `->` orders, `||` leaves unordered, and a step comes before its body. `tool.a || tool.b` and `tool.b || tool.a` are the same trace.

## Outline

A long trace is hard to read step by step. The outline rewrites it, in the same grammar, at three levels:

| Level | Written | Is |
|---|---|---|
| prompt | `explore -> edit -> test! -> edit -> test` | what the agent did for one prompt |
| activity | `test@"npm test"!{3}` | neighboring steps with one purpose |
| step | `tool.Bash@"npm test"!` | the trace itself |

1. Every tool step is replaced by its activity. A model step that leads to a step is left out, and its time counts for that step.
2. Neighbors with the same activity become one, unless one failed and the other did not. So `test! -> test` stays visible.
3. Exploring between two parts of the same activity belongs to that activity, and so does planning.
4. An activity failed (`!`) when its steps did. Exploring never fails, because a search that finds nothing is normal.
5. An agent keeps its own outline inside.

Every step has one place in the outline, so nothing is lost by opening it. The outline is a trace too, so you can search it. A pattern of only activities, agents, prompts, `_`, `start` and `end` searches the outline, where `edit -> test` finds a test right after an edit. A pattern with a `model`, `tool` or `code` step, a file or the name of a tool searches every step.

## Patterns

A pattern may leave things open:

| Written | Matches |
|---|---|
| `_` | any one step |
| `...` | anything in between, also nothing |
| `...~test` | anything in between except a test, also inside an agent or at the same time as the step before it |
| `start`, `end` | the start of a turn, after a prompt or at the start of the run, and its end, before the next prompt or at the end of the run |
| `~tool.delete` | any one step that `tool.delete` does not match |
| `tool~!` | a tool that did not fail, where `tool` alone matches both |
| `tool.$x`, `tool@$f` | a variable, where every `$x` in one pattern stands for the same key |

A pattern is *found* in a trace. It says what must be there, and never has to describe the rest:

- **A step** matches any step that is at least as specific. `tool` matches `tool.search@"q.txt"!`, and `tool!` only tools that failed.
- **`{ p }`** holds when `p` is found inside the step, at any depth. `agent{ tool! }` is a sub-agent with a failed call.
- **`p -> q`** holds when `q` comes right after `p`. When several steps ran at the same time, one of them is enough.
- **`p || q`** holds when `p` and `q` are found in different branches that ran at the same time, at any depth. Other branches may be there too.
- **`p | q`** holds when one of them does.

A repeat takes as many rounds as it can, and `...` takes as few steps as it can. For each choice of variables, matches are found from left to right in every sequence of the run and do not overlap. A match consists of the steps that the pattern names, with `...` for what it skipped.

```text
tool! -> model -> _                             what happens after a failure
tool.$x@$f! -> ... -> tool.$x@$f~!              a failure the agent recovered from
tool.Edit@$f! -> model -> tool.Read@$f          a failed edit, followed by reading that file
edit -> ...~test -> model -> end                 a turn that ends with untested code
start -> edit                                   a turn that starts with an edit, in the outline
edit -> ...~test -> commit                      a commit of untested code
(tool! -> model){3,}                            three or more failures in a row
agent{ edit@$f }[2,]                            agents that change one file at the same time
agent{ explore@$f } || agent{ edit@$f }         one agent reads what another changes
```

## Three ways to write it

The page writes every pattern as text, in words and as a drawing:

| Text | Words | Drawing |
|---|---|---|
| `edit` | an edit | a block in the color of the activity |
| `edit!` | a failed edit | a block with a cross |
| `start`, `end` | starts, stops | a bar |
| `edit -> test` | an edit, then a test | blocks from left to right |
| `edit \|\| test` | an edit at the same time as a test | blocks above each other |
| `edit -> ... -> test` | an edit, later a test | dots in between |
| `~test` | any step but a test | an open block with a stroke |
| `agent{ test }` | a sub-agent with a test inside | a frame around the block |
| `test{2,}` | a test, 2 or more times in a row | the block with ×2+ |

## Limits

Expressions nest at most 64 levels deep, counts are at most 100,000, and a trace has at most 100,000 steps. Beyond these, an expression is an error and a run is skipped.
