import { Ajv2020 } from "ajv/dist/2020.js";
import { isAlias, isMap, isScalar, parseDocument, visit } from "yaml";
import {
  parseInstant,
  validPolicyDate,
  type AmountFormat,
  type Delimiter,
  type LedgerOptions,
  type PolicyRules,
} from "@gaptrace/engine";
import schema from "../../../schemas/contract-v1.schema.json";
import { MAX_CONTRACT_BYTES } from "../../shared/compare.js";

interface Source extends AmountFormat {
  file: string;
  delimiter: Delimiter;
  measure: string;
  keys: string[];
  date?: string;
  category?: string;
  windowStart?: string;
  windowEnd?: string;
}

export interface Contract extends PolicyRules {
  version: 1;
  owner: string;
  scale: number;
  tolerance: string;
  sources: Record<"a" | "b", Source>;
  normalize?: ("trim" | "nfc" | "ascii_fold" | "strip_zeros")[];
  grain?: "posting" | "aggregate";
}

// Compile only the repository schema. No external references, data coercion
// or schema defaults are allowed to repair a submitted document.
const validator = new Ajv2020({ strict: true, ownProperties: true });
validator.addFormat("date", validPolicyDate);
validator.addFormat("date-time", (value: string) => parseInstant(value) !== undefined);
const matches = validator.compile<Contract>(schema);

// Check the complete stream, including comments, before YAML drops trivia.
// Reject a second BOM after TextDecoder consumed an optional leading one.
function printable(value: string) {
  for (const char of value) {
    const n = char.charCodeAt(0);
    if (
      (n < 32 && n !== 9 && n !== 10 && n !== 13) ||
      (n >= 127 && n < 160 && n !== 133) ||
      n === 0xfffe ||
      n === 0xffff
    )
      return false;
  }
  return true;
}

function yaml(raw: string): unknown {
  if (!printable(raw) || raw.startsWith("\ufeff")) return;
  // YAML 1.2 treats CR, LF and CRLF alike. Normalize the parser view only.
  // Otherwise a comment ending with a bare CR can swallow the next rule.
  const text = raw.replace(/\r\n?/g, "\n");
  if (/^%/m.test(text)) return;
  const doc = parseDocument(text, {
    version: "1.2",
    schema: "core",
    strict: true,
    merge: false,
    resolveKnownTags: false,
    // "silent" hides the MULTIPLE_DOCS error in parseDocument.
    logLevel: "error",
    prettyErrors: false,
    // Check decoded scalar keys below with one set per mapping.
    uniqueKeys: false,
  });
  if (doc.errors.length || doc.warnings.length) return;
  visit(doc, {
    Node(_key, node, path) {
      if (path.length > 12 || isAlias(node) || node.tag !== undefined || node.anchor !== undefined)
        throw Error("Unsupported YAML node");
      if (isMap(node)) {
        const names = new Set<string>();
        for (const { key } of node.items) {
          if (!isScalar(key) || typeof key.value !== "string" || names.has(key.value))
            throw Error("Duplicate or non-text key");
          names.add(key.value);
        }
      }
      if (isScalar(node)) {
        if (typeof node.value === "number" && !/^(0|[1-9]\d{0,5})$/.test(node.source ?? ""))
          throw Error("Non-decimal integer");
        if (
          typeof node.value === "string" &&
          (/[\uD800-\uDFFF]/u.test(node.value) ||
            !printable(node.value) ||
            (node.type === "PLAIN" && /^\d{4}-\d\d-\d\d(?:$|[Tt ])/u.test(node.value)))
        )
          throw Error("Invalid text or implicit date");
      }
    },
    Pair(_key, pair) {
      if (!isScalar(pair.key) || typeof pair.key.value !== "string" || pair.key.value === "<<")
        throw Error("Invalid key");
      if (
        ["tolerance", "maxAmount", "maxGross", "expires", "windowStart", "windowEnd"].includes(
          pair.key.value,
        ) &&
        (!isScalar(pair.value) ||
          (pair.value.type !== "QUOTE_DOUBLE" && pair.value.type !== "QUOTE_SINGLE"))
      )
        throw Error("Quote money and dates");
    },
  });
  return doc.toJS({ maxAliasCount: 0 });
}

function compatible(source: Source) {
  const columns = [...source.keys, source.measure];
  if (source.date) columns.push(source.date);
  if (source.category) columns.push(source.category);
  if (
    source.group === source.decimal ||
    columns.length > 512 ||
    columns.length !== new Set(columns).size
  )
    return false;
  if (!source.windowStart) return true;
  const start = parseInstant(source.windowStart),
    end = parseInstant(source.windowEnd);
  return start !== undefined && end !== undefined && start < end;
}

export function parseContract(data: Uint8Array): Contract | undefined {
  if (!data.length || data.length > MAX_CONTRACT_BYTES) return;
  try {
    const value = yaml(new TextDecoder("utf-8", { fatal: true }).decode(data));
    if (!matches(value)) return;
    const { a, b } = value.sources;
    if (
      a.file === b.file ||
      a.keys.length !== b.keys.length ||
      !!a.date !== !!b.date ||
      !!a.category !== !!b.category ||
      !!a.windowStart !== !!b.windowStart ||
      !compatible(a) ||
      !compatible(b)
    )
      return;
    const amounts = [
      value.tolerance,
      ...value.limits.map((l) => l.maxGross),
      ...value.exceptions.map((e) => e.maxAmount),
    ];
    if (
      amounts.some((amount) => (amount.split(".")[1]?.length ?? 0) > value.scale) ||
      new Set(value.limits.map((l) => l.cause)).size !== value.limits.length
    )
      return;
    // Never silently discard posting-only rules under aggregate grain.
    if (value.grain === "aggregate" && (a.windowStart || /[1-9]/.test(value.tolerance))) return;
    return value;
  } catch {
    // YAML exceptions can include the original input text.
    return;
  }
}

export function ledgerOptions(contract: Contract): LedgerOptions {
  const { a, b } = contract.sources;
  const rules = contract.normalize ?? [];
  return {
    grain: contract.grain ?? "posting",
    tolerance: contract.tolerance,
    normalize: {
      trim: rules.includes("trim"),
      nfc: rules.includes("nfc"),
      asciiCase: rules.includes("ascii_fold"),
      leadingZeros: rules.includes("strip_zeros"),
    },
    ...(a.windowStart &&
      a.windowEnd &&
      b.windowStart &&
      b.windowEnd && {
        windows: {
          a: { start: a.windowStart, end: a.windowEnd },
          b: { start: b.windowStart, end: b.windowEnd },
        },
      }),
  };
}
