import { parseAmount, validScale } from "./amount.js";
import {
  validMapping,
  type MappingIssue,
  type PreparedRow,
  type PreparedTable,
  type PreparedTables,
} from "./mapping.js";
import { trimPadding } from "./table.js";

import { applyContext } from "./context.js";
import { readPeriods } from "./instant.js";
import { applyTolerance, parseTolerance } from "./rounding.js";
import { applyFactors } from "./factor.js";
import { groupKeys, validOptions, type LedgerOptions } from "./identity.js";
import { assignGroup, type Entry, type Cause, type Finding, type Note } from "./postings.js";
export type LedgerCause = Cause;
export type LedgerEntry = Entry;

export type LedgerWarning =
  { code: Note; entry: number } | { code: "offsetting_entries" | "zero_gross_differences" };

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
  /** Effective inclusive tolerance, in the same scaled units as delta. */
  readonly toleranceUnits: bigint;
  readonly unresolvedCount: number;
  readonly repeatedCount: number;
  readonly collisionCount: number;
  /** Item-level gross cannot be inferred from grouped totals. */
  readonly itemGross: bigint | null;
}

export type LedgerResult =
  | Ledger
  | {
      status: "INCONCLUSIVE";
      issues: readonly (
        | MappingIssue
        | { code: "invalid_prepared_input" | "invalid_tolerance" | "invalid_windows" }
      )[];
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
    for (const cell of cells) if (typeof cell !== "string") return undefined;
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

function absolute(value: bigint): bigint {
  return value < 0n ? -value : value;
}

/** Use individual postings and unmodified keys until the caller opts into another comparison. */
export function buildLedger(input: PreparedTables, options: LedgerOptions = {}): LedgerResult {
  if (input?.status === "INCONCLUSIVE") return input;
  if (input?.status !== "READY" || !validScale(input.scale)) return invalidInput();
  if (!validOptions(options))
    return { status: "INCONCLUSIVE", issues: [{ code: "invalid_options" }] };
  const tolerance = parseTolerance(options.tolerance, input.scale);
  if (tolerance === undefined)
    return { status: "INCONCLUSIVE", issues: [{ code: "invalid_tolerance" }] };
  const a = orderedRows(input.a, input.scale);
  const b = orderedRows(input.b, input.scale);
  if (!a || !b || input.a.mapping.keys.length !== input.b.mapping.keys.length)
    return invalidInput();

  const findings: Finding[] = [];
  const aggregate = options.grain === "aggregate";
  const maps = { a: input.a.mapping, b: input.b.mapping };
  const periods = readPeriods(options.windows);
  if (options.windows !== undefined && (!periods || !maps.a.date || !maps.b.date))
    return { status: "INCONCLUSIVE", issues: [{ code: "invalid_windows" }] };
  let repeatedCount = 0;
  let collisionCount = 0;
  for (const group of groupKeys(a, b, options.normalize ?? {})) {
    if (group.repeated) repeatedCount++;
    if (group.collision) collisionCount++;
    assignGroup(group, maps, aggregate, findings);
  }

  const toleranceUnits = aggregate ? 0n : tolerance;
  if (!aggregate) {
    applyFactors(findings, a, b);
    applyTolerance(findings, toleranceUnits);
    applyContext(findings, { a, b }, maps, periods);
  }

  // Canonical assignment numbers follow the first A row, then B-only entries.
  // A duplicate's copyOf is deliberately excluded from membership and totals.
  const first = (ids: readonly number[]) => ids[0] ?? Number.MAX_SAFE_INTEGER;
  findings.sort(({ entry: x }, { entry: y }) => first(x.a) - first(y.a) || first(x.b) - first(y.b));
  const assignment = {
    a: new Array<number>(a.length).fill(0),
    b: new Array<number>(b.length).fill(0),
  };
  const entries: LedgerEntry[] = [];
  const warnings: LedgerWarning[] = [];
  let gap = 0n;
  let gross = 0n;
  let located = 0n;
  let explained = 0n;
  let unresolvedCount = 0;
  let hasDifferences = false;
  for (const { entry, notes } of findings) {
    const id = entries.push(entry);
    for (const side of ["a", "b"] as const) {
      for (const ref of entry[side]) {
        if (assignment[side][ref - 1] !== 0) return invalidInput();
        assignment[side][ref - 1] = id;
      }
    }
    for (const code of notes) warnings.push({ code, entry: id });
    const { delta, cause } = entry;
    gap += delta;
    const magnitude = absolute(delta);
    gross += magnitude;
    if (cause === "unexplained") unresolvedCount++;
    else if (cause !== "matched") located += magnitude;
    if (
      cause === "duplicate" ||
      cause === "key_format" ||
      cause === "sign" ||
      cause === "factor" ||
      cause === "category_filter" ||
      cause === "date_cutoff" ||
      cause === "rounding"
    )
      explained += magnitude;
    hasDifferences ||= cause !== "matched";
  }
  if (assignment.a.includes(0) || assignment.b.includes(0)) return invalidInput();
  if (gap !== input.gap || gap !== input.b.sum - input.a.sum) return invalidInput();
  if (gross > absolute(gap)) warnings.push({ code: "offsetting_entries" });
  if (gross === 0n && hasDifferences) warnings.push({ code: "zero_gross_differences" });

  return {
    status: "READY",
    scale: input.scale,
    a: { sum: input.a.sum, assignment: assignment.a },
    b: { sum: input.b.sum, assignment: assignment.b },
    entries,
    warnings,
    gap,
    gross,
    located,
    explained,
    toleranceUnits,
    repeatedCount,
    collisionCount,
    itemGross: aggregate || unresolvedCount ? null : gross,
    unresolvedCount,
  };
}
