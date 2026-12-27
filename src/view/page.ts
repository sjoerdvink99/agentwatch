import { measure, type Measure } from "../compare/compare";
import type { Comparison } from "../compare/comparison";
import type { Fact } from "../compare/facts";
import { occurrence, type Kind } from "../compare/shape";
import { step } from "../grammar/ast";
import { patternOf, readingOf } from "../grammar/patterns";
import { FACTS, leftOut, unread, valueOf } from "../text/compared";
import { percent, plural } from "../text/line";
import { differences } from "./differences";
import { evidence } from "./evidence";
import { LOGO } from "./logo";
import { notation } from "./notation";
import { progress } from "./progress";
import { opened } from "./run";
import { STYLE } from "./style";
import { element, escaped } from "./svg";

export type State = { pattern: string; limit: number; isWhole: boolean };
type Parts = { reading: string; differences: string; progress: string; evidence: string };

export const FEW = 6;
const FALLBACK = "edit -> test";

export const begun = ({ differences: found }: Comparison): State => ({
  pattern: found.find(({ isListed }) => isListed)?.pattern ?? FALLBACK,
  limit: FEW,
  isWhole: false,
});

export function parts({ a, b, tasks, shape, differences: found }: Comparison, { pattern, limit, isWhole }: State): Parts {
  const names: [string, string] = [a.name, b.name];
  const parsed = patternOf(pattern);
  const listed = found.filter(({ isListed }) => isListed);
  return {
    reading: `${notation(parsed, readingOf(pattern))}<div><strong>${escaped(readingOf(pattern))}</strong>${element("p", {}, escaped(answer(measure(tasks, pattern))))}</div>`,
    differences: listed.length ? differences(listed, names, pattern, isWhole) : element("p", {}, "No pattern changed by more than chance."),
    progress: progress(shape, occurrence(tasks, parsed), names),
    evidence: evidence(tasks, parsed, names, limit),
  };
}

export function runAt({ a, b, tasks }: Comparison, { pattern }: State, place: string): string {
  const [task, side, index] = place.split(" ");
  const { name, ...sides } = tasks[Number(task)];
  const attempts = side === "a" ? sides.a : sides.b;
  const title = `${side === "a" ? a.name : b.name}, run ${Number(index) + 1} of ${attempts.length}`;
  return opened(attempts[Number(index)], patternOf(pattern), name, title);
}

function answer({ a, b, noise }: Measure): string {
  const shares = `In ${percent(a)} of the runs before and ${percent(b)} after.`;
  return `${shares} ${noise === null ? "Noise needs two or more runs per task." : `Repeating the same runs moves this by up to ${plural(Math.round(noise * 100), "point")}.`}`;
}

const fact = ({ name, a, b, isReal }: Fact): string =>
  element(
    "div",
    {},
    element("dt", {}, FACTS[name]),
    element("dd", {}, `${valueOf(name, a)} → ${valueOf(name, b)}`, element("small", {}, isReal ? "more than chance" : "no more than chance")),
  );

const chip = (kind: Kind): string => element("button", { type: "button", "data-pattern": kind }, notation(step(kind), kind), kind);

const legend = (kinds: Kind[]): string =>
  [
    ...kinds.map(chip),
    ...[`${notation(step("_", { failed: true }), "failed")}failed`, `${notation(patternOf("end"), "end")}start or end of a turn`].map((each) =>
      element("span", {}, each),
    ),
  ].join("");

const saved = (id: string): string => element("button", { type: "button", class: "quiet", "data-save": id }, "Save SVG");

const section = (id: keyof Parts, title: string, explained: string, ...rest: string[]): string =>
  element(
    "section",
    {},
    element("header", {}, element("h2", {}, title), saved(id)),
    element("p", {}, explained),
    element("div", { id, class: "view" }),
    ...rest,
  );

export function page(compared: Comparison, data: string, script: string): string {
  const { a, b, tasks, unpaired, facts, shape } = compared;
  const title = `${a.name} → ${b.name}`;
  const counts = [plural(tasks.length, "task"), `${a.runs} and ${b.runs} runs`, ...leftOut(unpaired)].join(" · ");
  const warnings = [...unread(a), ...unread(b)].map((text) => element("p", {}, escaped(text)));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escaped(title)}</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(LOGO)}">
<style>${STYLE}</style>
</head>
<body>
<header class="top"><div><div class="title"><span class="logo">${LOGO}</span>${element("h1", {}, escaped(title))}</div>${element("p", {}, escaped(counts))}${warnings.join("")}</div>${element("dl", {}, ...facts.map(fact))}</header>
<main>
<div class="list">${section("differences", "What changed", "The share of runs in which a pattern occurs. Click one to see where it occurs.", element("button", { type: "button", id: "whole" }, "Show every change"))}</div>
<div class="detail">
<form>
${element("label", { for: "pattern" }, "Pattern")}<input id="pattern" name="pattern" autocomplete="off" spellcheck="false">
<output></output>
</form>
${element("div", { class: "legend" }, legend(shape.map(({ kind }) => kind)))}
${section("progress", "When in the run", "The share of runs in each activity, from their first step to their last.")}
${section("evidence", "In which runs", "One row per run, one block per activity. ✓ solved the task. Click a run to open it, or drag over blocks to search for them.", element("button", { type: "button", id: "more" }, `Show all ${tasks.length} tasks`))}
</div>
</main>
<dialog aria-labelledby="run"></dialog>
<div id="tip" role="tooltip" hidden></div>
<script type="application/json" id="data">${data.replace(/</g, "\\u003c")}</script>
<script>${script.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
}
