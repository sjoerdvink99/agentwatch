import { foremost, isShell } from "../grammar/activity";
import { COMMANDS } from "./conventions";
import { isObject, type Record_ } from "./records";

const [SETUP, WRAPPERS, PROGRAMS, WRITERS, INTERPRETERS] = [COMMANDS.setup, COMMANDS.wrappers, COMMANDS.programs, COMMANDS.writers, COMMANDS.interpreters].map(
  (names) => new Set(names),
);

const HEREDOC = /(<<-?\s*(["']?)(\w+)\2[^\n]*)\n[\s\S]*?(?:\n\s*\3(?=\s|$)|$)/g;
const CONTINUED = /\\\n/g;
const REDIRECT = /(?:^|[^\d&>])>{1,2}\s*(?!\/dev\/|\/tmp\/|\/private\/tmp\/|[$"&>])\S/;
const SAVES = /write_text|write_bytes|\.write\(|writeFile|\bopen\([^)\n]*,\s*["'][wax]/;
const IN_PLACE = /^-\w*i/;
const QUOTED = /"[^"]*"|'[^']*'/g;
const SEPARATOR = /&&|\|\||[;\n|]/;
const ASSIGNMENT = /^\w+=/;
const OPTION = /^[-\d]/;
const HARMLESS = /^(-m|-q|-y|--yes)$/;
const PROGRAM = /^[A-Za-z][\w.+-]*$/;
const SUBCOMMAND = /^[A-Za-z][\w:-]*$/;
const RUNS = "run";
const WRAPPED = /^\s*(?:\S*\/)?(?:ba|z)?sh\s+-\w*c\s+(['"])([\s\S]*)\1\s*$/;
const ESCAPES: Record<string, RegExp> = { "'": /'(?:\\'|"(')")'/g, '"': /\\(["\\$`])/g };

export function commandOf(input: unknown): string | null {
  const text = isObject(input) ? written(input) : null;
  if (!text) return null;
  const isSaving = SAVES.test(text);
  const found = text
    .replace(HEREDOC, "$1")
    .replace(CONTINUED, " ")
    .replace(QUOTED, '""')
    .split(SEPARATOR)
    .flatMap((part) => invoked(part, isSaving) ?? []);
  return foremost(found.filter((command) => !SETUP.has(command.toLowerCase()))) ?? found[0] ?? null;
}

function written(input: Record_): string | null {
  const command = COMMANDS.fields.map((field) => input[field]).find((value) => typeof value === "string" || Array.isArray(value));
  if (!Array.isArray(command)) return command === undefined ? null : unwrapped(command as string);
  const isWrapped = isShell(nameOf(String(command[0]))) && String(command[1]).startsWith("-");
  return isWrapped ? String(command[command.length - 1]) : command.join(" ");
}

function unwrapped(command: string): string {
  const [, quote, script] = WRAPPED.exec(command) ?? [];
  return script === undefined ? command : script.replace(ESCAPES[quote], (_, kept?: string) => kept ?? quote);
}

const nameOf = (path: string): string => path.split("/").at(-1) ?? path;

const after = (words: string[], skipped: RegExp): string[] => {
  const start = words.findIndex((word) => !skipped.test(word));
  return start < 0 ? [] : words.slice(start);
};

function marked(program: string, words: string[], part: string, isSaving: boolean): string {
  if ((program === "sed" || program === "perl") && words.some((word) => IN_PLACE.test(word))) return `${program} -i`;
  const isWriting = (WRITERS.has(program) && REDIRECT.test(part)) || (INTERPRETERS.has(program) && isSaving);
  return isWriting ? `${program} >` : program;
}

function invoked(part: string, isSaving: boolean): string | null {
  let words = after(part.replace(/^[\s({]+|[\s)}]+$/g, "").split(/\s+/), ASSIGNMENT);
  while (WRAPPERS.has(words[0])) words = after(after(words.slice(1), OPTION), ASSIGNMENT);
  const [path = "", ...rest] = words;
  const program = nameOf(path);
  if (!PROGRAM.test(program)) return null;
  const saved = marked(program, rest, part, isSaving);
  if (saved !== program || !PROGRAMS.has(program)) return saved;
  const [subcommand = "", script = ""] = after(rest, HARMLESS);
  if (!SUBCOMMAND.test(subcommand)) return program;
  return [program, subcommand, ...(subcommand === RUNS && SUBCOMMAND.test(script) ? [script] : [])].join(" ");
}
