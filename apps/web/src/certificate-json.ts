import type { AmountFormat, Delimiter } from "@gaptrace/engine";
import schema from "../../../schemas/certificate-v1.schema.json";

interface Side extends AmountFormat {
  hash: string;
  delimiter: Delimiter;
  measure: number;
  keys: number[];
  count: number;
  sum: string;
  assignment: number[];
}
interface Entry {
  a: number[];
  b: number[];
  cause: string;
  delta: string;
}
export interface Certificate {
  version: 1;
  engine: string;
  mode: "adhoc" | "file";
  contractHash: string;
  scale: number;
  a: Side;
  b: Side;
  entries: Entry[];
  gap: string;
  gross: string;
}

// JSON.parse discards duplicate names and the original spelling of numbers.
// Inspect only those properties and nesting here. JSON.parse checks syntax.
// A v1 string is at most 64 ASCII characters, including when fully escaped.
function validTokens(text: string): boolean | "limit" {
  const stack: Set<string>[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === "{" || char === "[") {
      if (stack.length >= 12) return "limit";
      stack.push(new Set());
    } else if (char === "}" || char === "]") {
      stack.pop();
    } else if (char === '"') {
      const start = i++;
      while (i < text.length && text[i] !== '"') {
        if (i - start > 384) return false;
        if (text[i] === "\\") i++;
        i++;
      }
      let next = i + 1;
      while (next < text.length && /[ \t\r\n]/.test(text.charAt(next))) next++;
      if (text[next] === ":") {
        const name: string = JSON.parse(text.slice(start, i + 1));
        const keys = stack.at(-1);
        if (!keys || keys.has(name) || keys.size >= schema.required.length) return false;
        keys.add(name);
      }
    } else if (char === "." || char === "E" || char === "e") {
      // The closed schema has no boolean or null fields either.
      return false;
    }
  }
  return true;
}

function closed(value: unknown, fields: string[]): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((key) => Object.hasOwn(value, key))
  );
}

function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function list(value: unknown, min: number, max: number, bound: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length >= min &&
    value.length <= max &&
    value.every((item) => integer(item, 1, bound))
  );
}

export function isDigest(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}
const units = new RegExp(schema.$defs.units.pattern);
const release = new RegExp(schema.properties.engine.pattern);
const gross = new RegExp(schema.properties.gross.pattern);
const causes = new Set(schema.$defs.entry.properties.cause.enum);

function side(obj: unknown): obj is Side {
  return (
    closed(obj, schema.$defs.side.required) &&
    isDigest(obj.hash) &&
    (obj.delimiter === "comma" || obj.delimiter === "tab") &&
    (obj.decimal === "dot" || obj.decimal === "comma") &&
    (obj.group === "none" || obj.group === "dot" || obj.group === "comma") &&
    obj.group !== obj.decimal &&
    integer(obj.measure, 1, 512) &&
    list(obj.keys, 1, 511, 512) &&
    new Set([...obj.keys, obj.measure]).size === obj.keys.length + 1 &&
    integer(obj.count, 1, 200000) &&
    list(obj.assignment, obj.count, obj.count, 400000) &&
    typeof obj.sum === "string" &&
    units.test(obj.sum)
  );
}

function entry(obj: unknown): obj is Entry {
  return (
    closed(obj, schema.$defs.entry.required) &&
    list(obj.a, 0, 200000, 200000) &&
    list(obj.b, 0, 200000, 200000) &&
    obj.a.length + obj.b.length > 0 &&
    typeof obj.cause === "string" &&
    causes.has(obj.cause) &&
    typeof obj.delta === "string" &&
    units.test(obj.delta)
  );
}

function valid(obj: unknown): obj is Certificate {
  return (
    closed(obj, schema.required) &&
    obj.version === 1 &&
    typeof obj.engine === "string" &&
    release.test(obj.engine) &&
    (obj.mode === "file" || obj.mode === "adhoc") &&
    isDigest(obj.contractHash) &&
    integer(obj.scale, 0, 12) &&
    side(obj.a) &&
    side(obj.b) &&
    Array.isArray(obj.entries) &&
    obj.entries.length >= 1 &&
    obj.entries.length <= 400000 &&
    obj.entries.every(entry) &&
    typeof obj.gap === "string" &&
    units.test(obj.gap) &&
    typeof obj.gross === "string" &&
    gross.test(obj.gross)
  );
}

export function parseCertificate(bytes: Uint8Array): Certificate | "limit" | undefined {
  try {
    // Retain a BOM so JSON.parse rejects it.
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    const tokens = validTokens(text);
    if (tokens === "limit") return "limit";
    if (!tokens) return;
    const obj: unknown = JSON.parse(text);
    if (valid(obj)) return obj;
  } catch {
    // Never send parser excerpts to the UI.
  }
  return;
}
