import { applyDates } from "./dates.js";
import type { Periods } from "./instant.js";
import type { ColumnMapping, PreparedRow } from "./mapping.js";
import type { Finding } from "./postings.js";

type Side = "a" | "b";
type Rows = Record<Side, readonly PreparedRow[]>;
type Maps = Record<Side, ColumnMapping>;

function sideOf({ entry }: Finding) {
  if (entry.cause === "only_a") return "a";
  if (entry.cause === "only_b") return "b";
  return undefined;
}

function categories(findings: Finding[], rows: Rows, maps: Maps) {
  const position = { a: maps.a.category, b: maps.b.category };
  if (!position.a || !position.b) return;
  type Counts = { total: number; support: number };
  const groups = { a: new Map<string, Counts>(), b: new Map<string, Counts>() };
  let complete = true;
  let control = false;
  const value = (side: Side, id: number) =>
    rows[side][id - 1]?.cells[(position[side] as number) - 1] ?? "";

  // Count every occurrence, including paired records, copies and quarantined rows.
  // Only unique one-sided postings can supply independent support.
  for (const finding of findings) {
    const unique = !finding.notes.includes("repeated_key");
    if (unique && finding.entry.cause === "matched") control = true;
    for (const side of ["a", "b"] as const) {
      for (const id of finding.entry[side]) {
        const category = value(side, id);
        if (!category.trim()) {
          complete = false;
          continue;
        }
        const counts = groups[side].get(category) ?? { total: 0, support: 0 };
        counts.total++;
        if (unique && sideOf(finding) === side) counts.support++;
        groups[side].set(category, counts);
      }
    }
  }

  return (finding: Finding, side: Side) => {
    const category = value(side, finding.entry[side][0] as number);
    const group = groups[side].get(category);
    if (!group || groups[side === "a" ? "b" : "a"].has(category)) return undefined;
    const { support, total } = group;
    return { support, strong: complete && control && support >= 3 && total === support };
  };
}

/** Freeze both signals before assigning any money. A strong absence pattern
 * competing with an exclusive edge prevents either interpretation winning. */
export function applyContext(findings: Finding[], rows: Rows, maps: Maps, periods?: Periods) {
  if (!(maps.a.date && maps.b.date) && !(maps.a.category && maps.b.category)) return;
  const categoryFor = categories(findings, rows, maps);
  const { cutoff, comparable } = applyDates(findings, rows, maps, periods);
  for (const finding of findings) {
    const side = sideOf(finding);
    if (!side) continue;
    const category = categoryFor?.(finding, side);
    const { entry, notes } = finding;
    if (cutoff && category?.strong) {
      notes.push("cutoff_hint", "category_hint", "context_conflict");
    } else if (category?.strong && comparable) {
      finding.entry = { ...entry, cause: "category_filter" };
    } else {
      if (category) notes.push("category_hint");
      if (cutoff) finding.entry = { ...entry, cause: "date_cutoff" };
    }
    if (category) finding.entry = { ...finding.entry, categorySupport: category.support };
  }
}
