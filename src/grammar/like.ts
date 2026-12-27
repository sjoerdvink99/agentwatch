import { activityOf, isActivity } from "./activity";
import { ANY, type Step } from "./ast";

export const isLike = (pattern: Step, step: Step): boolean =>
  isActor(pattern, step) && isKey(pattern.name, step.name) && isKey(pattern.resource, step.resource) && (step.failed ? !pattern.passed : !pattern.failed);

const isActor = ({ actor }: Step, step: Step): boolean =>
  actor === ANY || actor === step.actor || (isActivity(actor) ? actor === activityOf(step) : actor === "tool" && isActivity(step.actor));

const isKey = (wanted: string | null, given: string | null): boolean => wanted === null || wanted === given;
