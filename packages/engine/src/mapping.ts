import {
  type AmountColumn,
  type AmountColumnOptions,
  type AmountIssue,
  parseAmountColumns,
} from "./amount-columns.js";
import type { AmountFormat } from "./amount.js";
import { type Table, type TableRow, trimPadding } from "./table.js";

type Side = "a" | "b";

/** One-based positions, consistent with the source columns in the certificate. */
export interface ColumnMapping {
  readonly keys: readonly number[];
  readonly measure: number;
  readonly date?: number;
  readonly category?: number;
}

export interface PreparedRow extends TableRow {
  readonly key: readonly string[];
  readonly units: bigint;
}

export interface PreparedTable extends Table {
  readonly mapping: ColumnMapping;
  readonly format: AmountFormat;
  readonly sum: bigint;
  readonly rows: readonly PreparedRow[];
}

export type MappingIssue =
  | { code: "key_arity" | "invalid_scale" | "invalid_options" }
  | { code: "invalid_mapping"; side: Side }
  | { code: "missing_key"; side: Side; row: number; column: number }
  | (Extract<AmountIssue, { side: Side }> & { column: number });

export type PreparedTables =
  | { status: "READY"; scale: number; a: PreparedTable; b: PreparedTable; gap: bigint }
  | { status: "INCONCLUSIVE"; issues: MappingIssue[] };

export function validMapping(mapping: ColumnMapping, width: number): boolean {
  if (!Array.isArray(mapping?.keys) || !mapping.keys.length || mapping.keys.length >= width)
    return false;
  const positions = [...mapping.keys, mapping.measure];
  if (mapping.date !== undefined) positions.push(mapping.date);
  if (mapping.category !== undefined) positions.push(mapping.category);
  return (
    positions.every((n) => Number.isInteger(n) && n >= 1 && n <= width) &&
    new Set(positions).size === positions.length
  );
}

function measures(
  source: Table,
  mapping: ColumnMapping,
  side: Side,
  issues: MappingIssue[],
): string[] {
  // Do not drop records with bad keys. B02 needs the original row positions.
  return source.rows.map(({ row, cells }) => {
    for (const column of mapping.keys) {
      if (!trimPadding(cells[column - 1] ?? ""))
        issues.push({ code: "missing_key", side, row, column });
    }
    return cells[mapping.measure - 1] ?? "";
  });
}

function prepare(source: Table, mapping: ColumnMapping, amounts: AmountColumn): PreparedTable {
  const { keys, measure, date, category } = mapping;
  return {
    delimiter: source.delimiter,
    headers: [...source.headers],
    mapping: {
      keys: [...keys],
      measure,
      ...(date === undefined ? {} : { date }),
      ...(category === undefined ? {} : { category }),
    },
    format: amounts.format,
    sum: amounts.sum,
    rows: source.rows.map(({ row, cells }, i) => {
      const units = amounts.units[i];
      if (units === undefined) throw new Error("Amount column lost a source row");
      return { row, cells: [...cells], key: keys.map((column) => cells[column - 1] ?? ""), units };
    }),
  };
}

/** Only confirmed mappings enter this step. Suggested columns are never applied implicitly. */
export function prepareTables(
  a: Table,
  b: Table,
  mappings: { readonly a: ColumnMapping; readonly b: ColumnMapping },
  options: AmountColumnOptions = {},
): PreparedTables {
  if (
    !mappings ||
    typeof mappings !== "object" ||
    Array.isArray(mappings) ||
    !options ||
    typeof options !== "object" ||
    Array.isArray(options)
  ) {
    return { status: "INCONCLUSIVE", issues: [{ code: "invalid_options" }] };
  }
  const issues: MappingIssue[] = [];
  if (!validMapping(mappings.a, a.headers.length))
    issues.push({ code: "invalid_mapping", side: "a" });
  if (!validMapping(mappings.b, b.headers.length))
    issues.push({ code: "invalid_mapping", side: "b" });
  if (issues.length) return { status: "INCONCLUSIVE", issues };
  if (mappings.a.keys.length !== mappings.b.keys.length)
    return { status: "INCONCLUSIVE", issues: [{ code: "key_arity" }] };

  const amounts = parseAmountColumns(
    measures(a, mappings.a, "a", issues),
    measures(b, mappings.b, "b", issues),
    options,
  );
  if (amounts.status === "INCONCLUSIVE") {
    for (const issue of amounts.issues) {
      issues.push("side" in issue ? { ...issue, column: mappings[issue.side].measure } : issue);
    }
    return { status: "INCONCLUSIVE", issues };
  }
  if (issues.length) return { status: "INCONCLUSIVE", issues };
  return {
    status: "READY",
    scale: amounts.scale,
    gap: amounts.gap,
    a: prepare(a, mappings.a, amounts.a),
    b: prepare(b, mappings.b, amounts.b),
  };
}
