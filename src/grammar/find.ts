import { remember } from "../collections";
import { GAP, children, parallel, sequence, type Edge, type List, type Node, type Repeat, type Step } from "./ast";
import { bound } from "./bind";
import { fold } from "./fold";
import { isLike } from "./like";
import { parse } from "./parse";
import { print } from "./print";
import { trace } from "./trace";

export type Hit = { text: string; steps: number[] };

type Placed = { t: "step"; step: Step; at: number; body: Sequence | null };
type Block = { t: "par"; branches: Sequence[] };
type Sequence = (Placed | Block)[];

type Chain = { before: Chain; item: Proof } | null;
type Proof = { t: "step"; step: Step; at: number; body: Proof | null } | { t: "seq"; last: Chain } | { t: "par"; items: Proof[] } | { t: "gap" } | Edge;
type Ends = ReadonlyMap<number, Proof>;

const NONE: Ends = new Map();

type Prepared = { ground: Node; whole: Sequence; lists: Sequence[] };

const PREPARED = new WeakMap<Node, Prepared>();

function prepared(run: string | Node): Prepared {
  const ground = trace(run);
  const whole = placed(ground);
  return { ground, whole, lists: [...sequences(whole)] };
}

export function find(run: string | Node, pattern: string | Node): Hit[] {
  const { ground, whole, lists } = typeof run === "string" ? prepared(run) : remember(PREPARED, run, () => prepared(run));
  const hits = new Map<string, Hit>();
  for (const each of bound(typeof pattern === "string" ? parse(pattern) : pattern, ground)) {
    const matcher = new Matcher(whole);
    for (const items of lists) {
      let start = 0;
      while (start < items.length) {
        const found = matcher.first(each, items, start);
        if (found) add(hits, found.proof);
        start = found?.end ?? start + 1;
      }
    }
  }
  return [...hits.values()].sort((a, b) => a.steps[0] - b.steps[0]);
}

function add(hits: Map<string, Hit>, proof: Proof): void {
  const steps = positions(proof).sort((a, b) => a - b);
  if (steps.length) remember(hits, steps.join(), () => ({ text: print(fold(written(proof))), steps }));
}

function placed(run: Node): Sequence {
  let next = 0;
  const all = (node: Node): Sequence => (node.t === "seq" ? node.items : [node]).map(one);
  const one = (node: Node): Placed | Block => {
    if (node.t !== "step") return { t: "par", branches: children(node).map(all) };
    const at = next;
    next += 1;
    return { t: "step", step: node, at, body: node.body && all(node.body) };
  };
  return all(run);
}

function* sequences(items: Sequence): Generator<Sequence> {
  yield items;
  for (const item of items) {
    const inner = item.t === "par" ? item.branches : item.body ? [item.body] : [];
    for (const each of inner) yield* sequences(each);
  }
}

function linked(last: Chain): Proof[] {
  const items: Proof[] = [];
  for (let link = last; link; link = link.before) items.push(link.item);
  return items.reverse();
}

function written(proof: Proof): Node {
  switch (proof.t) {
    case "step":
      return { ...proof.step, body: proof.body && written(proof.body) };
    case "seq":
      return sequence(linked(proof.last).map(written));
    case "par":
      return parallel(proof.items.map(written));
    case "gap":
      return GAP;
    case "start":
    case "end":
      return proof;
  }
}

function positions(proof: Proof): number[] {
  switch (proof.t) {
    case "step":
      return [proof.at, ...(proof.body ? positions(proof.body) : [])];
    case "seq":
      return linked(proof.last).flatMap(positions);
    case "par":
      return proof.items.flatMap(positions);
    case "gap":
    case "start":
    case "end":
      return [];
  }
}

class Matcher {
  private readonly known = new Map<Node, Map<Sequence, Ends[]>>();
  private readonly inside = new Map<Node, Map<Sequence, Proof | null>>();
  private readonly stops = new Map<Node, Map<Sequence, number[]>>();

  constructor(private readonly whole: Sequence) {}

  first(pattern: Node, items: Sequence, start: number): { end: number; proof: Proof } | null {
    for (const [end, proof] of this.ends(pattern, items, start)) if (end > start) return { end, proof };
    return null;
  }

  private ends(pattern: Node, items: Sequence, start: number): Ends {
    const found = remember(
      remember(this.known, pattern, () => new Map<Sequence, Ends[]>()),
      items,
      () => [],
    );
    return (found[start] ??= this.matched(pattern, items, start));
  }

  private matched(pattern: Node, items: Sequence, start: number): Ends {
    switch (pattern.t) {
      case "step": {
        const proof = start < items.length ? this.step(pattern, items[start]) : null;
        return proof ? new Map([[start + 1, proof]]) : NONE;
      }
      case "gap": {
        const stop = pattern.without ? this.stop(pattern.without, items, start) : items.length;
        return new Map(Array.from({ length: stop - start + 1 }, (_, length) => [start + length, GAP]));
      }
      case "start":
      case "end":
        return new Map(items === this.whole && isAt(pattern, items, start) ? [[start, pattern]] : []);
      case "seq":
        if (!this.ends(pattern.items[0], items, start).size) return NONE;
        return ended(pattern.items.reduce<Map<number, Chain>>((reached, item) => this.next(item, items, reached), new Map([[start, null]])));
      case "alt":
        return preferred(pattern.items.map((item) => this.ends(item, items, start)));
      case "par":
        return this.block(items, start, (branches) => this.seated(required(pattern, branches.length), Infinity, branches));
      case "repeat":
        return pattern.parallel ? this.copies(pattern, items, start) : this.rounds(pattern, items, start);
    }
  }

  private stop(without: Step, items: Sequence, start: number): number {
    const found = remember(
      remember(this.stops, without, () => new Map<Sequence, number[]>()),
      items,
      () => {
        const stops = Array<number>(items.length + 1).fill(items.length);
        for (let at = items.length - 1; at >= 0; at -= 1) stops[at] = this.contains(without, items[at]) ? at : stops[at + 1];
        return stops;
      },
    );
    return found[start];
  }

  private contains(pattern: Step, item: Placed | Block): boolean {
    return [...sequences([item])].some((items) => items.some((each) => this.step(pattern, each) !== null));
  }

  private isBeside(pattern: Step, item: Placed | Block | undefined, proof: Proof): boolean {
    if (item?.t !== "par") return false;
    const taken = new Set(positions(proof));
    return [...sequences([item])].flat().some((each) => each.t === "step" && !taken.has(each.at) && this.same(pattern, each) !== null);
  }

  private next(pattern: Node, items: Sequence, reached: Map<number, Chain>): Map<number, Chain> {
    const found = new Map<number, Chain>();
    for (const [position, before] of reached) {
      if (pattern.t === "gap" && pattern.without && before && this.isBeside(pattern.without, items[position - 1], before.item)) continue;
      for (const [end, item] of this.ends(pattern, items, position)) if (!found.has(end)) found.set(end, { before, item });
    }
    return found;
  }

  private rounds({ node, lo, hi }: Repeat, items: Sequence, start: number): Ends {
    if (lo && !this.ends(node, items, start).size) return NONE;
    let latest = new Map<number, Chain>([[start, null]]);
    const reached = new Map(lo ? [] : latest);
    for (let round = 1; latest.size && round <= (hi ?? Infinity); round += 1) {
      latest = this.next(node, items, latest);
      if (round < lo) continue;
      for (const [end, chain] of latest) {
        if (reached.has(end)) latest.delete(end);
        else reached.set(end, chain);
      }
    }
    return ended(new Map([...reached].reverse()));
  }

  private copies({ node, lo, hi }: Repeat, items: Sequence, start: number): Ends {
    const most = hi ?? Infinity;
    const several = this.block(items, start, (branches) => {
      const copies = Array<Node>(Math.min(most, branches.length)).fill(node);
      return lo > branches.length ? null : this.seated(copies, lo, branches);
    });
    const single: Ends = lo <= 1 && most > 0 ? this.ends(node, items, start) : new Map();
    return preferred([several, single, new Map(lo ? [] : [[start, { t: "seq", last: null }]])]);
  }

  private block(items: Sequence, start: number, prove: (branches: Sequence[]) => Proof | null): Ends {
    const item = items[start];
    const proof = item?.t === "par" ? prove(item.branches) : null;
    return new Map(proof ? [[start + 1, proof]] : []);
  }

  private seated(terms: Node[], least: number, branches: Sequence[]): Proof | null {
    const seats = new Map<number, number>();
    const seat = (term: number, tried: Set<number>): boolean =>
      branches.some((branch, index) => {
        if (tried.has(index) || !this.within(terms[term], branch)) return false;
        tried.add(index);
        const sitting = seats.get(index);
        if (sitting !== undefined && !seat(sitting, tried)) return false;
        seats.set(index, term);
        return true;
      });
    for (const term of terms.keys()) if (!seat(term, new Set()) && term < least) return null;
    const items = [...seats].sort(([a], [b]) => a - b).flatMap(([index, term]) => this.within(terms[term], branches[index]) ?? []);
    return items.length ? { t: "par", items } : null;
  }

  private within(pattern: Node, branch: Sequence): Proof | null {
    return remember(
      remember(this.inside, pattern, () => new Map<Sequence, Proof | null>()),
      branch,
      () => {
        for (const items of sequences(branch)) {
          for (const start of items.keys()) {
            const found = this.first(pattern, items, start);
            if (found) return found.proof;
          }
        }
        return null;
      },
    );
  }

  private step(pattern: Step, item: Placed | Block): Proof | null {
    if (item.t === "step") return this.same(pattern, item);
    const own = item.branches.flat().flatMap((each) => (each.t === "step" ? [this.same(pattern, each)] : []));
    return pattern.negated && own.includes(null) ? null : (own.find(Boolean) ?? null);
  }

  private same(pattern: Step, { step, at, body }: Placed): Proof | null {
    const inner = pattern.body && body && this.within(pattern.body, body);
    const isSame = isLike(pattern, step) && (pattern.body === null || inner !== null);
    return isSame === pattern.negated ? null : { t: "step", step, at, body: pattern.negated ? null : inner };
  }
}

const isPrompt = (item: Placed | Block | undefined): boolean => item?.t === "step" && item.step.actor === "human";

function isAt(edge: Edge, items: Sequence, at: number): boolean {
  if (edge.t === "end") return at === items.length || isPrompt(items[at]);
  return at === 0 ? !isPrompt(items[0]) : isPrompt(items[at - 1]);
}

const ended = (reached: Map<number, Chain>): Ends => new Map([...reached].map(([end, last]) => [end, { t: "seq", last }]));

function preferred(options: Ends[]): Ends {
  const found = new Map<number, Proof>();
  for (const [end, proof] of options.flatMap((option) => [...option])) if (!found.has(end)) found.set(end, proof);
  return found;
}

const required = ({ items }: List, most: number): Node[] =>
  items.flatMap((item) => {
    if (item.t === "gap") return [];
    return item.t === "repeat" && item.parallel ? Array<Node>(Math.min(item.lo, most + 1)).fill(item.node) : [item];
  });
