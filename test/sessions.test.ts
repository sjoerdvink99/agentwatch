import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { everySession, sessions, sessionsOf } from "../src/cli/sessions";

describe("sessions", () => {
  let home: string;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "agentwatch-sessions-"));
    vi.stubEnv("CLAUDE_CONFIG_DIR", home);
    vi.stubEnv("CODEX_HOME", home);
  });

  afterEach(() => vi.unstubAllEnvs());

  const recorded = (path: string, modified: number, content = "") => {
    mkdirSync(join(home, path, ".."), { recursive: true });
    writeFileSync(join(home, path), content);
    utimesSync(join(home, path), modified, modified);
  };
  const names = (found: { name: string }[]) => found.map(({ name }) => name);

  it("are none on a machine without agents", () => {
    expect([sessionsOf("/work/app"), everySession()]).toEqual([[], []]);
  });

  it("are listed newest first, without sub-agents and other files", () => {
    recorded("projects/-work-app/old.jsonl", 1);
    recorded("projects/-work-app/new.jsonl", 2);
    recorded("projects/-work-app/new/subagents/agent-a.jsonl", 3);
    recorded("projects/-work-app/notes.txt", 4);
    expect(names(sessions(join(home, "projects")))).toEqual(["new", "old"]);
    expect(names(sessions(join(home, "projects/-work-app/old.jsonl")))).toEqual(["old"]);
  });

  it("of a folder are those of Claude Code and Codex, also from a folder inside it", () => {
    recorded("projects/-work-app/claude.jsonl", 1);
    recorded("sessions/2026/codex.jsonl", 2, '{"type":"session_meta","payload":{"cwd":"/work/app"}}\n');
    recorded("sessions/2026/elsewhere.jsonl", 3, '{"payload":{"cwd":"/work/other"}}\n');
    recorded("sessions/2026/unknown.jsonl", 4, "{}\n");
    expect(names(sessionsOf("/work/app/deep/inside"))).toEqual(["codex", "claude"]);
    expect(names(everySession())).toEqual(["unknown", "elsewhere", "codex", "claude"]);
  });
});
