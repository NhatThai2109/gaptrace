import type { LedgerOptions } from "./identity.js";
import { buildLedger, type Ledger } from "./ledger.js";
import { prepareTables, type PreparedTable, type PreparedTables } from "./mapping.js";
import type { TableRow } from "./table.js";

type Side = "a" | "b";
type Target = {
  readonly side: Side;
  readonly entry: number;
  readonly row: number;
  readonly before: bigint;
};

export type Repair = Target &
  (
    | { readonly kind: "duplicate"; readonly after: null; readonly copyOf: number }
    | { readonly kind: "sign"; readonly after: bigint }
    | {
        readonly kind: "factor";
        readonly after: bigint;
        readonly numerator: bigint;
        readonly denominator: bigint;
      }
  );

export interface RepairTotals {
  readonly a: bigint;
  readonly b: bigint;
  readonly gap: bigint;
}

export interface RepairMeasurement extends RepairTotals {
  readonly status: "TESTED";
  readonly gross: bigint;
  readonly grouped: boolean;
  readonly rows: Readonly<Record<Side, number>>;
  readonly differences: number;
  readonly matchedWithWarnings: number;
  readonly unresolved: number;
}

type Refusal = {
  status: "INCONCLUSIVE";
  reason:
    | "invalid_input"
    | "empty_selection"
    | "unknown_repair"
    | "overlap"
    | "rerun_failed"
    | "prediction_mismatch";
};
export interface RepairPreview {
  readonly status: "PREDICTED";
  readonly prediction: RepairTotals;
  rerun(): RepairMeasurement | Refusal;
}

export interface RepairPlan {
  readonly status: "READY";
  readonly repairs: readonly Repair[];
  predict(selected: readonly Repair[]): RepairPreview | Refusal;
}

/** A fractional minor unit has no representation at the confirmed scale. */
export function convertUnitsExactly(units: bigint, numerator: bigint, denominator: bigint) {
  if (numerator <= 0n || denominator <= 0n) return;
  const product = units * numerator;
  return product % denominator === 0n ? product / denominator : undefined;
}

function snapshot(table: PreparedTable) {
  const { keys, measure, date, category } = table.mapping;
  const rows = new Array<TableRow>(table.rows.length);
  for (const { row, cells } of table.rows) rows[row - 1] = { row, cells: [...cells] };
  return {
    headers: [...table.headers],
    delimiter: table.delimiter,
    rows,
    mapping: { keys: [...keys], measure, ...(date && { date }), ...(category && { category }) },
    format: { decimal: table.format.decimal, group: table.format.group },
  };
}
type Snapshot = ReturnType<typeof snapshot>;

function proposals(ledger: Ledger, side: Side, source: PreparedTable): Repair[] {
  const repairs: Repair[] = [];
  // Resolve by original logical number even for a permuted prepared array.
  for (const { row, units: before } of source.rows) {
    const entry = ledger[side].assignment[row - 1];
    const finding = entry && ledger.entries[entry - 1];
    if (!entry || !finding || finding[side].length !== 1) continue;
    const target = { side, entry, row, before };
    const { cause, copyOf, factor } = finding;
    if (cause === "duplicate" && copyOf?.side === side) {
      repairs.push({ ...target, kind: "duplicate", after: null, copyOf: copyOf.row });
    } else if (cause === "sign") {
      repairs.push({ ...target, kind: "sign", after: -before });
    } else if (cause === "factor" && factor) {
      // Evidence stores B/A. Editing B uses its reciprocal.
      const numerator = side === "b" ? factor.denominator : factor.numerator;
      const denominator = side === "b" ? factor.numerator : factor.denominator;
      const after = convertUnitsExactly(before, numerator, denominator);
      if (after !== undefined)
        repairs.push({ ...target, kind: "factor", after, numerator, denominator });
    }
  }
  return repairs.sort((x, y) => x.row - y.row);
}

function literal(units: bigint, scale: number, decimal: "dot" | "comma") {
  const digits = (units < 0n ? -units : units).toString().padStart(scale + 1, "0");
  const point = digits.length - scale;
  return (
    (units < 0n ? "-" : "") +
    digits.slice(0, point) +
    (scale ? (decimal === "dot" ? "." : ",") + digits.slice(point) : "")
  );
}

function apply(table: Snapshot, edits: ReadonlyMap<number, Repair>, scale: number) {
  const rows: TableRow[] = [];
  for (const record of table.rows) {
    const edit = edits.get(record.row);
    if (edit?.after === null) continue;
    const cells = [...record.cells];
    if (edit) cells[table.mapping.measure - 1] = literal(edit.after, scale, table.format.decimal);
    rows.push({ row: rows.length + 1, cells });
  }
  return { ...table, rows };
}

function measure(
  a: Snapshot,
  b: Snapshot,
  scale: number,
  options: LedgerOptions,
  prediction: RepairTotals,
): RepairMeasurement | Refusal {
  // Reparse the edited cells and derive all sums, row IDs and matches afresh.
  const copy = prepareTables(
    a,
    b,
    { a: a.mapping, b: b.mapping },
    { a: a.format, b: b.format, scale },
  );
  const next = buildLedger(copy, options);
  if (next.status !== "READY") return { status: "INCONCLUSIVE", reason: "rerun_failed" };
  if (next.gap !== prediction.gap || next.a.sum !== prediction.a || next.b.sum !== prediction.b)
    return { status: "INCONCLUSIVE", reason: "prediction_mismatch" };
  // The worksheet also queues matched entries with notes. A single entry
  // may carry multiple warnings, independently of its monetary difference.
  const warnedMatches = new Set<number>();
  for (const warning of next.warnings) {
    if ("entry" in warning && next.entries[warning.entry - 1]?.cause === "matched")
      warnedMatches.add(warning.entry);
  }
  return {
    status: "TESTED",
    a: next.a.sum,
    b: next.b.sum,
    gap: next.gap,
    gross: next.gross,
    rows: { a: next.a.assignment.length, b: next.b.assignment.length },
    grouped: next.itemGross === null,
    differences: next.entries.reduce((n, e) => n + Number(e.cause !== "matched"), 0),
    matchedWithWarnings: warnedMatches.size,
    unresolved: next.unresolvedCount,
  };
}

/** The host retires the entire plan on a new comparison. Only handles from
 * this snapshot can be selected. A caller cannot supply edits or a ledger. */
export function planRepairs(
  input: PreparedTables,
  options: LedgerOptions = {},
  side: Side,
): RepairPlan | Refusal {
  const ledger = buildLedger(input, options);
  if (input?.status !== "READY" || ledger.status !== "READY" || (side !== "a" && side !== "b"))
    return { status: "INCONCLUSIVE", reason: "invalid_input" };
  const repairs = Object.freeze(proposals(ledger, side, input[side]).map((e) => Object.freeze(e)));
  const available = new Set<Repair>(repairs);
  const { scale } = ledger;
  const original = { a: ledger.a.sum, b: ledger.b.sum, gap: ledger.gap };
  const a = snapshot(input.a);
  const b = snapshot(input.b);
  // Capture effective values, including non-enumerable properties on typed inputs.
  const { normalize, windows } = options;
  const settings: LedgerOptions = {
    grain: options.grain ?? "posting",
    tolerance: options.tolerance ?? "0",
    normalize: {
      trim: normalize?.trim ?? false,
      nfc: normalize?.nfc ?? false,
      asciiCase: normalize?.asciiCase ?? false,
      leadingZeros: normalize?.leadingZeros ?? false,
    },
    ...(windows && {
      windows: {
        a: { start: windows.a.start, end: windows.a.end },
        b: { start: windows.b.start, end: windows.b.end },
      },
    }),
  };
  return {
    status: "READY",
    repairs,
    predict(selected) {
      if (!Array.isArray(selected) || !selected.length)
        return { status: "INCONCLUSIVE", reason: "empty_selection" };
      const edits = new Map<number, Repair>();
      let change = 0n;
      for (const edit of selected) {
        if (!available.has(edit)) return { status: "INCONCLUSIVE", reason: "unknown_repair" };
        if (edits.has(edit.row)) return { status: "INCONCLUSIVE", reason: "overlap" };
        edits.set(edit.row, edit);
        const { before, after }: Repair = edit;
        change += (after ?? 0n) - before;
      }
      const prediction = Object.freeze({
        ...original,
        [side]: original[side] + change,
        gap: original.gap + (side === "b" ? change : -change),
      });
      return {
        status: "PREDICTED",
        prediction,
        rerun() {
          const left = side === "a" ? apply(a, edits, scale) : a;
          const right = side === "b" ? apply(b, edits, scale) : b;
          return measure(left, right, scale, settings, prediction);
        },
      };
    },
  };
}
