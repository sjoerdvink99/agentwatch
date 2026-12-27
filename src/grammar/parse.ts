import {
  ACTIVITIES,
  ACTORS,
  ANY,
  END,
  GAP,
  MAX_DEPTH,
  MAX_STEPS,
  START,
  choice,
  parallel,
  repeat,
  sequence,
  step,
  type Actor,
  type Edge,
  type Node,
  type Repeat,
  type Step,
} from "./ast";

const SPACE = /[ \t\n\r]*/y;
const TOKEN = /(\.\.\.|->|\|\||[|(){}[\]*+?!,.~@])|([0-9]+)|([A-Za-z_][A-Za-z0-9_]*)|(\$[A-Za-z_][A-Za-z0-9_]*)|("(?:[^"\\\n]|\\.)*")/y;

const JOINS = new Map<string, (nodes: Node[]) => Node>([
  ["->", sequence],
  ["||", parallel],
  ["|", choice],
]);

const REPEATS = new Set(["*", "+", "?", "[", "{"]);
const BOUNDED = new Set(["number", ",", "}"]);
const WORDS: string[] = [...ACTORS, ...ACTIVITIES, ANY];
const EDGES = new Map<string, Edge>([
  ["start", START],
  ["end", END],
]);
const KINDS: Record<string, string> = { end: "end of input", name: "a name", number: "a count", variable: "a variable", string: "a string" };

type Token = { kind: string; value: string; at: number; source: string };

export class ParseError extends Error {
  constructor(
    readonly reason: string,
    readonly position: number,
    readonly text: string,
  ) {
    super(`${reason} at ${position}\n  ${text}\n  ${" ".repeat(position)}^`);
    this.name = "ParseError";
  }
}

const described = (kind: string) => KINDS[kind] ?? `'${kind}'`;
const shown = (token: Token) => (token.kind === "end" ? described("end") : `'${token.source}'`);

function unquoted(text: string, at: number, raw: string): string {
  try {
    return JSON.parse(raw) as string;
  } catch {
    throw new ParseError("invalid string", at, text);
  }
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let position = 0;
  for (;;) {
    SPACE.lastIndex = position;
    SPACE.exec(text);
    position = SPACE.lastIndex;
    if (position >= text.length) break;
    TOKEN.lastIndex = position;
    const match = TOKEN.exec(text);
    if (!match) throw new ParseError("unexpected character", position, text);
    const [source, symbol, number, , variable, quoted] = match;
    const value = quoted ? unquoted(text, position, quoted) : source;
    const found = symbol ?? (number ? "number" : variable ? "variable" : quoted ? "string" : "name");
    tokens.push({ kind: found, value, at: position, source });
    position = TOKEN.lastIndex;
  }
  return [...tokens, { kind: "end", value: "", at: text.length, source: "" }];
}

export function parse(text: string): Node {
  if (typeof text !== "string") throw new TypeError(`parse expects a string, found ${text === null ? "null" : typeof text}`);
  return new Parser(text).expression();
}

class Parser {
  private tokens: Token[];
  private index = 0;
  private depth = 0;

  constructor(private text: string) {
    this.tokens = tokenize(text);
  }

  expression(): Node {
    const node = this.process();
    this.expect("end");
    return node;
  }

  private process(): Node {
    const first = this.term();
    const operator = this.peek().kind;
    const join = JOINS.get(operator);
    if (!join) return first;
    const items = [first];
    while (this.accept(operator)) items.push(this.term());
    const next = this.peek();
    if (JOINS.has(next.kind)) this.fail(next.at, `cannot mix "${operator}" and "${next.kind}" without parentheses`);
    return join(items);
  }

  private term(): Node {
    if (this.peek().kind === "...") return this.gap();
    const edge = this.peek().kind === "name" ? EDGES.get(this.peek().value) : undefined;
    if (edge) return this.edge(edge);
    let node = this.peek().kind === "(" ? this.nested("(", ")") : this.step();
    for (let quantified = this.quant(node); quantified; quantified = this.quant(node)) node = quantified;
    return node;
  }

  private gap(): Node {
    this.index += 1;
    const after = this.peek();
    if (REPEATS.has(after.kind)) this.fail(after.at, "'...' already matches any number of steps");
    return after.kind === "~" ? { ...GAP, without: { ...this.step(), negated: false } } : GAP;
  }

  private edge(edge: Edge): Node {
    this.index += 1;
    const after = this.peek();
    if (REPEATS.has(after.kind)) this.fail(after.at, `'${edge.t}' cannot repeat`);
    return edge;
  }

  private nested(open: string, close: string): Node {
    const at = this.peek().at;
    this.expect(open);
    if (++this.depth > MAX_DEPTH) this.fail(at, `nested more than ${MAX_DEPTH} levels deep`);
    const node = this.process();
    this.expect(close);
    this.depth -= 1;
    return node;
  }

  private step(): Step {
    const at = this.peek().at;
    const negated = this.accept("~");
    if (negated && this.peek().kind === "(") this.fail(at, "'~' applies to one step, not to a group");
    const token = this.peek();
    if (token.kind !== "name") this.fail(token.at, `expected a step, found ${shown(token)}`);
    const actor = token.value;
    if (!WORDS.includes(actor)) this.fail(at, `unknown step '${actor}', expected one of ${[...ACTORS, ...ACTIVITIES].join(", ")}`);
    if (negated && actor === ANY) this.fail(at, "'~_' matches no step");
    this.index += 1;
    const name = this.accept(".") ? this.key() : null;
    const resource = this.accept("@") ? this.key() : null;
    const body = this.peek().kind === "{" && !this.bounded() ? this.nested("{", "}") : null;
    const passed = this.accept("~");
    const failed = passed ? !this.expect("!") : this.accept("!");
    return step(actor as Actor, { name, resource, body, failed, passed, negated });
  }

  private key(): string {
    const token = this.peek();
    if (token.kind === "variable") {
      this.index += 1;
      return token.value;
    }
    if (token.kind !== "string") return this.expect("name");
    if (!token.value) this.fail(token.at, "a key cannot be empty");
    if (token.value.startsWith("$")) this.fail(token.at, "a quoted key cannot start with '$', which marks a variable");
    this.index += 1;
    return token.value;
  }

  private quant(node: Node): Node | null {
    if (this.accept("*")) return repeat(node, 0, null);
    if (this.accept("+")) return repeat(node, 1, null);
    if (this.accept("?")) return repeat(node, 0, 1);
    if (this.peek().kind === "[") return this.bounds(node, "[", "]");
    return this.peek().kind === "{" ? this.bounds(node, "{", "}") : null;
  }

  private bounded(): boolean {
    return BOUNDED.has(this.peek(1).kind);
  }

  private bounds(node: Node, open: string, close: string): Repeat {
    const at = this.peek().at;
    const inParallel = open === "[";
    this.expect(open);
    if (inParallel && this.accept(close)) return repeat(node, 0, null, true);
    const lo = this.count();
    let hi: number | null = lo;
    if (this.accept(",")) hi = this.peek().kind === "number" ? this.count() : null;
    this.expect(close);
    if (hi !== null && hi < lo) this.fail(at, `empty bound ${open}${lo},${hi}${close}`);
    return repeat(node, lo, hi, inParallel);
  }

  private count(): number {
    const at = this.peek().at;
    const value = this.expect("number");
    const n = value.length > 9 ? Infinity : Number(value);
    if (n > MAX_STEPS) this.fail(at, `count above ${MAX_STEPS}`);
    return n;
  }

  private peek(ahead = 0): Token {
    return this.tokens[Math.min(this.index + ahead, this.tokens.length - 1)];
  }

  private accept(kind: string): boolean {
    if (this.peek().kind !== kind) return false;
    this.index += 1;
    return true;
  }

  private expect(wanted: string): string {
    const token = this.peek();
    if (token.kind !== wanted) this.fail(token.at, `expected ${described(wanted)}, found ${shown(token)}`);
    this.index += 1;
    return token.value;
  }

  private fail(at: number, reason: string): never {
    throw new ParseError(reason, at, this.text);
  }
}
