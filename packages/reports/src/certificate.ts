import { ENGINE_VERSION, type Ledger, type PreparedTables } from "@gaptrace/engine";
import { requireVisibleMeasure, type Mask } from "./masking.js";
import schema from "../../../schemas/certificate-v1.schema.json";

const units = new RegExp(schema.$defs.units.pattern);
const causes = new Set(schema.$defs.entry.properties.cause.enum);
const allowed = schema.$defs.side.properties;
const maxRow = schema.$defs.row.maximum;
type Prepared = Extract<PreparedTables, { status: "READY" }>;
type Binding = { a: string; b: string; contract: string; mode: "file" | "adhoc" };

function requireValid(condition: boolean) {
  if (!condition) throw Error("Incomplete certificate");
}

// Guard the internal projection before publishing it. This accepts only the
// current engine's run, never certificate JSON or a user-submitted ledger.
function checkAssignments(input: Prepared, ledger: Ledger) {
  requireValid(
    input.status === "READY" &&
      ledger.status === "READY" &&
      Number.isInteger(input.scale) &&
      input.scale >= 0 &&
      input.scale <= schema.properties.scale.maximum &&
      input.a.mapping.keys.length === input.b.mapping.keys.length &&
      ledger.scale === input.scale &&
      ledger.gap === input.gap &&
      ledger.entries.length > 0 &&
      ledger.entries.length <= schema.properties.entries.maxItems,
  );
  for (const side of ["a", "b"] as const) {
    const { rows, sum, headers, mapping, delimiter, format } = input[side];
    const positions = [...mapping.keys, mapping.measure];
    requireValid(
      allowed.delimiter.enum.includes(delimiter) &&
        allowed.decimal.enum.includes(format.decimal) &&
        allowed.group.enum.includes(format.group) &&
        format.decimal !== format.group &&
        mapping.keys.length > 0 &&
        positions.every(
          (n) =>
            Number.isInteger(n) &&
            n >= 1 &&
            n <= headers.length &&
            n <= schema.$defs.column.maximum,
        ) &&
        new Set(positions).size === positions.length &&
        typeof sum === "bigint" &&
        units.test(String(sum)),
    );
    requireValid(
      rows.length > 0 &&
        rows.length <= maxRow &&
        rows.length === ledger[side].assignment.length &&
        sum === ledger[side].sum,
    );
  }

  const count = { a: 0, b: 0 };
  const sums = { a: 0n, b: 0n };
  let previousA = 0;
  let previousB = 0;
  let net = 0n;
  let gross = 0n;
  for (const [index, entry] of ledger.entries.entries()) {
    const a = entry.a[0] ?? maxRow + 1;
    const b = entry.b[0] ?? maxRow + 1;
    requireValid(
      causes.has(entry.cause) &&
        entry.a.length + entry.b.length > 0 &&
        (a > previousA || (a === previousA && b > previousB)),
    );
    previousA = a;
    previousB = b;
    let delta = 0n;
    for (const side of ["a", "b"] as const) {
      let last = 0;
      for (const id of entry[side]) {
        const row = input[side].rows[id - 1];
        if (
          !Number.isInteger(id) ||
          !row ||
          row.row !== id ||
          id <= last ||
          ledger[side].assignment[id - 1] !== index + 1
        )
          throw Error("Invalid certificate row");
        last = id;
        count[side]++;
        sums[side] += row.units;
        delta += side === "a" ? -row.units : row.units;
      }
    }
    requireValid(delta === entry.delta && units.test(String(delta)));
    net += delta;
    gross += delta < 0n ? -delta : delta;
  }
  // Strict lists prevent duplicates within an entry. The reverse assignment
  // prevents reuse across entries, including for zero-valued rows.
  requireValid(
    count.a === input.a.rows.length &&
      count.b === input.b.rows.length &&
      sums.a === ledger.a.sum &&
      sums.b === ledger.b.sum &&
      net === ledger.gap &&
      net === ledger.b.sum - ledger.a.sum &&
      gross === ledger.gross &&
      units.test(String(net)) &&
      units.test(String(gross)),
  );
}

export function renderCertificate(
  input: Prepared,
  ledger: Ledger,
  hashes: Binding,
  mask?: Mask,
): string {
  requireVisibleMeasure(mask);
  checkAssignments(input, ledger);
  requireValid(schema.properties.mode.enum.includes(hashes.mode));
  requireValid(new RegExp(schema.properties.engine.pattern).test(ENGINE_VERSION));
  for (const digest of [hashes.a, hashes.b, hashes.contract])
    requireValid(typeof digest === "string" && /^[0-9a-f]{64}$/.test(digest));

  // Fixed, ASCII-sorted field lists at every depth. No spreads from inputs,
  // mappings, warnings or supporting evidence into the transport document.
  function profile(side: "a" | "b") {
    const { format, delimiter, mapping, rows, sum } = input[side];
    return {
      assignment: [...ledger[side].assignment],
      count: rows.length,
      decimal: format.decimal,
      delimiter,
      group: format.group,
      hash: hashes[side],
      keys: [...mapping.keys],
      measure: mapping.measure,
      sum: String(sum),
    };
  }
  const document = {
    a: profile("a"),
    b: profile("b"),
    contractHash: hashes.contract,
    engine: ENGINE_VERSION,
    entries: ledger.entries.map(({ a, b, cause, delta }) => ({
      a: [...a],
      b: [...b],
      cause,
      delta: String(delta),
    })),
    gap: String(ledger.gap),
    gross: String(ledger.gross),
    mode: hashes.mode,
    scale: input.scale,
    version: 1,
  };
  const text = `${JSON.stringify(document)}\n`;
  // Every field of the closed v1 projection is ASCII.
  requireValid(text.length <= 128 * 1024 * 1024);
  return text;
}
