import words from "../../grammar/activities.json";
import { remember } from "../collections";
import { ACTIVITIES, type Activity, type Actor, type Step } from "./ast";

const COMMANDS = tabled(words.commands);
const TOOLS = tabled(words.tools);
const SHELLS = new Set(words.shells);
const CHECKS = new Set(words.checks);
const WRITES = / (>|-i)$/;
const WORD = /[A-Z]?[a-z]+|[A-Z]+(?![a-z])/g;
const RANKS: Activity[] = ["commit", "test", "edit", "execute", "explore"];

const known = new Map<string, Activity | null>();

function tabled(table: Partial<Record<Activity, string[]>>): Map<string, Activity> {
  return new Map(ACTIVITIES.flatMap((activity) => (table[activity] ?? []).map((word): [string, Activity] => [word, activity])));
}

export const isActivity = (actor: Actor): actor is Activity => ACTIVITIES.some((activity) => activity === actor);

export const isShell = (tool: string | null): boolean => tool !== null && SHELLS.has(tool.toLowerCase());

export const isUnknown = ({ actor, name }: Step): boolean => actor === "tool" && !isShell(name) && activityOfTool(name) === null;

export function activityOf({ actor, name, resource }: Step): Activity | null {
  if (isActivity(actor)) return actor;
  if (actor === "code") return "execute";
  if (actor !== "tool") return null;
  if (isShell(name)) return resource === null ? "execute" : activityOfCommand(resource);
  const activity = activityOfTool(name) ?? "execute";
  return activity === "edit" && isProse(resource) ? "document" : activity;
}

export const programOf = (command: string): string => command.replace(WRITES, "");

function activityOfCommand(command: string): Activity {
  if (WRITES.test(command)) return "edit";
  const [program, ...rest] = command.split(" ");
  const found = COMMANDS.get(command) ?? COMMANDS.get(program) ?? rest.map((word) => COMMANDS.get(word)).find(Boolean);
  if (found) return found;
  return rest.some((word) => word.split(/[:-]/).some((part) => CHECKS.has(part))) ? "test" : "execute";
}

export function foremost(commands: string[]): string | null {
  const rank = (command: string) => RANKS.indexOf(activityOfCommand(command));
  return commands.reduce<string | null>((best, command) => (best === null || rank(command) < rank(best) ? command : best), null);
}

const activityOfTool = (name: string | null): Activity | null =>
  remember(known, name ?? "", () => {
    const found = [name ?? "", ...((name ?? "").match(WORD) ?? [])].map((word) => TOOLS.get(word.toLowerCase()));
    return found.find(Boolean) ?? null;
  });

const isProse = (resource: string | null): boolean => resource !== null && words.prose.some((ending) => resource.toLowerCase().endsWith(ending));
