import { isActivity } from "./activity";
import { children, type Actor, type Node, type Step } from "./ast";

export type Level = "outline" | "trace";

const OUTLINED = new Set<Actor>(["agent", "human", "_"]);

const isOutlined = ({ actor, name, resource }: Step): boolean =>
  resource === null && (name === null || actor === "agent") && (isActivity(actor) || OUTLINED.has(actor));

export function levelOf(pattern: Node): Level {
  const inside = pattern.t === "gap" && pattern.without ? [pattern.without] : children(pattern);
  return (pattern.t === "step" && !isOutlined(pattern)) || inside.some((each) => levelOf(each) === "trace") ? "trace" : "outline";
}
