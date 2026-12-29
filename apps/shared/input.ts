import {
  type Delimiter,
  MAX_SOURCE_BYTES,
  parseTable,
  type Table,
  type TableIssue,
} from "@gaptrace/engine";

export type InputResult =
  | ParsedSource
  | { status: "INCONCLUSIVE"; issue: TableIssue | { code: "invalid_source" | "invalid_unicode" } };

export async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// The table and its original byte snapshot stay together across remapping.
// Consumers can save a copy but cannot mutate the bytes used for the digest.
class ParsedSource {
  readonly status = "READY";
  readonly #original: Uint8Array<ArrayBuffer>;
  readonly table: Table;
  readonly #fromText: boolean;
  get fromText() {
    return this.#fromText;
  }

  constructor(table: Table, bytes: Uint8Array<ArrayBuffer>, fromText: boolean) {
    this.table = table;
    this.#fromText = fromText;
    this.#original = bytes;
  }
  get bytes() {
    return this.#original.slice();
  }
  digest() {
    return sha256(this.#original);
  }
}

export type AcceptedSource = Extract<InputResult, { status: "READY" }>;

/** Shared by the worker and CLI. Only explicit input, no I/O or guessing. */
export function readInput(source: Uint8Array | string, delimiter: Delimiter): InputResult {
  if (typeof source !== "string" && !(source instanceof Uint8Array))
    return { status: "INCONCLUSIVE", issue: { code: "invalid_source" } };
  if (source.length > MAX_SOURCE_BYTES)
    return { status: "INCONCLUSIVE", issue: { code: "source_too_large" } };
  // TextEncoder would silently replace a lone surrogate with U+FFFD.
  if (typeof source === "string" && /[\uD800-\uDFFF]/u.test(source))
    return { status: "INCONCLUSIVE", issue: { code: "invalid_unicode" } };
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = typeof source === "string" ? new TextEncoder().encode(source) : new Uint8Array(source);
  } catch {
    // The sender may have already transferred the backing buffer to a worker.
    return { status: "INCONCLUSIVE", issue: { code: "invalid_source" } };
  }
  // Only the parser consumes a BOM at byte zero. Never strip one from a field.
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const parsed = parseTable(bytes, delimiter, (field) => decoder.decode(field));
  return parsed.status === "READY"
    ? new ParsedSource(parsed.table, bytes, typeof source === "string")
    : parsed;
}
