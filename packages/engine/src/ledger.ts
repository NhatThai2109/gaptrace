import { parseAmount, validScale } from "./amount.js";
import {
  validMapping,
  type MappingIssue,
  type PreparedRow,
  type PreparedTable,
  type PreparedTables,
} from "./mapping.js";
import { trimPadding } from "./table.js";

export type LedgerCause = "matched" | "changed" | "only_a" | "only_b" | "unexplained";

export interface LedgerEntry {
  /** Ascending logical record numbers on each side, starting at one. */
  readonly a: readonly number[];
  readonly b: readonly number[];
  readonly cause: LedgerCause;
  readonly delta: bigint;
}

export type LedgerWarning =
  | { code: "repeated_key" | "metadata_mismatch"; entry: number }
  | { code: "offsetting_entries" | "zero_gross_differences" };

export interface LedgerSide {
  readonly sum: bigint;
  /** assignment[row - 1] is a one-based entry number. */
  readonly assignment: readonly number[];
}

export interface Ledger {
  readonly status: "READY";
  readonly scale: number;
  readonly a: LedgerSide;
  readonly b: LedgerSide;
  readonly entries: readonly LedgerEntry[];
  readonly warnings: readonly LedgerWarning[];
  readonly gap: bigint;
  /** Sum of absolute entry deltas at this grouping, not per-item exposure. */
  readonly gross: bigint;
  readonly located: bigint;
  readonly explained: bigint;
  readonly unresolvedCount: number;
}

export type LedgerResult =
  | Ledger
  | {
      status: "INCONCLUSIVE";
      issues: readonly (MappingIssue | { code: "invalid_prepared_input" })[];
    };

function invalidInput(): LedgerResult {
  return { status: "INCONCLUSIVE", issues: [{ code: "invalid_prepared_input" }] };
}

// Reuse B03's confirmed positions and format. A stale measure selection
// or a duplicated zero-valued row can pass a sum check alone.
function orderedRows(table: PreparedTable, scale: number): PreparedRow[] | undefined {
  if (!Array.isArray(table?.rows) || !Array.isArray(table.headers)) return undefined;
  const count = table.rows.length;
  if (!count || !validMapping(table.mapping, table.headers.length)) return undefined;
  const keys = table.mapping.keys;
  const ordered = new Array<PreparedRow>(count);
  let sum = 0n;
  for (const record of table.rows) {
    if (!record || typeof record.units !== "bigint") return undefined;
    const { row, key, cells } = record;
    if (!Number.isInteger(row) || row < 1 || row > count || ordered[row - 1]) return undefined;
    if (
      !Array.isArray(key) ||
      key.length !== keys.length ||
      !Array.isArray(cells) ||
      cells.length !== table.headers.length
    )
      return undefined;
    for (const [i, position] of keys.entries()) {
      const value = key[i];
      if (typeof value !== "string" || !trimPadding(value) || value !== cells[position - 1])
        return undefined;
    }
    const raw = cells[table.mapping.measure - 1];
    if (typeof raw !== "string") return undefined;
    const amount = parseAmount(raw, table.format, scale);
    if (!amount.ok || amount.units !== record.units) return undefined;
    ordered[row - 1] = record;
    sum += record.units;
  }
  return sum === table.sum ? ordered : undefined;
}

interface Group {
  id: number;
  a: number[];
  b: number[];
  delta: bigint;
}

// Scanning A in record order, then B, creates exactly the certificate order:
// first A reference, then first B reference for groups absent from A.
function assign(
  rows: readonly PreparedRow[],
  side: "a" | "b",
  groups: Map<string, Group>,
): number[] {
  const assignment: number[] = [];
  for (const row of rows) {
    // JSON arrays frame the string components without delimiter collisions.
    const tuple = JSON.stringify(row.key);
    let group = groups.get(tuple);
    if (!group) {
      group = { id: groups.size + 1, a: [], b: [], delta: 0n };
      groups.set(tuple, group);
    }
    group[side].push(row.row);
    group.delta += side === "a" ? -row.units : row.units;
    assignment.push(group.id);
  }
  return assignment;
}

function metadataDiffers(
  input: Extract<PreparedTables, { status: "READY" }>,
  a: PreparedRow,
  b: PreparedRow,
): boolean {
  for (const field of ["date", "category"] as const) {
    const left = input.a.mapping[field];
    const right = input.b.mapping[field];
    if (left === undefined || right === undefined) {
      if (left !== right) return true;
    } else if (a.cells[left - 1] !== b.cells[right - 1]) return true;
  }
  return false;
}

function absolute(value: bigint): bigint {
  return value < 0n ? -value : value;
}

/** Partition confirmed B03 rows by exact raw key. No normalization or cause inference. */
export function buildLedger(input: PreparedTables): LedgerResult {
  if (input?.status === "INCONCLUSIVE") return input;
  if (input?.status !== "READY" || !validScale(input.scale)) return invalidInput();
  const a = orderedRows(input.a, input.scale);
  const b = orderedRows(input.b, input.scale);
  if (!a || !b || input.a.mapping.keys.length !== input.b.mapping.keys.length)
    return invalidInput();

  const groups = new Map<string, Group>();
  const assignmentA = assign(a, "a", groups);
  const assignmentB = assign(b, "b", groups);
  const entries: LedgerEntry[] = [];
  const warnings: LedgerWarning[] = [];
  let gap = 0n;
  let gross = 0n;
  let located = 0n;
  let unresolvedCount = 0;
  let hasDifferences = false;

  for (const group of groups.values()) {
    const { id, delta } = group;
    const left = group.a[0];
    const right = group.b[0];
    let cause: LedgerCause;
    if (group.a.length > 1 || group.b.length > 1) {
      // Until copy evidence is available, keep every reference in one group.
      cause = "unexplained";
      warnings.push({ code: "repeated_key", entry: id });
    } else if (left === undefined) cause = "only_b";
    else if (right === undefined) cause = "only_a";
    else {
      const rowA = a[left - 1];
      const rowB = b[right - 1];
      if (!rowA || !rowB) return invalidInput();
      const mismatch = metadataDiffers(input, rowA, rowB);
      if (mismatch) warnings.push({ code: "metadata_mismatch", entry: id });
      cause = delta !== 0n ? "changed" : mismatch ? "unexplained" : "matched";
    }

    entries.push({ a: group.a, b: group.b, cause, delta });
    gap += delta;
    const magnitude = absolute(delta);
    gross += magnitude;
    if (cause === "unexplained") unresolvedCount++;
    else if (cause !== "matched") located += magnitude;
    hasDifferences ||= cause !== "matched";
  }

  if (gap !== input.gap || gap !== input.b.sum - input.a.sum) return invalidInput();
  if (gross > absolute(gap)) warnings.push({ code: "offsetting_entries" });
  if (gross === 0n && hasDifferences) warnings.push({ code: "zero_gross_differences" });

  return {
    status: "READY",
    scale: input.scale,
    a: { sum: input.a.sum, assignment: assignmentA },
    b: { sum: input.b.sum, assignment: assignmentB },
    entries,
    warnings,
    gap,
    gross,
    located,
    // Changed and one-sided rows locate differences without explaining them.
    explained: 0n,
    unresolvedCount,
  };
}
