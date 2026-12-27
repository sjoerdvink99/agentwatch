import type { Call, Part, Phase, Turn } from "../grammar/outline";
import { isShell, programOf } from "../grammar/activity";
import type { Node, Step } from "../grammar/ast";
import { fold } from "../grammar/fold";
import { clipped, dotted, plural, span, width, type Line } from "./line";

type Tally = { name: string; count: number; failed: number; isFailing: boolean; isFile: boolean };

const SEPARATOR = span(", ", "muted");
const THEN = span(" → ", "muted");
const TOGETHER = span(" + ", "muted");

const isFile = ({ name, resource }: Step): boolean => resource !== null && !isShell(name);

export function called({ actor, name, resource }: Step): string {
  if (resource) return isShell(name) ? programOf(resource) : resource.replace(/^.*\/(?=[^/])/, "");
  return name?.split("__").at(-1) ?? actor;
}

export function shapeLine(shape: Node): Line {
  const written = (node: Node): Line => {
    switch (node.t) {
      case "step": {
        const name = node.actor === "model" ? "answer" : node.name && node.actor === "agent" ? node.name : node.actor;
        return [span(name, node.failed ? "fail" : node.actor), ...(node.failed ? [span(" ✗", "fail")] : [])];
      }
      case "repeat": {
        const isGroup = node.node.t !== "step";
        return [...(isGroup ? [span("(", "muted")] : []), ...written(node.node), span(`${isGroup ? ")" : ""} ×${node.lo}`, "muted")];
      }
      case "seq":
      case "par":
        return node.items.flatMap((item, index) => [...(index ? [node.t === "seq" ? THEN : TOGETHER] : []), ...written(item)]);
      default:
        return [];
    }
  };
  return written(fold(shape));
}

export function ending(line: Line, columns: number): Line {
  if (width(line) <= columns) return line;
  let depth = 0;
  const starts = line.flatMap(({ text }, index) => {
    depth += Number(text === "(") - Number(text.startsWith(")"));
    return text === THEN.text && !depth ? [index + 1] : [];
  });
  const start = starts.find((from) => width(line.slice(from)) <= columns - 2) ?? starts.at(-1) ?? 0;
  return clipped([...(start ? [span("… ", "muted")] : []), ...line.slice(start)], columns);
}

export function callsLine({ actor, calls }: Phase, columns: number): Line {
  const own = calls.filter(({ activity }) => activity === actor);
  const besides = calls.length - own.length;
  const note = besides ? [span(` · explored ×${besides}`, "muted")] : [];
  return [...namesLine(tallied(own), columns - width(note)), ...note];
}

function namesLine(all: Tally[], columns: number): Line {
  const line: Line = [];
  for (const [index, tally] of all.entries()) {
    const own = [...(index ? [SEPARATOR] : []), ...named(tally)];
    const left = all.length - index;
    const more = left > 1 ? ` +${left - 1}`.length : 0;
    if (index && width(line) + width(own) + more > columns) return [...line, span(` +${left}`, "muted")];
    line.push(...own);
  }
  return clipped(line, columns);
}

function tallied(calls: Call[]): Tally[] {
  const found = new Map<string, Tally>();
  for (const { step } of calls) {
    const name = called(step);
    const known = found.get(name) ?? { name, count: 0, failed: 0, isFailing: false, isFile: isFile(step) };
    found.set(name, { ...known, count: known.count + 1, failed: known.failed + Number(step.failed), isFailing: step.failed });
  }
  return [...found.values()].sort(
    (a, b) =>
      Number(b.isFailing) - Number(a.isFailing) || Number(b.isFile) - Number(a.isFile) || Number(b.failed > 0) - Number(a.failed > 0) || b.count - a.count,
  );
}

function named({ name, count, failed, isFailing }: Tally): Line {
  if (isFailing) return [span(name, "fail"), span(failed > 1 ? ` failed ×${failed}` : " failed", "fail")];
  if (failed) return [span(name), span(` failed ×${failed}, then worked`, "good")];
  return [span(name), ...(count > 1 ? [span(` ×${count}`, "muted")] : [])];
}

const callsIn = (parts: Part[]): Call[] => parts.flatMap((part) => (part.t === "phase" ? part.calls : callsIn(part.parts)));

export function facts(turns: Turn[]): Line {
  const calls = turns.flatMap(({ parts }) => callsIn(parts));
  const changes = calls.filter(({ activity, step }) => (activity === "edit" || activity === "document") && !step.failed);
  const files = new Set(changes.flatMap(({ step }) => (isFile(step) && step.resource ? [step.resource] : [])));
  const lastEdit = calls.findLastIndex(({ activity, step }) => activity === "edit" && !step.failed);
  const lastTest = calls.findLastIndex(({ activity }) => activity === "test");
  const found: Line = [];
  if (files.size) found.push(span(`${plural(files.size, "file")} edited`));
  else if (changes.length) found.push(span("edited files"));
  if (calls[lastTest]?.step.failed) found.push(span("tests failed", "fail"));
  else if (lastEdit > lastTest) found.push(span("untested", "attention"));
  else if (lastEdit >= 0) found.push(span("tested", "good"));
  if (calls.some(({ activity, step }) => activity === "commit" && !step.failed)) found.push(span("committed", "commit"));
  return dotted(found.map((each) => [each]));
}
