import { mapping, text } from "./records";

type Scripted = { name: string; input: { cmd?: string } };

const CALLED = /\btools\.(\w+)\(/g;
const COMMAND = /\bcmd["']?\s*:\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/g;
const ESCAPED = /\\([\s\S])/g;
const RUNS = "exec_command";

export function scripted(input: unknown): Scripted | null {
  const script = text(input) ?? text(mapping(input).input) ?? "";
  const names = [...script.matchAll(CALLED)].map(([, name]) => name);
  if (!names.length) return null;
  if (!names.includes(RUNS)) return { name: names[0], input: {} };
  const commands = [...script.matchAll(COMMAND)].map(([, quoted]) => quoted.slice(1, -1).replace(ESCAPED, (_, each: string) => (each === "n" ? "\n" : each)));
  return { name: RUNS, input: { cmd: commands.join("\n") } };
}
