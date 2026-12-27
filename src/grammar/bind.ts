import { isVariable, steps, type Node, type Step } from "./ast";
import { isLike } from "./like";

type Binding = ReadonlyMap<string, string>;

const FREE: Binding = new Map();
const KEYS = ["name", "resource"] as const;

const isOpen = (pattern: Node): boolean => steps(pattern).some(([step]) => KEYS.some((key) => isVariable(step[key])));

export function bound(pattern: Node, run: Node): Node[] {
  if (!isOpen(pattern)) return [pattern];
  const taken = steps(run).map(([step]) => step);
  return candidates(pattern, taken).map((binding) => (binding.size ? substituted(pattern, binding) : pattern));
}

function candidates(node: Node, taken: Step[]): Binding[] {
  switch (node.t) {
    case "step":
      return node.negated ? [FREE] : joined(values(node, taken), node.body ? candidates(node.body, taken) : [FREE]);
    case "alt":
      return unique(node.items.flatMap((item) => candidates(item, taken)));
    case "repeat":
      return node.lo ? candidates(node.node, taken) : unique([FREE, ...candidates(node.node, taken)]);
    case "gap":
    case "start":
    case "end":
      return [FREE];
    default:
      return node.items.reduce<Binding[]>((found, item) => joined(found, candidates(item, taken)), [FREE]);
  }
}

function values(pattern: Step, taken: Step[]): Binding[] {
  if (!KEYS.some((key) => isVariable(pattern[key]))) return [FREE];
  const open = { ...pattern, name: isVariable(pattern.name) ? null : pattern.name, resource: isVariable(pattern.resource) ? null : pattern.resource };
  return unique(taken.filter((step) => isLike(open, step)).flatMap((step) => valuesOf(pattern, step) ?? []));
}

function valuesOf(pattern: Step, step: Step): Binding | null {
  const found = new Map<string, string>();
  for (const key of KEYS) {
    const [variable, value] = [pattern[key], step[key]];
    if (!isVariable(variable)) continue;
    if (value === null || (found.get(variable) ?? value) !== value) return null;
    found.set(variable, value);
  }
  return found;
}

function joined(one: Binding[], other: Binding[]): Binding[] {
  return unique(one.flatMap((left) => other.filter((right) => agrees(left, right)).map((right) => new Map([...left, ...right]))));
}

const agrees = (left: Binding, right: Binding): boolean => [...right].every(([variable, value]) => (left.get(variable) ?? value) === value);

const unique = (found: Binding[]): Binding[] => [...new Map(found.map((binding) => [JSON.stringify([...binding].sort()), binding])).values()];

function substituted<T extends Node>(node: T, binding: Binding): T;
function substituted(node: Node, binding: Binding): Node {
  const value = (key: string | null) => (key === null ? null : (binding.get(key) ?? key));
  switch (node.t) {
    case "step":
      return { ...node, name: value(node.name), resource: value(node.resource), body: node.body && substituted(node.body, binding) };
    case "repeat":
      return { ...node, node: substituted(node.node, binding) };
    case "gap":
      return { ...node, without: node.without && substituted(node.without, binding) };
    case "start":
    case "end":
      return node;
    default:
      return { ...node, items: node.items.map((item) => substituted(item, binding)) };
  }
}
