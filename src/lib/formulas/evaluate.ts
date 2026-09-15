export type FormulaValue = string | number | boolean | null;

export type FormulaResult =
  | { ok: true; value: FormulaValue }
  | { ok: false; error: string };

export type FormulaContext = Record<string, FormulaValue>;

type Token =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "ref"; value: string }
  | { kind: "ident"; value: string }
  | { kind: "op"; value: string }
  | { kind: "lparen" }
  | { kind: "rparen" }
  | { kind: "comma" }
  | { kind: "eof" };

const OPS = ["<>", "!=", ">=", "<=", "+", "-", "*", "/", "&", "=", ">", "<"];

function tokenize(source: string): Token[] | string {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === "{") {
      const end = source.indexOf("}", i + 1);
      if (end === -1) return "Unclosed column reference";
      tokens.push({ kind: "ref", value: source.slice(i + 1, end).trim() });
      i = end + 1;
      continue;
    }
    if (ch === '"') {
      let value = "";
      i += 1;
      while (i < source.length && source[i] !== '"') {
        if (source[i] === "\\" && i + 1 < source.length) {
          value += source[i + 1];
          i += 2;
          continue;
        }
        value += source[i];
        i += 1;
      }
      if (i >= source.length) return "Unclosed string";
      tokens.push({ kind: "string", value });
      i += 1;
      continue;
    }
    if (ch === "(") {
      tokens.push({ kind: "lparen" });
      i += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "rparen" });
      i += 1;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "comma" });
      i += 1;
      continue;
    }
    const two = source.slice(i, i + 2);
    if (OPS.includes(two)) {
      tokens.push({ kind: "op", value: two });
      i += 2;
      continue;
    }
    if (OPS.includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i += 1;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(source[i + 1] || ""))) {
      const start = i;
      i += 1;
      while (i < source.length && /[0-9.]/.test(source[i])) i += 1;
      const raw = source.slice(start, i);
      const value = Number(raw);
      if (!Number.isFinite(value)) return `Invalid number ${raw}`;
      tokens.push({ kind: "number", value });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) i += 1;
      tokens.push({ kind: "ident", value: source.slice(start, i) });
      continue;
    }
    return `Unexpected character "${ch}"`;
  }
  tokens.push({ kind: "eof" });
  return tokens;
}

class Parser {
  private pos = 0;

  constructor(
    private tokens: Token[],
    private context: FormulaContext = {}
  ) {}

  peek(): Token {
    return this.tokens[this.pos] ?? { kind: "eof" };
  }

  eat(): Token {
    const token = this.peek();
    if (token.kind !== "eof") this.pos += 1;
    return token;
  }

  expectOp(value: string): boolean {
    const token = this.peek();
    if (token.kind === "op" && token.value === value) {
      this.eat();
      return true;
    }
    return false;
  }

  parse(): FormulaResult {
    try {
      const value = this.parseConcat();
      if (this.peek().kind !== "eof") {
        return { ok: false, error: "Unexpected extra input" };
      }
      return { ok: true, value };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Invalid formula" };
    }
  }

  private parseConcat(): FormulaValue {
    let left = this.parseComparison();
    while (this.expectOp("&")) {
      left = `${displayValue(left)}${displayValue(this.parseComparison())}`;
    }
    return left;
  }

  private parseComparison(): FormulaValue {
    const left = this.parseAdd();
    const token = this.peek();
    if (token.kind !== "op") return left;
    const op = token.value;
    if (!["=", "!=", "<>", ">", "<", ">=", "<="].includes(op)) return left;
    this.eat();
    const right = this.parseAdd();
    if (op === "=") return compare(left, right) === 0;
    if (op === "!=" || op === "<>") return compare(left, right) !== 0;
    if (op === ">") return compare(left, right) > 0;
    if (op === "<") return compare(left, right) < 0;
    if (op === ">=") return compare(left, right) >= 0;
    return compare(left, right) <= 0;
  }

  private parseAdd(): FormulaValue {
    let left = this.parseMul();
    while (true) {
      if (this.expectOp("+")) {
        left = asNumber(left) + asNumber(this.parseMul());
        continue;
      }
      if (this.expectOp("-")) {
        left = asNumber(left) - asNumber(this.parseMul());
        continue;
      }
      break;
    }
    return left;
  }

  private parseMul(): FormulaValue {
    let left = this.parseUnary();
    while (true) {
      if (this.expectOp("*")) {
        left = asNumber(left) * asNumber(this.parseUnary());
        continue;
      }
      if (this.expectOp("/")) {
        const divisor = asNumber(this.parseUnary());
        if (divisor === 0) throw new Error("Division by zero");
        left = asNumber(left) / divisor;
        continue;
      }
      break;
    }
    return left;
  }

  private parseUnary(): FormulaValue {
    if (this.expectOp("-")) return -asNumber(this.parseUnary());
    if (this.expectOp("+")) return asNumber(this.parseUnary());
    const token = this.peek();
    if (token.kind === "ident" && token.value.toUpperCase() === "NOT") {
      this.eat();
      return !isTruthy(this.parseUnary());
    }
    return this.parsePrimary();
  }

  private parsePrimary(): FormulaValue {
    const token = this.eat();
    if (token.kind === "number") return token.value;
    if (token.kind === "string") return token.value;
    if (token.kind === "ref") return this.lookup(token.value);
    if (token.kind === "ident") {
      const name = token.value.toUpperCase();
      if (name === "TRUE") return true;
      if (name === "FALSE") return false;
      if (this.peek().kind === "lparen") {
        this.eat();
        const args: FormulaValue[] = [];
        if (this.peek().kind !== "rparen") {
          args.push(this.parseConcat());
          while (this.peek().kind === "comma") {
            this.eat();
            args.push(this.parseConcat());
          }
        }
        if (this.peek().kind !== "rparen") throw new Error("Expected )");
        this.eat();
        return callFunction(name, args);
      }
      return this.lookup(token.value);
    }
    if (token.kind === "lparen") {
      const value = this.parseConcat();
      if (this.peek().kind !== "rparen") throw new Error("Expected )");
      this.eat();
      return value;
    }
    throw new Error("Expected a value");
  }

  private lookup(name: string): FormulaValue {
    const key = normalizeRef(name);
    if (Object.prototype.hasOwnProperty.call(this.context, key)) {
      return this.context[key];
    }
    return null;
  }
}

function callFunction(name: string, args: FormulaValue[]): FormulaValue {
  switch (name) {
    case "IF":
      if (args.length < 2) throw new Error("IF needs at least two arguments");
      return isTruthy(args[0]) ? args[1] : (args[2] ?? null);
    case "AND":
      return args.every(isTruthy);
    case "OR":
      return args.some(isTruthy);
    case "NOT":
      return !isTruthy(args[0]);
    case "IS_EMPTY":
    case "ISEMPTY":
      return args[0] == null || args[0] === "" || args[0] === false;
    case "VALUE": {
      const numeric = Number(args[0]);
      return Number.isFinite(numeric) ? numeric : null;
    }
    case "ROUND": {
      const digits = args[1] == null ? 0 : asNumber(args[1]);
      const factor = 10 ** digits;
      return Math.round(asNumber(args[0]) * factor) / factor;
    }
    case "LEN":
      return displayValue(args[0]).length;
    case "LEFT":
      return displayValue(args[0]).slice(0, Math.max(0, asNumber(args[1] ?? 1)));
    case "RIGHT": {
      const text = displayValue(args[0]);
      const count = Math.max(0, asNumber(args[1] ?? 1));
      return text.slice(Math.max(0, text.length - count));
    }
    case "TODAY":
      return new Date().toISOString().slice(0, 10);
    case "DAYS": {
      const a = parseDate(args[0]);
      const b = parseDate(args[1]);
      if (!a || !b) return null;
      return Math.round((a.getTime() - b.getTime()) / 86_400_000);
    }
    default:
      throw new Error(`Unknown function ${name}`);
  }
}

function parseDate(value: FormulaValue): Date | null {
  if (value == null || value === "") return null;
  const raw = String(value).slice(0, 10);
  const date = new Date(`${raw}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function asNumber(value: FormulaValue): number {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value == null || value === "") return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function isTruthy(value: FormulaValue): boolean {
  if (value == null || value === false || value === "") return false;
  if (typeof value === "number") return value !== 0;
  return true;
}

function compare(left: FormulaValue, right: FormulaValue): number {
  if (typeof left === "number" || typeof right === "number") {
    return asNumber(left) - asNumber(right);
  }
  return displayValue(left).localeCompare(displayValue(right));
}

export function displayValue(value: FormulaValue): string {
  if (value == null) return "";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    return Number.isInteger(value) ? String(value) : String(Math.round(value * 10000) / 10000);
  }
  return String(value);
}

export function normalizeRef(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function parseFormula(expression: string): FormulaResult {
  if (!expression.trim()) return { ok: true, value: null };
  const tokens = tokenize(expression);
  if (typeof tokens === "string") return { ok: false, error: tokens };
  return new Parser(tokens).parse();
}

export function evaluateFormula(expression: string, context: FormulaContext): FormulaResult {
  if (!expression.trim()) return { ok: true, value: null };
  const tokens = tokenize(expression);
  if (typeof tokens === "string") return { ok: false, error: tokens };
  return new Parser(tokens, context).parse();
}
