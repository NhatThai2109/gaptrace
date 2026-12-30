import { readAmount } from "./amount.js";
import { type Table, trimPadding } from "./table.js";

export interface ColumnProfile {
  readonly column: number;
  readonly populated: number;
  readonly distinct: number;
  /** Cells valid in at least one supported format, before column-level checks. */
  readonly numeric: number;
}

export interface ColumnSuggestions {
  readonly key: number | null;
  readonly measure: number | null;
  readonly columns: readonly ColumnProfile[];
}

function profile(table: Table, index: number): ColumnProfile {
  const values = new Set<string>();
  let populated = 0;
  let numeric = 0;
  for (const { cells } of table.rows) {
    const value = cells[index];
    if (value === undefined || trimPadding(value) === "") continue;
    populated++;
    values.add(value);
    if (
      typeof readAmount(value, { decimal: "dot", group: "comma" }) !== "string" ||
      typeof readAmount(value, { decimal: "comma", group: "dot" }) !== "string"
    )
      numeric++;
  }
  return { column: index + 1, populated, distinct: values.size, numeric };
}

// Abstain on equally plausible choices, including ambiguous all-numeric tables.
function uniqueBest(scores: number[]): number | null {
  const best = Math.max(0, ...scores);
  if (best === 0 || scores.indexOf(best) !== scores.lastIndexOf(best)) return null;
  return scores.indexOf(best) + 1;
}

/** One column at a time bounds the distinct-value set to at most one table height. */
export function suggestColumns(table: Table): ColumnSuggestions {
  const count = table.rows.length;
  const columns = table.headers.map((_, i) => profile(table, i));
  const roles = table.headers.map((header) => {
    const name = trimPadding(header).toLowerCase().replace(/[_-]/g, " ");
    if (/(^| )(id|key|code|sku|mã)( |$)/.test(name)) return "key";
    if (/(^| )(amount|total|value|price|balance|tiền)( |$)/.test(name)) return "measure";
    return null;
  });
  // A bad cell in a named column calls for review, never a silent fallback to notes or quantity.
  const hasKey = roles.includes("key");
  const hasMeasure = roles.includes("measure");
  const key = uniqueBest(
    columns.map((column, i) => {
      if (column.populated !== count) return 0;
      const unique = column.distinct === count;
      if (hasKey) {
        if (roles[i] !== "key") return 0;
        return unique ? 2 : 1;
      }
      return !roles[i] && unique && column.numeric !== count ? 1 : 0;
    }),
  );
  const measure = uniqueBest(
    columns.map((column, i) => {
      if (column.numeric !== count) return 0;
      if (hasMeasure) return roles[i] === "measure" ? 1 : 0;
      return key !== null && !roles[i] ? 1 : 0;
    }),
  );
  return { columns, key, measure };
}
