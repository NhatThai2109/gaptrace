import { parseArgs } from "node:util";
import type { Delimiter, LedgerOptions, ReportingWindow, Table } from "@gaptrace/engine";
import type { Format } from "@gaptrace/reports";
import type { Fields } from "../../shared/compare.js";

const runUsage = "Usage: gaptrace run A.csv B.csv --key COLUMN --measure COLUMN [options]";
export const usage = `${runUsage}
       gaptrace check CONTRACT.yml [--as-of YYYY-MM-DD] [--certificate NEW_FILE]
       gaptrace --help | --version

Columns use exact header names in both files. Use --key-b or --measure-b to override B.
  --delimiter-a comma|tab     --delimiter-b comma|tab   (.tsv defaults to tab)
  --decimal-a auto|dot|comma  --decimal-b auto|dot|comma
  --grain posting|aggregate   --trim  --nfc  --ascii-case  --leading-zeros
  --date COLUMN  --category COLUMN  [--date-b COLUMN] [--category-b COLUMN]
  --tolerance DECIMAL         Posting grain only
  --window-a START/END --window-b START/END   Posting grain with --date
  --format json|markdown|csv|certificate  --out NEW_FILE
  --contract FILE             Certificate only. Hash exact bytes, no policy evaluation.

For run and check, repeat --mask HEADER to hide columns by exact name.
Same names and mapped counterparts on both sides are linked. Unknown headers
and masked amounts stop output with exit 3. Counts and file hashes can identify data.

For run, only default JSON can go to stdout. Other formats require --out.
Markdown and CSV include unmasked keys. Unsigned certificates contain amounts and row
positions. Keep them private. Exit 0 means output was produced, even with
differences. Exit 3 means inconclusive.

Check reads the two named files beside the contract. Exceptions require a UTC
--as-of date. Policy JSON goes to stdout. Exits are PASS 0, FAIL 1,
PASS_WITH_EXCEPTIONS 2 and INCONCLUSIVE 3. An optional certificate records
the complete comparison, including differences on FAIL.`;

export class Rejection extends Error {}

const value = { type: "string" } as const;
const flag = { type: "boolean" } as const;
const options = {
  mask: { ...value, multiple: true } as const,
  key: value,
  measure: value,
  "key-b": value,
  "measure-b": value,
  date: value,
  category: value,
  "date-b": value,
  "category-b": value,
  "delimiter-a": value,
  "delimiter-b": value,
  "decimal-a": value,
  "decimal-b": value,
  grain: value,
  trim: flag,
  nfc: flag,
  "ascii-case": flag,
  "leading-zeros": flag,
  tolerance: value,
  "window-a": value,
  "window-b": value,
  format: value,
  contract: value,
  out: value,
};

function invalid(): never {
  throw new Rejection(`invalid_arguments\n${runUsage}\nSee gaptrace --help for options.`);
}
function windowOf(text: string): ReportingWindow {
  const parts = text.split("/");
  const [start, end] = parts;
  if (!start || !end || parts.length !== 2) return invalid();
  return { start, end };
}
type Side = "a" | "b";
export function argumentsForRun(args: string[]) {
  if (args[0] !== "run") return invalid();
  const parsed = (() => {
    try {
      return parseArgs({
        args: args.slice(1),
        options,
        allowPositionals: true,
        tokens: true,
        strict: true,
      });
    } catch {
      return invalid();
    }
  })();
  const seen = new Set<string>();
  for (const token of parsed.tokens) {
    if (token.kind !== "option") continue;
    if ((token.name !== "mask" && seen.has(token.name)) || token.value === "") return invalid();
    seen.add(token.name);
  }
  const { values: v, positionals } = parsed;
  const [a, b] = positionals;
  const grain = v.grain ?? "posting";
  const format = v.format ?? "json";
  if (
    !a ||
    !b ||
    positionals.length !== 2 ||
    !v.key ||
    !v.measure ||
    (!v.date && v["date-b"]) ||
    (!v.category && v["category-b"]) ||
    (grain !== "posting" && grain !== "aggregate") ||
    (grain === "aggregate" && v.tolerance !== undefined) ||
    (format !== "json" && format !== "markdown" && format !== "csv" && format !== "certificate") ||
    (v.contract !== undefined && format !== "certificate") ||
    (format !== "json" && !v.out)
  )
    return invalid();
  const wa = v["window-a"],
    wb = v["window-b"];
  if ((wa || wb) && (!wa || !wb || !v.date || grain !== "posting")) return invalid();
  const choices: LedgerOptions = {
    grain,
    normalize: {
      trim: !!v.trim,
      nfc: !!v.nfc,
      asciiCase: !!v["ascii-case"],
      leadingZeros: !!v["leading-zeros"],
    },
    tolerance: v.tolerance ?? "0",
    ...(wa && wb ? { windows: { a: windowOf(wa), b: windowOf(wb) } } : {}),
  };
  function source(side: Side, path: string) {
    const delimiter = v[`delimiter-${side}`] ?? (/\.tsv$/i.test(path) ? "tab" : "comma");
    const decimal = v[`decimal-${side}`] ?? "auto";
    if (
      (delimiter !== "comma" && delimiter !== "tab") ||
      (decimal !== "auto" && decimal !== "comma" && decimal !== "dot")
    )
      return invalid();
    const numberFormat: Fields["format"] = decimal;
    function fields(table: Table): Fields {
      function position(name: "key" | "measure" | "date" | "category") {
        const header = (side === "b" ? v[`${name}-b`] : undefined) ?? v[name];
        if (!header) return 0;
        const column = table.headers.indexOf(header) + 1;
        if (!column)
          throw new Rejection(
            `missing_column · file ${side.toUpperCase()} · ${name}. Check the exact header and delimiter.`,
          );
        return column;
      }
      return {
        key: position("key"),
        measure: position("measure"),
        date: position("date"),
        category: position("category"),
        format: numberFormat,
      };
    }
    return { path, delimiter: delimiter as Delimiter, fields };
  }
  return {
    a: source("a", a),
    b: source("b", b),
    choices,
    hidden: v.mask ?? [],
    format: format as Format | "certificate",
    out: v.out,
    contract: v.contract,
  };
}
