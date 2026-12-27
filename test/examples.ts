import { readFileSync } from "node:fs";
import { read } from "../src/standards/read";

export const SESSIONS = read(readFileSync(new URL("./data/sessions.jsonl", import.meta.url), "utf8"));
