import { ENGINE_VERSION, type Ledger, type PreparedTables } from "@gaptrace/engine";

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
      ledger.scale === input.scale &&
      ledger.gap === input.gap &&
      ledger.entries.length > 0 &&
      ledger.entries.length <= 400_000,
  );
  for (const side of ["a", "b"] as const) {
    const { rows, sum } = input[side];
    requireValid(
      rows.length > 0 &&
        rows.length <= 200_000 &&
        rows.length === ledger[side].assignment.length &&
        sum === ledger[side].sum,
    );
  }

  const count = { a: 0, b: 0 };
  let previousA = 0;
  let previousB = 0;
  let net = 0n;
  let gross = 0n;
  for (const [index, entry] of ledger.entries.entries()) {
    const a = entry.a[0] ?? 200_001;
    const b = entry.b[0] ?? 200_001;
    requireValid(
      entry.a.length + entry.b.length > 0 && (a > previousA || (a === previousA && b > previousB)),
    );
    previousA = a;
    previousB = b;
    let delta = 0n;
    for (const side of ["a", "b"] as const) {
      let last = 0;
      for (const id of entry[side]) {
        const row = input[side].rows[id - 1];
        if (!row || row.row !== id || id <= last || ledger[side].assignment[id - 1] !== index + 1)
          throw Error("Invalid certificate row");
        last = id;
        count[side]++;
        delta += side === "a" ? -row.units : row.units;
      }
    }
    requireValid(delta === entry.delta);
    net += delta;
    gross += delta < 0n ? -delta : delta;
  }
  // Strict lists prevent duplicates within an entry. The reverse assignment
  // prevents reuse across entries, including for zero-valued rows.
  requireValid(
    count.a === input.a.rows.length &&
      count.b === input.b.rows.length &&
      net === ledger.gap &&
      net === ledger.b.sum - ledger.a.sum &&
      gross === ledger.gross,
  );
}

export function renderCertificate(input: Prepared, ledger: Ledger, hashes: Binding): string {
  checkAssignments(input, ledger);
  for (const digest of [hashes.a, hashes.b, hashes.contract])
    requireValid(/^[0-9a-f]{64}$/.test(digest));

  // Fixed, ASCII-sorted field lists at every depth. No spreads from inputs,
  // mappings, warnings or supporting evidence into the transport document.
  function profile(side: "a" | "b") {
    const { format, delimiter, mapping, rows, sum } = input[side];
    return {
      assignment: ledger[side].assignment,
      count: rows.length,
      decimal: format.decimal,
      delimiter,
      group: format.group,
      hash: hashes[side],
      keys: mapping.keys,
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
      a,
      b,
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
