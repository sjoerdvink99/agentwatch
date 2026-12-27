import { EMPTY, children, parallel, sequence, step, type Actor, type Node, type Step } from "../grammar/ast";
import { print } from "../grammar/print";
import { byText, trace } from "../grammar/trace";
import type { Interval, TracedRun } from "./runs";

export type Timed = { node: Node; time: Interval[]; branches: Timed[] };

const NONE: Timed = { node: EMPTY, time: [], branches: [] };

export function timedStep(actor: Actor, fields: Partial<Omit<Step, "t" | "actor" | "body">>, interval: Interval, body: Timed = NONE): Timed {
  const inner = body.node === EMPTY ? null : body.node;
  return { node: step(actor, { ...fields, body: inner }), time: [interval, ...body.time], branches: [] };
}

export function timedSequence(parts: Timed[]): Timed {
  return { node: sequence(parts.map((part) => part.node)), time: parts.flatMap((part) => part.time), branches: [] };
}

export function timedParallel(parts: Timed[]): Timed {
  const branches = parts
    .flatMap((part) => (part.node.t === "par" ? part.branches : [part]))
    .filter((part) => part.node !== EMPTY && !(part.node.t === "seq" && !part.node.items.length))
    .sort((a, b) => byText(a.node, b.node));
  if (!branches.length) return NONE;
  if (branches.length === 1) return branches[0];
  return { node: parallel(branches.map((branch) => branch.node)), time: branches.flatMap((branch) => branch.time), branches };
}

export function unplaced(run: TracedRun): TracedRun {
  let at = 0;
  const rebuild = (node: Node): Timed => {
    if (node.t !== "step") return (node.t === "par" ? timedParallel : timedSequence)(children(node).map(rebuild));
    const interval = run.time[at++];
    return timedStep(node.actor, { name: node.name, failed: node.failed }, interval, node.body ? rebuild(node.body) : NONE);
  };
  const timed = rebuild(trace(run.process));
  return { ...run, process: print(timed.node), time: timed.time };
}
