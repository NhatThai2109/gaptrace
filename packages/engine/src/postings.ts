import type { KeyGroup } from "./identity.js";
import type { ColumnMapping, PreparedRow } from "./mapping.js";
import { isSignPair } from "./sign.js";

type Side = "a" | "b";
type Group = KeyGroup<PreparedRow>;
type Maps = Record<Side, ColumnMapping>;
export type Cause =
  | "matched"
  | "duplicate"
  | "key_format"
  | "sign"
  | "factor"
  | "rounding"
  | "category_filter"
  | "date_cutoff"
  | "changed"
  | "only_a"
  | "only_b"
  | "unexplained";
export type Note =
  | "repeated_key"
  | "key_collision"
  | "metadata_mismatch"
  | "key_format"
  | "within_key_offset"
  | "factor_hint"
  | "within_tolerance"
  | "category_hint"
  | "context_conflict"
  | "cutoff_hint"
  | "window_mismatch"
  | "date_unverified"
  | "shift_hint"
  | "ambiguous_copy";

export interface FactorEvidence {
  /** Positive reduced B/A. A hint alone carries no money. */
  readonly numerator: bigint;
  readonly denominator: bigint;
  readonly support: number;
  readonly varied: boolean;
}

export interface Entry {
  readonly a: readonly number[];
  readonly b: readonly number[];
  readonly cause: Cause;
  readonly delta: bigint;
  readonly factor?: FactorEvidence;
  /** Independent one-sided keys in a category absent from the opposite file. */
  readonly categorySupport?: number;
  /** Signed event time B minus A and number of compared nonzero shifts. */
  readonly shift?: { readonly offsetNs: bigint; readonly support: number };
  /** Supporting evidence only. The paired row belongs exclusively to its own entry. */
  readonly copyOf?: { side: Side; row: number };
}
export type Finding = { entry: Entry; notes: Note[] };

function meta(row: PreparedRow, map: ColumnMapping) {
  return [
    map.date ? row.cells[map.date - 1] : null,
    map.category ? row.cells[map.category - 1] : null,
  ];
}
function signature(row: PreparedRow, map: ColumnMapping) {
  return JSON.stringify([row.key, row.units.toString(), ...meta(row, map)]);
}

// Do not use locale collation or UTF-16 code unit order to pick the common record.
function compareText(a: string, b: string) {
  if (a === b) return 0;
  let at = 0;
  while (at < a.length && at < b.length) {
    const x = a.codePointAt(at) as number;
    const y = b.codePointAt(at) as number;
    if (x !== y) return x - y;
    at += x > 0xffff ? 2 : 1;
  }
  return a.length - b.length;
}
function compareCells(a: PreparedRow, b: PreparedRow) {
  for (const [i, cell] of a.cells.entries()) {
    const order = compareText(cell, b.cells[i] as string);
    if (order) return order;
  }
  return 0;
}
function order(a: PreparedRow, b: PreparedRow) {
  return compareCells(a, b) || a.row - b.row;
}

function sum(rows: PreparedRow[]) {
  return rows.reduce((total, row) => total + row.units, 0n);
}
function sameMultiset(
  a: PreparedRow[],
  b: PreparedRow[],
  key: (row: PreparedRow, side: Side) => string,
) {
  if (a.length !== b.length) return false;
  const counts = new Map<string, number>();
  for (const row of a) {
    const k = key(row, "a");
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  for (const row of b) {
    const k = key(row, "b");
    const count = counts.get(k);
    if (!count) return false;
    counts.set(k, count - 1);
  }
  return true;
}

function refs(rows: PreparedRow[]) {
  return rows.map((row) => row.row).sort((a, b) => a - b);
}

export function assignGroup(group: Group, maps: Maps, aggregate: boolean, output: Finding[]) {
  const { a, b } = group;
  function emit(
    left: PreparedRow[],
    right: PreparedRow[],
    cause: Cause,
    notes: Note[] = [],
    copyOf?: Entry["copyOf"],
  ) {
    if (group.repeated) notes.unshift("repeated_key");
    output.push({
      entry: {
        a: refs(left),
        b: refs(right),
        cause,
        delta: sum(right) - sum(left),
        ...(copyOf && { copyOf }),
      },
      notes,
    });
  }
  if (group.collision) return emit(a, b, "unexplained", ["key_collision"]);
  const firstA = a[0],
    firstB = b[0];
  const formatted = Boolean(firstA && firstB && firstA.key.some((k, i) => k !== firstB.key[i]));

  // A single pair and an aggregate both compare totals. Aggregate equality also
  // requires the same multiset of amounts and mapped evidence.
  if (aggregate || !group.repeated) {
    if (!firstA || !firstB) {
      // An absent side contributes zero. A cancelling group can have that
      // same total without the same signed postings.
      if (aggregate && group.repeated && sum(a) === sum(b))
        return emit(a, b, "unexplained", ["within_key_offset"]);
      return emit(a, b, firstA ? "only_a" : "only_b");
    }
    const notes: Note[] = [];
    if (formatted) notes.push("key_format");
    const changed = sum(a) !== sum(b);
    const offsets = !changed && group.repeated && !sameMultiset(a, b, (r) => r.units.toString());
    if (offsets) notes.push("within_key_offset");
    const hasMeta = maps.a.date || maps.b.date || maps.a.category || maps.b.category;
    const mismatch =
      hasMeta &&
      !sameMultiset(a, b, (r, side) =>
        JSON.stringify([
          ...(changed || offsets ? [] : [r.units.toString()]),
          ...meta(r, maps[side]),
        ]),
      );
    if (mismatch) notes.push("metadata_mismatch");
    if (changed) return emit(a, b, isSignPair(group, aggregate) ? "sign" : "changed", notes);
    if (offsets || mismatch) return emit(a, b, "unexplained", notes);
    return emit(a, b, formatted ? "key_format" : "matched", notes);
  }

  // Match raw signatures first. Amounts never resolve collisions or pair
  // differently formatted repeated IDs.
  type Bucket = Record<Side, PreparedRow[]>;
  const buckets = new Map<string, Bucket>();
  for (const side of ["a", "b"] as const) {
    for (const row of group[side]) {
      const id = signature(row, maps[side]);
      let bucket = buckets.get(id);
      if (!bucket) {
        bucket = { a: [], b: [] };
        buckets.set(id, bucket);
      }
      bucket[side].push(row);
    }
  }
  const rest: Bucket = { a: [], b: [] };
  let ambiguous = false;
  for (const bucket of buckets.values()) {
    const count = Math.min(bucket.a.length, bucket.b.length);
    if (count) {
      bucket.a.sort(order);
      bucket.b.sort(order);
      for (let i = 0; i < count; i++) {
        emit([bucket.a[i] as PreparedRow], [bucket.b[i] as PreparedRow], "matched");
      }
    }
    for (const side of ["a", "b"] as const) {
      const rows = bucket[side];
      if (rows.length === count) continue;
      const first = rows[0] as PreparedRow;
      // A single mapped signature with several full tuples cannot establish
      // which record was the surplus, even if some tuples are identical.
      const copy = count > 0 && compareCells(first, rows[rows.length - 1] as PreparedRow) === 0;
      if (count && !copy) ambiguous = true;
      for (const row of rows.slice(count)) {
        if (copy)
          emit(side === "a" ? [row] : [], side === "b" ? [row] : [], "duplicate", [], {
            side,
            row: first.row,
          });
        else rest[side].push(row);
      }
    }
  }
  const remaining = rest.a.length + rest.b.length;
  if (!remaining) return;
  if (remaining === 1 && !ambiguous)
    return emit(rest.a, rest.b, rest.a.length ? "only_a" : "only_b");
  const notes: Note[] = [];
  if (ambiguous) notes.push("ambiguous_copy");
  if (formatted) notes.push("key_format");
  emit(rest.a, rest.b, "unexplained", notes);
}
