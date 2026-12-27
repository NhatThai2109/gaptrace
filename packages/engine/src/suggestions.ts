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
  const keys: number[] = [];
  const measures: number[] = [];
  for (const [i, column] of columns.entries()) {
    const name = trimPadding(table.headers[i] ?? "")
      .toLowerCase()
      .replace(/[_-]/g, " ");
    const id = /(^| )(id|key|code|sku|mã)( |$)/.test(name);
    const money = /(^| )(amount|total|value|price|balance|tiền)( |$)/.test(name);
    const complete = column.populated === count;
    const unique = column.distinct === count;
    const numeric = column.numeric === count;
    // A repeated posting ID is useful evidence. A unique notes field must not outrank it.
    let keyScore = 0;
    if (complete && id) keyScore = unique ? 3 : 2;
    else if (complete && unique && !numeric && !money) keyScore = 1;
    keys.push(keyScore);
    measures.push(!id && numeric ? (money ? 2 : 1) : 0);
  }
  const key = uniqueBest(keys);
  const measure = uniqueBest(measures);
  return { columns, key, measure: key === null && !measures.includes(2) ? null : measure };
}
