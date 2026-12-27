import { activityOf } from "./activity";
import { ACTIVITIES, EMPTY, parallel, placed, sequence, step, stepCount, type Activity, type Actor, type Node, type Step } from "./ast";
import { byText, trace } from "./trace";

export type Call = { step: Step; activity: Activity; steps: number[]; group: Node | null };
export type Phase = { t: "phase"; actor: Activity | "model"; calls: Call[]; steps: number[]; isFailed: boolean; node: Node };
export type Nested = { t: "nested"; step: Step; steps: number[]; group: Node | null; parts: Part[]; shape: Node };
export type Part = Phase | Nested;
export type Turn = { prompt: number | null; steps: number[]; parts: Part[]; shape: Node };

type Entry = Call | Nested | { model: Step; steps: number[] };

export function outline(run: Node): Turn[] {
  const [items, base] = opened(run);
  const turns: { prompt: number | null; items: [Node, number][] }[] = [];
  for (const [item, at] of placed(items, base)) {
    if (isHuman(item)) turns.push({ prompt: at, items: [] });
    else if (turns.length) turns[turns.length - 1].items.push([item, at]);
    else turns.push({ prompt: null, items: [[item, at]] });
  }
  return turns.map(({ prompt, items: own }) => {
    const parts = partsOf(own);
    const steps = own.flatMap(([item, at]) => range(at, stepCount(item)));
    return { prompt, steps: prompt === null ? steps : [prompt, ...steps], parts, shape: shapeOf(parts) };
  });
}

export type Passage = { cells: number[]; node: Node };

export function passages(run: Node, cells: Cell[]): Passage[] {
  const [items, base] = opened(run);
  const cellOf = new Map(cells.flatMap(({ steps }, index) => steps.map((at) => [at, index] as const)));
  const found: { cells: number[]; items: Node[] }[] = [];
  for (const [item, at] of placed(items, base)) {
    const own = [...new Set(range(at, stepCount(item)).flatMap((each) => cellOf.get(each) ?? []))];
    const last = found.at(-1);
    if (last && last.cells.join() === own.join()) last.items.push(item);
    else found.push({ cells: own, items: [item] });
  }
  return found.map(({ cells: own, items: held }) => ({ cells: own, node: sequence(held) }));
}

const opened = (run: Node): [items: Node[], base: number] => (run.t === "step" && run.body ? [itemsOf(run.body), 1] : [itemsOf(run), 0]);
const itemsOf = (node: Node): Node[] => (node.t === "seq" ? node.items : [node]);
const isHuman = (node: Node): boolean => node.t === "step" && node.actor === "human";
const range = (from: number, count: number): number[] => Array.from({ length: count }, (_, index) => from + index);

const shapeOf = (parts: Part[], bodyOf: (part: Nested) => Node | null = () => null): Node =>
  sequence(groupsOf(parts).map((group) => parallel(group.map((part) => written(part, bodyOf)))));

const summarized = (part: Nested): Node | null => (part.parts.length ? shapeOf(part.parts, summarized) : null);

const written = (part: Part, bodyOf: (part: Nested) => Node | null): Node =>
  part.t === "phase" ? step(part.actor, { failed: part.isFailed }) : { ...part.step, resource: null, body: bodyOf(part) };

const groupsOf = (parts: Part[]): Part[][] => grouped(parts, (part) => (part.t === "nested" ? part.group : null));

export type Cell = { actor: Actor; failed: boolean; at: number; size: number; steps: number[] };
export type Summary = { process: Node; cells: Cell[] };

export function summary(run: Node): Summary {
  const nodes: Node[] = [];
  const cells: Cell[] = [];
  let at = 0;
  const add = (node: Step, steps: number[]) => {
    const size = stepCount(node);
    cells.push({ actor: node.actor, failed: node.failed, at, size, steps });
    at += size;
  };
  for (const { prompt, parts } of outline(run)) {
    if (prompt !== null) {
      nodes.push(step("human"));
      add(step("human"), [prompt]);
    }
    for (const group of groupsOf(parts)) {
      const members = group.map((part) => ({ node: written(part, summarized), steps: part.steps })).sort((a, b) => byText(a.node, b.node));
      nodes.push(parallel(members.map(({ node }) => node)));
      for (const { node, steps } of members) if (node.t === "step") add(node, steps);
    }
  }
  return { process: trace(sequence(nodes)), cells };
}

function partsOf(items: [Node, number][]): Part[] {
  const entries = items.flatMap(([item, at]) => entriesOf(item, at, null));
  const parts: Part[] = [];
  let led: number[] = [];
  let calls: Call[] = [];
  const close = () => {
    parts.push(...phasesOf(calls));
    calls = [];
  };
  entries.forEach((entry, index) => {
    if ("model" in entry) {
      const isLeading = index < entries.length - 1 && !entry.model.failed;
      if (isLeading) return void led.push(...entry.steps);
      if (!entry.model.failed && entries.length > 1) return;
      close();
      parts.push({ t: "phase", actor: "model", calls: [], steps: [...led, ...entry.steps], isFailed: entry.model.failed, node: entry.model });
    } else {
      const own = { ...entry, steps: [...led, ...entry.steps] };
      if ("activity" in own) calls.push(own);
      else {
        close();
        parts.push(own);
      }
    }
    led = [];
  });
  close();
  return parts;
}

function entriesOf(node: Node, at: number, group: Node | null): Entry[] {
  if (node.t === "step") {
    if (node.body) {
      const parts = partsOf(placed(itemsOf(node.body), at + 1));
      return [{ t: "nested", step: node, steps: range(at, stepCount(node)), group, parts, shape: shapeOf(parts) }];
    }
    if (node.actor === "agent") return [{ t: "nested", step: node, steps: [at], group, parts: [], shape: EMPTY }];
    const activity = activityOf(node);
    if (activity) return [{ step: node, activity, steps: [at], group }];
    return node.actor === "model" ? [{ model: node, steps: [at] }] : [];
  }
  const found = placed(node.t === "seq" || node.t === "par" ? node.items : [], at).flatMap(([item, start]) =>
    entriesOf(item, start, group ?? (node.t === "par" ? node : null)),
  );
  return node.t === "par" && group === null ? found.sort((a, b) => rank(a) - rank(b)) : found;
}

const rank = (entry: Entry): number => ("activity" in entry ? ACTIVITIES.indexOf(entry.activity) : ACTIVITIES.length);

type Run = { actor: Activity; isFailed: boolean; calls: Call[] };

const isSame = (one: Run | undefined, other: Run | undefined): boolean => one?.actor === other?.actor && one?.isFailed === other?.isFailed;

const runOf = (call: Call): Run => ({ actor: call.activity, isFailed: call.step.failed && call.activity !== "explore", calls: [call] });

function phasesOf(calls: Call[]): Phase[] {
  const settled = merged(planless(merged(calls.map(runOf))));
  const isWithin = settled.map(({ actor }, index) => actor === "explore" && index > 0 && isSame(settled[index - 1], settled[index + 1]));
  return merged(settled.map((run, index) => (isWithin[index] ? { ...settled[index - 1], calls: run.calls } : run))).map(({ actor, isFailed, calls: own }) => ({
    t: "phase",
    actor,
    calls: own,
    steps: own.flatMap(({ steps }) => steps),
    isFailed,
    node: nodeOf(own),
  }));
}

function merged(runs: Run[]): Run[] {
  const found: Run[] = [];
  for (const run of runs) {
    const last = found.at(-1);
    if (last && isSame(last, run)) last.calls.push(...run.calls);
    else found.push({ ...run, calls: [...run.calls] });
  }
  return found;
}

const planless = (runs: Run[]): Run[] =>
  runs.map((run, index) => (run.actor === "plan" ? { ...(runs.at(index + 1) ?? runs[index - 1] ?? run), calls: run.calls } : run));

const nodeOf = (calls: Call[]): Node =>
  sequence(
    grouped(calls, ({ group }) => group).map((group) =>
      parallel(group.map(({ step: { name, resource, failed }, activity }) => step(activity, { name: resource === null ? name : null, resource, failed }))),
    ),
  );

function grouped<T>(items: T[], groupOf: (item: T) => Node | null): T[][] {
  const found: T[][] = [];
  for (const item of items) {
    const last = found.at(-1);
    const group = groupOf(item);
    if (last && group && groupOf(last[0]) === group) last.push(item);
    else found.push([item]);
  }
  return found;
}
