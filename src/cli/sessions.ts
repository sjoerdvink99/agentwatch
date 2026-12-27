import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { files, isFolder, label } from "./sources";

export type Session = { path: string; name: string; modified: number };

const HEAD = 16_384;
const CWD = /"cwd":("(?:[^"\\]|\\.)*")/;

const claude = () => join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "projects");
const codex = () => join(process.env.CODEX_HOME ?? join(homedir(), ".codex"), "sessions");

function directoryOf(path: string): string | null {
  const file = openSync(path, "r");
  try {
    const head = Buffer.alloc(HEAD);
    const found = CWD.exec(head.toString("utf8", 0, readSync(file, head, 0, HEAD, 0)));
    return found ? (JSON.parse(found[1]) as string) : null;
  } finally {
    closeSync(file);
  }
}

const newest = (found: Session[]): Session[] => found.sort((a, b) => b.modified - a.modified);

export const sessions = (source: string): Session[] => newest(files(source).map((path) => ({ path, name: label(path), modified: statSync(path).mtimeMs })));

function ancestors(directory: string): string[] {
  const parent = dirname(directory);
  return directory === homedir() || parent === directory ? [] : [directory, ...ancestors(parent)];
}

export function sessionsOf(directory: string): Session[] {
  const recorded = isFolder(codex()) ? sessions(codex()) : [];
  for (const each of [directory, ...ancestors(dirname(directory))]) {
    const folder = join(claude(), each.replace(/[^A-Za-z0-9]/g, "-"));
    const found = [...(isFolder(folder) ? sessions(folder) : []), ...recorded.filter((session) => directoryOf(session.path) === each)];
    if (found.length) return newest(found);
  }
  return [];
}

export const everySession = (): Session[] => newest([claude(), codex()].filter(existsSync).flatMap(sessions));
