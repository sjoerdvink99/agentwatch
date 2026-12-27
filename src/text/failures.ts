import { children, type Node, type Step } from "../grammar/ast";

type Failure = { step: Step; isRecovered: boolean };

const callOf = ({ actor, name, resource }: Step): string => `${actor}.${name}@${resource}`;

export function failures(run: Node): Failure[] {
  const found: Failure[] = [];
  const succeeded = (node: Node, later: ReadonlySet<string>): string[] => {
    if (node.t === "step") {
      const isRecovered = later.has(callOf(node));
      if (node.failed && node.actor === "tool") found.push({ step: node, isRecovered });
      return [...(node.failed ? [] : [callOf(node)]), ...(node.body ? succeeded(node.body, later) : [])];
    }
    const ahead = new Set(later);
    return children(node).reduceRight<string[]>((all, child) => {
      const own = succeeded(child, node.t === "par" ? later : ahead);
      for (const call of own) ahead.add(call);
      return all.concat(own);
    }, []);
  };
  succeeded(run, new Set());
  return found.reverse();
}
