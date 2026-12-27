import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { comparison, pack } from "../compare/comparison";
import { paired } from "../compare/pairing";
import { comparedLines } from "../text/compared";
import { page } from "../view/page";
import { print } from "./ansi";
import { casesIn } from "./cases";
import type { Options } from "./options";
import { label } from "./sources";

const bundled = (): string => readFileSync(new URL("./page.js", import.meta.url), "utf8");

export async function compare(options: Options, script: () => string = bundled): Promise<number> {
  const [before, after, ...rest] = options.sources;
  if (before === undefined || after === undefined || rest.length) throw new Error("compare takes two files, folders or URLs of runs, before and after");
  const pairing = paired(await casesIn(before, options), await casesIn(after, options));
  if (!pairing.tasks.length) throw new Error(`${before} and ${after} have no task in common`);
  const compared = comparison([label(before), label(after)], pairing);
  if (options.json) {
    const { a, b, unpaired, tasks, facts, differences } = compared;
    console.log(JSON.stringify({ a, b, unpaired, tasks: tasks.length, facts, differences }, null, 2));
    return 0;
  }
  print(comparedLines(compared));
  if (options.out === undefined && !process.stdout.isTTY) return 0;
  const path = options.out ?? join(mkdtempSync(join(tmpdir(), "agentwatch-")), "compare.html");
  writeFileSync(path, page(compared, JSON.stringify(pack(compared)), script()));
  console.log(`\n${path}`);
  if (options.out === undefined) open(path);
  return 0;
}

function open(path: string): void {
  const url = pathToFileURL(path).href;
  const [program, ...args] = process.platform === "darwin" ? ["open", url] : process.platform === "win32" ? ["cmd", "/c", "start", "", url] : ["xdg-open", url];
  spawn(program, args, { stdio: "ignore", detached: true })
    .on("error", () => undefined)
    .unref();
}
