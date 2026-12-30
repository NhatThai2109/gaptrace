import { instant, type Period, type Periods } from "./instant.js";
import type { ColumnMapping, PreparedRow } from "./mapping.js";
import type { Finding } from "./postings.js";

type Side = "a" | "b";
type Rows = Record<Side, readonly PreparedRow[]>;
type Maps = Record<Side, ColumnMapping>;

function inside(t: bigint, p: Period) {
  return t >= p.start && t < p.end;
}

function times(rows: readonly PreparedRow[], position: number, period?: Period) {
  let first: bigint | undefined;
  let last: bigint | undefined;
  const invalid = new Set<number>();
  const values = rows.map((row) => {
    const t = instant(row.cells[position - 1]);
    if (t === undefined || (period && !inside(t, period))) invalid.add(row.row);
    if (t !== undefined) {
      if (first === undefined || t < first) first = t;
      if (last === undefined || t > last) last = t;
    }
    return t;
  });
  return { values, first, last, invalid, valid: invalid.size === 0 };
}

type Times = Record<Side, ReturnType<typeof times>>;

function shifts(findings: Finding[], rows: Rows, maps: Maps, dates: Times) {
  const changed: { finding: Finding; offsetNs: bigint; sameCategory: boolean }[] = [];
  for (const finding of findings) {
    const { entry, notes } = finding;
    if (!notes.includes("metadata_mismatch") || notes.includes("repeated_key")) continue;
    const [a] = entry.a;
    const [b] = entry.b;
    if (!a || !b) continue;
    const start = dates.a.values[a - 1];
    const end = dates.b.values[b - 1];
    if (start === undefined || end === undefined || start === end) continue;
    const category = (side: Side, id: number) => {
      const pos = maps[side].category;
      return pos ? rows[side][id - 1]?.cells[pos - 1] : null;
    };
    changed.push({
      finding,
      offsetNs: end - start,
      sameCategory: category("a", a) === category("b", b),
    });
  }

  const support = changed.length;
  const uniform = support >= 3 && changed.every((c) => c.offsetNs === changed[0]?.offsetNs);
  for (const { finding, offsetNs, sameCategory } of changed) {
    const { entry, notes } = finding;
    const shift = { offsetNs, support };
    if (!uniform) notes.push("shift_hint");
    // A shift cannot account for a different amount or a category mismatch.
    const cause =
      uniform && sameCategory && entry.delta === 0n
        ? notes.includes("key_format")
          ? "key_format"
          : "date_cutoff"
        : entry.cause;
    finding.entry = { ...entry, cause, shift };
  }
}

/** Each one-sided posting must pass the same test before any edge is attributed. */
export function applyDates(findings: Finding[], rows: Rows, maps: Maps, periods?: Periods) {
  if (!maps.a.date || !maps.b.date) return { cutoff: false, comparable: true };
  const dates = {
    a: times(rows.a, maps.a.date, periods?.a),
    b: times(rows.b, maps.b.date, periods?.b),
  };
  shifts(findings, rows, maps, dates);

  const edges: Finding[] = [];
  let supported = Boolean(periods && dates.a.valid && dates.b.valid);
  for (const finding of findings) {
    const { entry, notes } = finding;
    if (entry.cause !== "only_a" && entry.cause !== "only_b") {
      // Grouped remainders and surplus copies are still one-sided. They
      // cannot satisfy the unique-key requirement for a global cutoff.
      if (periods && (!entry.a.length || !entry.b.length)) {
        supported = false;
        notes.push("date_unverified");
      } else if (
        periods &&
        (entry.a.some((id) => dates.a.invalid.has(id)) ||
          entry.b.some((id) => dates.b.invalid.has(id)))
      ) {
        // Equality across sources says nothing about coverage by either period.
        notes.push("window_mismatch");
      }
      continue;
    }
    const side = entry.cause === "only_a" ? "a" : "b";
    const other = side === "a" ? "b" : "a";
    const t = dates[side].values[(entry[side][0] as number) - 1];
    const { first, last } = dates[other];
    if (t === undefined || notes.includes("repeated_key")) {
      supported = false;
      notes.push("date_unverified");
    } else if (periods) {
      if (inside(t, periods[side]) && !inside(t, periods[other])) edges.push(finding);
      else {
        supported = false;
        notes.push("window_mismatch");
      }
    } else if (first !== undefined && last !== undefined && (t < first || t > last)) {
      edges.push(finding);
    }
  }
  if (!supported) for (const finding of edges) finding.notes.push("cutoff_hint");
  // Equal periods are compared by instant, even if the declared offsets differ.
  const comparable =
    !periods ||
    (dates.a.valid &&
      dates.b.valid &&
      periods.a.start === periods.b.start &&
      periods.a.end === periods.b.end);
  return { cutoff: supported, comparable };
}
