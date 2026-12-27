import {
  type Delimiter,
  MAX_SOURCE_BYTES,
  parseTable,
  type Table,
  type TableIssue,
} from "@gaptrace/engine";

export type InputResult =
  | { status: "READY"; bytes: Uint8Array; table: Table }
  | { status: "INCONCLUSIVE"; issue: TableIssue | { code: "invalid_source" | "invalid_unicode" } };

/** Shared by the future worker and CLI. Only explicit input, no I/O or guessing. */
export function readInput(source: Uint8Array | string, delimiter: Delimiter): InputResult {
  if (typeof source !== "string" && !(source instanceof Uint8Array))
    return { status: "INCONCLUSIVE", issue: { code: "invalid_source" } };
  if (source.length > MAX_SOURCE_BYTES)
    return { status: "INCONCLUSIVE", issue: { code: "source_too_large" } };
  // TextEncoder would silently replace a lone surrogate with U+FFFD.
  if (typeof source === "string" && /[\uD800-\uDFFF]/u.test(source))
    return { status: "INCONCLUSIVE", issue: { code: "invalid_unicode" } };
  let bytes: Uint8Array;
  try {
    bytes = typeof source === "string" ? new TextEncoder().encode(source) : new Uint8Array(source);
  } catch {
    // The sender may have already transferred the backing buffer to a worker.
    return { status: "INCONCLUSIVE", issue: { code: "invalid_source" } };
  }
  // Only the parser consumes a BOM at byte zero. Never strip one from a field.
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const parsed = parseTable(bytes, delimiter, (field) => decoder.decode(field));
  return parsed.status === "READY" ? { ...parsed, bytes } : parsed;
}
