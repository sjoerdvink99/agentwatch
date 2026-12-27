import named from "../../grammar/patterns.json";
import type { Node } from "./ast";
import { parse } from "./parse";
import { say } from "./say";

export const PATTERNS: { name: string; meaning: string; pattern: string }[] = named;

const namedBy = (text: string) => PATTERNS.find(({ name }) => name === text);

export const patternOf = (text: string): Node => parse(namedBy(text)?.pattern ?? text);

export const readingOf = (text: string): string => namedBy(text)?.meaning ?? say(parse(text));
