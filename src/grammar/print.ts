import type { Node, Repeat, Step } from "./ast";

const IDENTIFIER = /^\$?[A-Za-z_][A-Za-z0-9_]*$/;

const key = (value: string) => (IDENTIFIER.test(value) ? value : JSON.stringify(value));

const head = (node: Step) => `${node.negated ? "~" : ""}${node.actor}${node.name ? `.${key(node.name)}` : ""}${node.resource ? `@${key(node.resource)}` : ""}`;

const outcome = ({ failed, passed }: Step) => (failed ? "!" : passed ? "~!" : "");

const label = (node: Step) => head(node) + outcome(node);

function bound({ lo, hi, parallel }: Repeat): string {
  if (parallel) {
    if (lo === 0 && hi === null) return "[]";
    return lo === hi ? `[${lo}]` : `[${lo},${hi ?? ""}]`;
  }
  if (lo === 0 && hi === null) return "*";
  if (lo === 1 && hi === null) return "+";
  if (lo === 0 && hi === 1) return "?";
  return lo === hi ? `{${lo}}` : `{${lo},${hi ?? ""}}`;
}

export const THEN = " -> ";
const OPERATORS = { seq: THEN, par: " || ", alt: " | " } as const;

export function print(node: Node): string {
  switch (node.t) {
    case "step":
      return node.body ? `${head(node)}{ ${print(node.body)} }${outcome(node)}` : label(node);
    case "repeat":
      return (node.node.t === "gap" ? "(...)" : wrapped(node.node)) + bound(node);
    case "gap":
      return node.without ? `...~${print(node.without)}` : "...";
    case "start":
    case "end":
      return node.t;
    default:
      return node.items.map(wrapped).join(OPERATORS[node.t]);
  }
}

const wrapped = (node: Node) => (node.t === "seq" || node.t === "par" || node.t === "alt" ? `(${print(node)})` : print(node));
