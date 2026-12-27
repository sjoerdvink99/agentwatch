import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { cases, type Case } from "../src/standards/cases";

export const pathOf = (name: string): string => fileURLToPath(new URL(`../examples/${name}.jsonl.gz`, import.meta.url));

export const runsOf = (name: string): Case[] => cases(gunzipSync(readFileSync(pathOf(name))).toString("utf8"));
