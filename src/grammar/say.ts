import type { Actor, Node, Repeat, Step } from "./ast";

const NOUNS: Record<Actor, string> = {
  model: "model step",
  tool: "tool call",
  agent: "sub-agent",
  human: "prompt",
  code: "harness step",
  explore: "exploring",
  edit: "edit",
  document: "edit of the docs",
  test: "test",
  execute: "command",
  commit: "commit",
  plan: "planning",
  _: "step",
};

const VOWEL = /^[aeiou]/i;
const UNCOUNTED = /^(exploring|planning)/;

const counted = (noun: string): string => (UNCOUNTED.test(noun) ? noun : `${VOWEL.test(noun) ? "an" : "a"} ${noun}`);

export function say(node: Node): string {
  switch (node.t) {
    case "step":
      return stepped(node);
    case "seq":
      return ordered(node.items);
    case "par":
      return node.items.map(say).join(" at the same time as ");
    case "alt":
      return node.items.map(say).join(" or ");
    case "repeat":
      return `${say(node.node)}, ${times(node)}`;
    case "gap":
      return node.without ? `no ${described(node.without)}` : "anything";
    case "start":
      return "the start";
    case "end":
      return "the end";
  }
}

function stepped(step: Step): string {
  if (step.negated) return `any step but ${counted(described(step))}`;
  return step.actor === "_" ? `any ${described(step)}` : counted(described(step));
}

function described({ actor, name, resource, failed, passed, body }: Step): string {
  const noun = [failed ? "failed" : "", name ?? "", NOUNS[actor]].filter(Boolean).join(" ");
  return [noun, resource ? `on ${resource}` : "", passed ? "that did not fail" : "", body ? `with ${say(body)} inside` : ""].filter(Boolean).join(" ");
}

function ordered(items: Node[]): string {
  let said = "";
  items.forEach((item, index) => {
    const before = items.at(index - 1);
    if (item.t === "gap" && !item.without && index && index < items.length - 1) return;
    const isLater = index > 1 && before?.t === "gap" && !before.without;
    const joined = !index ? "" : isLater ? ", later " : before?.t === "start" && index === 1 ? " with " : ", then ";
    said += joined + (item.t === "start" ? "starts" : item.t === "end" ? "stops" : say(item));
  });
  return said;
}

function times({ lo, hi, parallel }: Repeat): string {
  const count = lo === hi ? String(lo) : hi === null ? `${lo} or more` : `${lo} to ${hi}`;
  return parallel ? `${count} at once` : `${count} times in a row`;
}
