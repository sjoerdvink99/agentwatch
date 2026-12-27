# Results

Written by `npm run evaluate` from the runs in `examples/`.

## What each change did

*Listed* counts the patterns that changed by more than chance and are not explained by a shorter one. The last column has the 3 largest.

| change | before | after | solved | listed | largest |
| --- | --- | --- | --- | --- | --- |
| model | opus-4.6 | opus-4.7 | 48% → 53% (chance) | 14 | `edit!` 7% → 83%<br>`test -> execute -> explore` 61% → 26%<br>`execute -> end` 8% → 42% |
| model | opus-4.7 | opus-4.8 | 53% → 52% (chance) | 11 | `edit!` 83% → 25%<br>`explore -> edit -> execute` 35% → 61%<br>`edit -> explore` 61% → 40% |
| model | opus-4.8 | opus-5 | 52% → 62% | 15 | `edit -> test` 39% → 67%<br>`test!` 3% → 31%<br>`explore -> end` 49% → 23% |
| model | gpt-5.4 | gpt-5.5 | 55% → 59% (chance) | 13 | `execute -> test` 46% → 72%<br>`edit -> execute` 35% → 61%<br>`test -> explore -> execute` 11% → 27% |
| model | gpt-5.5 | gpt-5.6-sol | 59% → 50% | 18 | `test -> explore` 82% → 19%<br>`explore -> end` 64% → 9%<br>`test -> end` 18% → 67% |
| model | glm-4.7 | glm-5.1 | 38% → 51% | 23 | `execute -> edit` 80% → 25%<br>`edit!` 57% → 9%<br>`execute! -> edit` 48% → 4% |
| model | glm-5.1 | glm-5.2 | 51% → 51% (chance) | 11 | `edit!` 9% → 31%<br>`edit -> explore` 36% → 57%<br>`execute -> edit` 25% → 45% |
| harness | opus-4.7 | claude-code-opus-4.7 | 53% → 60% | 20 | `edit!` 83% → 11%<br>`edit -> test` 26% → 78%<br>`test -> execute -> test` 20% → 59% |
| harness | opus-4.8-xhigh | claude-code-opus-4.8-xhigh | 57% → 63% (chance) | 22 | `document` 0% → 57%<br>`edit -> test` 47% → 93%<br>`explore -> execute -> explore` 70% → 38% |
| harness | gpt-5.5 | codex-gpt-5.5 | 59% → 60% (chance) | 22 | `edit -> test!` 13% → 69%<br>`test! -> execute` 11% → 55%<br>`edit!` 8% → 46% |
| effort | claude-code-opus-4.8-low | claude-code-opus-4.8-high | 54% → 59% (chance) | 12 | `test -> execute` 40% → 68%<br>`test -> explore` 52% → 74%<br>`explore -> end` 12% → 33% |
| nothing | mimo-v2.5-pro | mimo-v2.5-pro-again | 42% → 42% (chance) | 0 |  |
| provider | deepseek-v4-pro | deepseek-v4-pro-again | 41% → 43% (chance) | 8 | `edit!` 23% → 54%<br>`explore -> edit -> execute` 58% → 46%<br>`edit -> explore` 47% → 57% |

## Runs that did not change

Each of 17 configurations was split at random into two sets with two runs per task, 5 times. 0 of 85 splits listed a pattern.

## How many runs it takes

The share of the patterns listed with all runs that is found again, with the same direction, in a random part of them. It is the mean of 3 comparisons with 5 draws each.

| tasks | runs per task | 20 points or more | 10 to 20 points | under 10 points |
| --- | --- | --- | --- | --- |
| 10 | 1 | 0% | 0% | 0% |
| 10 | 5 | 11% | 1% | 0% |
| 20 | 1 | 19% | 1% | 0% |
| 20 | 5 | 74% | 30% | 0% |
| 40 | 1 | 61% | 10% | 0% |
| 40 | 5 | 100% | 65% | 5% |
| 80 | 1 | 93% | 37% | 3% |
| 80 | 5 | 100% | 97% | 45% |

## One pattern across versions

| configuration | solved | `edit!` | `tool.edit! \| tool.replace! \| tool.open! \| tool.goto! \| tool.create!` |
| --- | --- | --- | --- |
| opus-4.6 | 48% | 7% | 0% |
| opus-4.7 | 53% | 83% | 80% |
| opus-4.8 | 52% | 25% | 14% |
| opus-5 | 62% | 40% | 3% |
| claude-code-opus-4.7 | 60% | 11% | 0% |
