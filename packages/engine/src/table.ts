export type Delimiter = "comma" | "tab";

export interface TableRow {
  /** One-based data record number, independent of physical newlines. */
  readonly row: number;
  readonly cells: readonly string[];
}

export interface Table {
  readonly delimiter: Delimiter;
  readonly headers: readonly string[];
  readonly rows: readonly TableRow[];
}

type FieldError =
  | "field_too_large"
  | "invalid_utf8"
  | "nul"
  | "unterminated_quote"
  | "stray_quote"
  | "after_quote"
  | "bare_cr";

type RecordError =
  | FieldError
  | "empty_source"
  | "no_data"
  | "empty_header"
  | "duplicate_header"
  | "blank_record"
  | "ragged_record"
  | "too_many_columns"
  | "too_many_rows";

export type TableIssue =
  | { code: "source_too_large" | "invalid_delimiter" | "invalid_unicode" }
  | { code: RecordError; row: number; column: number };

export type TableResult =
  { status: "READY"; table: Table } | { status: "INCONCLUSIVE"; issue: TableIssue };

const MIB = 1024 * 1024;
export const MAX_SOURCE_BYTES = 64 * MIB;
const MAX_COLUMNS = 512;
const MAX_ROWS = 200_000;
const QUOTE = 34;
const CR = 13;
const LF = 10;

// Validation only. Keep the original header and key strings in the table.
export function trimPadding(value: string): string {
  let start = 0;
  let end = value.length;
  while (value[start] === " " || value[start] === "\t") start++;
  while (end > start && (value[end - 1] === " " || value[end - 1] === "\t")) end--;
  return value.slice(start, end);
}

// Delimiters, quotes and line endings are ASCII, never UTF-8 continuation bytes.
// Keep the original buffer intact and count payload bytes after quote unescaping.
function readField(
  bytes: Uint8Array,
  offset: number,
  separator: number,
  decode: (field: Uint8Array) => string,
): { value: string; next: number; more: boolean } | FieldError {
  const quoted = bytes[offset] === QUOTE;
  const start = quoted ? offset + 1 : offset;
  let end = start;
  let escapes = 0;
  while (end < bytes.length) {
    const byte = bytes[end];
    if (byte === 0) return "nul";
    if (byte === QUOTE) {
      if (!quoted) return "stray_quote";
      if (bytes[end + 1] !== QUOTE) break;
      end++;
      escapes++;
    } else if (!quoted && (byte === separator || byte === LF || byte === CR)) {
      break;
    }
    end++;
    if (end - start - escapes > MIB) return "field_too_large";
  }
  if (quoted && end === bytes.length) return "unterminated_quote";
  let next = quoted ? end + 1 : end;
  const terminator = bytes[next];
  if (terminator === CR) {
    if (bytes[next + 1] !== LF) return "bare_cr";
    next += 2;
  } else if (terminator === LF || terminator === separator) {
    next++;
  } else if (next < bytes.length) {
    return terminator === 0 ? "nul" : "after_quote";
  }

  let text: string;
  try {
    text = decode(bytes.subarray(start, end));
  } catch {
    return "invalid_utf8";
  }
  return {
    value: escapes ? text.replaceAll('""', '"') : text,
    next,
    more: terminator === separator,
  };
}

/** The host supplies a strict UTF-8 decoder that preserves all BOM characters. */
export function parseTable(
  bytes: Uint8Array,
  delimiter: Delimiter,
  decode: (field: Uint8Array) => string,
): TableResult {
  if (bytes.length > MAX_SOURCE_BYTES)
    return { status: "INCONCLUSIVE", issue: { code: "source_too_large" } };
  if (delimiter !== "comma" && delimiter !== "tab")
    return { status: "INCONCLUSIVE", issue: { code: "invalid_delimiter" } };
  const separator = delimiter === "comma" ? 44 : 9;
  const headers: string[] = [];
  const names = new Set<string>();
  const rows: TableRow[] = [];
  let pos = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  let row = 0;
  const fail = (code: RecordError, column: number): TableResult => ({
    status: "INCONCLUSIVE",
    issue: { code, row, column },
  });
  if (pos === bytes.length) return fail("empty_source", 1);
  while (pos < bytes.length) {
    if (row > MAX_ROWS) return fail("too_many_rows", 1);
    if (bytes[pos] === LF || (bytes[pos] === CR && bytes[pos + 1] === LF))
      return fail("blank_record", 1);

    const cells = row === 0 ? headers : [];
    for (let column = 1; ; column++) {
      if (column > MAX_COLUMNS) return fail("too_many_columns", column);
      if (row > 0 && column > headers.length) return fail("ragged_record", column);
      const field = readField(bytes, pos, separator, decode);
      if (typeof field === "string") return fail(field, column);
      if (row === 0) {
        const name = trimPadding(field.value);
        if (!name) return fail("empty_header", column);
        if (names.has(name)) return fail("duplicate_header", column);
        names.add(name);
      }
      cells.push(field.value);
      pos = field.next;
      // A trailing separator opens a final field even at EOF.
      if (!field.more) break;
    }
    if (cells.length < headers.length) return fail("ragged_record", cells.length + 1);
    if (row > 0) rows.push({ row, cells });
    row++;
  }
  if (rows.length === 0) return fail("no_data", 1);
  return { status: "READY", table: { delimiter, headers, rows } };
}
