import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { build } from "esbuild";
import { version } from "../package.json";
import { pathOf } from "../evaluation/runs";

const folder = realpathSync(mkdtempSync(join(tmpdir(), "agentwatch-cli-")));
const cli = join(folder, "cli", "main.js");
const home = join(folder, "home");
const project = join(folder, "project");

const ENVIRONMENT = { ...process.env, HOME: home, CLAUDE_CONFIG_DIR: join(home, ".claude"), CODEX_HOME: join(home, ".codex") };

beforeAll(async () => {
  writeFileSync(join(folder, "package.json"), '{"type":"module"}');
  await build({
    entryPoints: [fileURLToPath(new URL("../src/cli/main.ts", import.meta.url))],
    outdir: join(folder, "cli"),
    bundle: true,
    splitting: true,
    format: "esm",
    platform: "node",
  });
  await build({
    entryPoints: [fileURLToPath(new URL("../src/page/main.ts", import.meta.url))],
    outfile: join(folder, "cli", "page.js"),
    bundle: true,
    minify: true,
  });
});

const call = (args: string[], cwd = folder) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", cwd, env: ENVIRONMENT });

describe("cli", () => {
  it("prints its version and its usage", () => {
    expect(call(["--version"]).stdout.trim()).toBe(version);
    expect(call(["--help"]).stdout).toMatch(/^agentwatch: a grammar of agent processes/);
    expect(call(["find", "--nope"]).stderr).toMatch(/^agentwatch: Unknown option '--nope'/);
  });

  it("finds a pattern, and fails when there is none or when it is not one", () => {
    writeFileSync(
      join(folder, "approvals.jsonl"),
      '{"id":"good","process":"human.approve -> tool.delete"}\n{"id":"bad","process":"tool.delete -> human.approve"}\n',
    );
    const found = call(["find", "tool.delete", "approvals.jsonl"]);
    expect([found.status, found.stdout]).toEqual([0, "good  tool.delete\nbad   tool.delete\n2 matches in 2 runs\n"]);
    expect(JSON.parse(call(["find", "human.approve -> tool", "approvals.jsonl", "--json"]).stdout)).toEqual([
      { run: "good", at: "", text: "human.approve -> tool.delete", steps: [0, 1] },
    ]);
    expect(call(["find", "agent", "approvals.jsonl"]).status).toBe(1);
    const wrong = call(["find", "modle", "approvals.jsonl"]);
    expect([wrong.status, wrong.stderr]).toEqual([2, expect.stringContaining("unknown step 'modle'")]);
  });

  it("finds the sessions of a folder by itself, from a subfolder too", () => {
    const session = (cwd: string, tool: string, failed: boolean) =>
      [
        { type: "user", sessionId: tool, cwd, timestamp: "2026-12-01T10:00:00Z", message: { role: "user", content: "go" } },
        {
          type: "assistant",
          sessionId: tool,
          timestamp: "2026-12-01T10:00:02Z",
          message: { role: "assistant", content: [{ type: "tool_use", id: "t", name: tool, input: {} }] },
        },
        {
          type: "user",
          sessionId: tool,
          timestamp: "2026-12-01T10:00:05Z",
          message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t", is_error: failed, content: "" }] },
        },
      ]
        .map((line) => JSON.stringify(line))
        .join("\n");
    expect(call(["find", "tool"], home.replace("home", "")).stderr).toMatch(/^agentwatch: no Claude Code or Codex sessions of this folder/);
    const recorded = join(home, ".claude", "projects", project.replace(/[^A-Za-z0-9]/g, "-"));
    const codex = join(home, ".codex", "sessions", "2026");
    for (const path of [join(project, "deep"), recorded, codex]) mkdirSync(path, { recursive: true });
    writeFileSync(join(recorded, "one.jsonl"), session(project, "Read", false));
    writeFileSync(join(recorded, "two.jsonl"), session(project, "Bash", true));
    writeFileSync(
      join(codex, "rollout.jsonl"),
      [
        { type: "session_meta", payload: { id: "c", cwd: project } },
        { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "go" }] } },
      ]
        .map((line) => JSON.stringify(line))
        .join("\n"),
    );
    utimesSync(join(recorded, "one.jsonl"), 1, 1);
    utimesSync(join(codex, "rollout.jsonl"), 2, 2);
    expect(call(["find", "tool"], join(project, "deep")).stdout).toContain("2 matches in 3 runs");
    expect(call([], project).stdout).toMatch(/❯ 1 +execute ✗/);
    expect(call(["--grammar"], project).stdout).toBe("human -> model -> tool.Bash!\n");
    expect(call([], folder).stdout).toMatch(/❯ 1 +execute ✗/);
    expect(call(["show", "nowhere"]).stderr).toBe("agentwatch: no such session, file or folder: nowhere\n");
    expect(call(["show", "a", "b"]).stderr).toBe("agentwatch: show takes one session, file or folder\n");
  });

  it("writes a comparison as one page with its script", () => {
    const made = call(["compare", pathOf("opus-4.7"), pathOf("claude-code-opus-4.7"), "--out", "page.html"]);
    expect([made.status, made.stderr]).toEqual([0, ""]);
    const html = readFileSync(join(folder, "page.html"), "utf8");
    expect(html).toContain('id="data"');
    expect(html).not.toMatch(/(src|href)="http/);
    expect(html.length).toBeGreaterThan(100_000);
  });

  it("reports what is wrong and fails", () => {
    const unknown = call(["draw"]);
    expect([unknown.status, unknown.stderr]).toEqual([1, 'agentwatch: unknown command "draw", expected one of compare, show, find\n']);
    expect(call(["find", "tool", "--trace", '{"actor":3}']).stderr).toBe("agentwatch: trace.actor: expected a field name, found number\n");
  });
});
