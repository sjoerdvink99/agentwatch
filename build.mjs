import { execFileSync } from "node:child_process";
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import { build } from "esbuild";

const TYPES = "dist/types";
const common = { bundle: true, format: "esm", target: "es2022", legalComments: "none" };

async function declare() {
  const options = [
    "--declaration",
    "--emitDeclarationOnly",
    "--rootDir",
    "src",
    "--outDir",
    TYPES,
    "--target",
    "es2022",
    "--lib",
    "es2023,dom",
    "--module",
    "esnext",
  ];
  execFileSync("npx", ["tsc", "src/index.ts", ...options, "--moduleResolution", "bundler", "--resolveJsonModule", "--strict", "--skipLibCheck"], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  for (const name of await readdir(TYPES, { recursive: true })) {
    if (!name.endsWith(".d.ts")) continue;
    const path = join(TYPES, name);
    await writeFile(path, (await readFile(path, "utf8")).replace(/(from ")(\.[^"]+)(")/g, "$1$2.js$3"));
  }
}

await rm("dist", { recursive: true, force: true });

await Promise.all([
  build({ ...common, entryPoints: ["src/cli/main.ts"], platform: "node", splitting: true, outdir: "dist" }),
  build({ ...common, entryPoints: ["src/page/main.ts"], format: "iife", minify: true, outfile: "dist/page.js" }),
  build({ ...common, entryPoints: ["src/index.ts"], outfile: "dist/index.js" }),
]);
await declare();
