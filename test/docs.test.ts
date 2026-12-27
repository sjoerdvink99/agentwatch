import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { comparison } from "../src/compare/comparison";
import { paired } from "../src/compare/pairing";
import { PATTERNS, patternOf } from "../src/grammar/patterns";
import { LOGO } from "../src/view/logo";
import { begun, parts } from "../src/view/page";
import { runsOf } from "../evaluation/runs";

const path = (name: string) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const file = (name: string) => readFileSync(path(name), "utf8");
const PAGES = ["README.md", "docs/usage.md", "docs/grammar.md", "docs/data.md", "docs/design.md", "plugin/skills/compare/SKILL.md", "evaluation/README.md"];

const queries = PAGES.flatMap((page) =>
  [...file(page).matchAll(/(?:find|\/agentwatch) (?:'([^'\n]+)'|"([^"\n]+)")/g)].map(([, single, double]) => single ?? double),
);

describe("documentation", () => {
  it.each(queries)("writes the valid expression %s", (query) => {
    expect(() => patternOf(query)).not.toThrow();
  });

  it.each([...PAGES, "CONTRIBUTING.md"])("links only to files that exist in %s", (page) => {
    const links = [...file(page).matchAll(/(?:\]\(|(?:src|href)=")(?!https?:|#)([^)"#]+)/g)].map(([, link]) => link);
    expect(links.filter((link) => !existsSync(join(dirname(path(page)), link)))).toEqual([]);
  });

  it("lists the named patterns as they are", () => {
    const rows = [...file("docs/usage.md").matchAll(/^\| `(\w+)` \| .+ \| `(.+)` \|$/gm)].map(([, name, pattern]) => [name, pattern.replaceAll("\\|", "|")]);
    expect(rows).toEqual(PATTERNS.map(({ name, pattern }) => [name, pattern]));
  });

  it("says when Claude should use the skill", () => {
    expect(file("plugin/skills/compare/SKILL.md")).toMatch(/^---\nname: compare\ndescription: .{100,}\n---\n/);
  });
});

describe("the pictures", () => {
  it("have the logo of the page", () => {
    expect(file("docs/assets/logo.svg")).toBe(`${LOGO}\n`);
  });

  const compared = comparison(["Opus 4.6", "Opus 4.7"], paired(runsOf("opus-4.6"), runsOf("opus-4.7")));
  const drawn = parts(compared, { ...begun(compared), limit: 3 });

  it.each(["differences", "progress", "evidence"] as const)("show the %s between two real models", async (part) => {
    await expect(`${drawn[part]}\n`).toMatchFileSnapshot(path(`docs/assets/${part}.svg`));
  });
});
