import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { buildLedger, prepareTables, type LedgerOptions } from "@gaptrace/engine";
import { expect, test } from "vitest";
import { readInput } from "../apps/shared/input.js";

const local = { start: "2026-11-01T00:00:00+07:00", end: "2026-12-01T00:00:00+07:00" };
const utc = { start: "2026-11-01T00:00:00Z", end: "2026-12-01T00:00:00Z" };
const windows = { a: local, b: utc };
const early = "2026-10-31T17:00:00Z";
const late = "2026-11-30T17:00:00Z";
const middle = "2026-11-16T10:00:00Z";
const map = { keys: [1], date: 2, measure: 3 };
function table(csv: string) {
  const result = readInput(csv, "comma");
  assert.equal(result.status, "READY");
  return result.table;
}
function run(a: string, b: string, options: LedgerOptions = {}) {
  const input = prepareTables(table(a), table(b), { a: map, b: map });
  const result = buildLedger(input, options);
  assert.equal(result.status, "READY");
  return result;
}
const fixture = (name: string) => readFileSync(`fixtures/understand/cutoff/${name}.csv`, "utf8");
const header = "id,date,amount\n";
const reverse = (csv: string) => header + csv.trim().split("\n").slice(1).reverse().join("\n");

test("A17 raw November edges are notes, declarations explain exactly 80 and 50", () => {
  const a = fixture("a");
  const b = fixture("b");
  const raw = run(a, b);
  expect(raw.warnings).toContainEqual({ code: "cutoff_hint", entry: 1 });
  expect(raw.warnings).toContainEqual({ code: "cutoff_hint", entry: 4 });
  expect(raw).toMatchObject({ gap: -3000n, gross: 13000n, explained: 0n, located: 13000n });
  const result = run(a, b, { windows });
  expect(result).toMatchObject({
    entries: [
      { cause: "date_cutoff", delta: -8000n, a: [1], b: [] },
      { cause: "matched", delta: 0n },
      { cause: "matched", delta: 0n },
      { cause: "date_cutoff", delta: 5000n, a: [], b: [3] },
    ],
    a: raw.a,
    b: raw.b,
    gap: -3000n,
    gross: 13000n,
    explained: 13000n,
    located: 13000n,
    warnings: [{ code: "offsetting_entries" }],
  });
  const mirror = run(reverse(b), reverse(a), { windows: { a: utc, b: local } });
  expect(mirror).toMatchObject({ gap: 3000n, gross: 13000n, explained: 13000n });
  expect(mirror.entries.filter((e) => e.cause === "date_cutoff").map((e) => e.delta)).toEqual([
    -5000n,
    8000n,
  ]);
});

test("a late arrival inside both windows vetoes cutoff for the entire candidate set", () => {
  const a = `${header}x,${early},8\ny,${middle},2`;
  const b = `${header}z,${late},10`;
  const ledger = run(a, b, { windows });
  expect(ledger).toMatchObject({ gap: 0n, gross: 20n, located: 20n, explained: 0n });
  expect(ledger.entries.map((e) => e.cause)).toEqual(["only_a", "only_a", "only_b"]);
  expect(ledger.warnings).toContainEqual({ code: "window_mismatch", entry: 2 });
  expect(ledger.warnings).toContainEqual({ code: "cutoff_hint", entry: 1 });
  expect(
    run(`${header}x,${middle},2\ny,${late},10`, b, { windows: { a: utc, b: utc } }).explained,
  ).toBe(0n);
});

test("R01 a one-sided group cannot disappear from the global cutoff check", () => {
  const b = `${header}y,${late},3`;
  for (const at of [middle, early]) {
    const a = `${header}x,${at},1\nx,${at},2`;
    for (const [ledger, edge, cause] of [
      [run(a, b, { windows }), 2, "only_b"],
      [run(b, reverse(a), { windows: { a: utc, b: local } }), 1, "only_a"],
    ] as const) {
      expect(ledger).toMatchObject({ gap: 0n, gross: 6n, located: 3n, explained: 0n, unresolvedCount: 1 });
      expect(ledger.entries[edge - 1]?.cause).toBe(cause);
      expect(ledger.warnings).toContainEqual({ code: "cutoff_hint", entry: edge });
      expect(ledger.warnings).toContainEqual({ code: "date_unverified", entry: 3 - edge });
    }
  }
  // An isolated surplus is still a non-unique one-sided posting.
  const x = `x,${middle},1`;
  const copy = run(`${header}${x}\n${x}`, `${b}\n${x}`, { windows });
  expect(copy.entries.map((e) => e.cause)).toEqual(["matched", "duplicate", "only_b"]);
  expect(copy.explained).toBe(1n);
});

test("inclusive start, exclusive end, explicit offsets and fractions keep exact zero-net edges", () => {
  const b = `${header}y,${late},9`;
  for (const at of [early, "2026-11-01T06:59:59.999999999+07:00"]) {
    const ledger = run(`${header}x,${at},9`, b, { windows });
    expect(ledger).toMatchObject({ gap: 0n, gross: 18n, located: 18n, explained: 18n });
    expect(ledger.warnings).toContainEqual({ code: "offsetting_entries" });
  }
  for (const at of [late, utc.start, "2026-10-31T16:59:59.999999999Z", utc.end]) {
    expect(run(`${header}x,${at},9`, b, { windows }).explained).toBe(0n);
  }
});

test("R01 matching records outside their own window still need review", () => {
  for (const time of [late, utc.end, "invalid"]) {
    const csv = `${header}x,${time},10`;
    const result = run(csv, csv, { windows });
    expect(result).toMatchObject({
      gap: 0n, gross: 0n, explained: 0n, entries: [{ cause: "matched" }],
      warnings: [{ code: "window_mismatch", entry: 1 }],
    });
    expect(run(csv, csv).warnings).toEqual([]);
  }
  const valid = `${header}x,${middle},10`;
  expect(run(valid, valid, { windows }).warnings).toEqual([]);
});

test("incomplete event times or contradictory records cannot support a reporting period", () => {
  for (const at of [
    "",
    "2026-11-01",
    "2026-11-01T00:00:00",
    "2026-11-01T00:00:00-00:00",
    "2026-02-29T00:00:00Z",
    "2026-10-31T17:00:00+24:00",
    "2026-11-01T00:00:60Z",
    utc.end,
  ]) {
    const common = `\nc,${at},3`;
    const ledger = run(`${header}x,${early},8${common}`, `${header}y,${late},9${common}`, {
      windows,
    });
    expect(ledger.explained, at).toBe(0n);
    expect(ledger.gross).toBe(17n);
  }
});

test("malformed or partial declarations fail explicitly, including missing event mappings", () => {
  const a = table(fixture("a"));
  const b = table(fixture("b"));
  const input = prepareTables(a, b, { a: map, b: map });
  for (const value of [
    null,
    [],
    { a: local },
    { ...windows, c: utc },
    ...[
      utc.end,
      "2026-11-31T00:00:00Z",
      "2026-11-01T24:00:00Z",
      "2026-11-01T00:00:00Z\n",
      "2026-11-01T00:00:00",
      "2026-11-01T00:00:00-00:00",
      "2026-11-01T00:00:00+07:60",
      "2026-11-01T00:00:00.1234567891Z",
      "2026-12-02T00:00:00Z",
    ].map((start) => ({ a: local, b: { start, end: utc.end } })),
  ]) {
    expect(buildLedger(input, { windows: value } as LedgerOptions)).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ code: "invalid_windows" }],
    });
  }
  expect(
    buildLedger(prepareTables(a, b, { a: map, b: { keys: [1], measure: 3 } }), { windows }),
  ).toEqual({
    status: "INCONCLUSIVE",
    issues: [{ code: "invalid_windows" }],
  });
});

const left = `${header}x,2024-02-29T20:00:00Z,10\ny,2024-02-29T21:00:00Z,11\nz,2024-02-29T22:00:00Z,12`;
const right = `${header}x,2024-03-01T03:00:00Z,10\ny,2024-03-01T04:00:00Z,11\nz,2024-03-01T05:00:00Z,12`;
test("A18 shifts retain even zero amounts, sign reverses on swap across a leap day", () => {
  for (const [a, b, offsetNs] of [
    [left, right, 25200000000000n],
    [reverse(right), left, -25200000000000n],
  ] as const) {
    const result = run(a, b);
    expect(result).toMatchObject({
      gap: 0n,
      gross: 0n,
      located: 0n,
      explained: 0n,
      unresolvedCount: 0,
    });
    expect(result.warnings).toContainEqual({ code: "zero_gross_differences" });
    for (const entry of result.entries)
      expect(entry).toMatchObject({
        cause: "date_cutoff",
        delta: 0n,
        shift: { offsetNs, support: 3 },
      });
  }
});

test("conflicting or sparse shifts, equivalent instants and totals cannot establish a time change", () => {
  for (const b of [
    right.replace("05:", "04:"),
    right.replace("05:00:00Z", "05:00:00.000000001Z"),
    right.replace("05:00:00Z", "05:00:00+07:00"),
    right.replace("05:00:00Z", "05:00:00"),
  ]) {
    const result = run(left, b);
    expect(result.unresolvedCount).toBe(3);
    expect(result.entries.every((e) => e.cause === "unexplained")).toBe(true);
    expect(result.warnings).toContainEqual({ code: "shift_hint", entry: 1 });
  }
  expect(run(left, right, { grain: "aggregate" }).unresolvedCount).toBe(3);
  expect(run(left.replace("z,", "y,"), right.replace("z,", "y,")).unresolvedCount).toBe(2);
});

test("supported shifts preserve monetary and key precedence without masking other metadata", () => {
  const changed = run(left.replace("y,", " y,"), right.replace("Z,10", "Z,-10"), {
    normalize: { trim: true },
  });
  expect(changed.entries.map((e) => e.cause)).toEqual(["sign", "key_format", "date_cutoff"]);
  expect(changed).toMatchObject({ gap: -20n, gross: 20n, located: 20n, explained: 20n });
  for (const entry of changed.entries) expect(entry.shift?.support).toBe(3);
  const add = (csv: string, cat: string) =>
    table(
      csv
        .split("\n")
        .map((s, i) => `${s},${i === 1 ? cat : "same"}`)
        .join("\n"),
    );
  const m = { ...map, category: 4 };
  const conflict = buildLedger(prepareTables(add(left, "X"), add(right, "Y"), { a: m, b: m }));
  assert.equal(conflict.status, "READY");
  expect(conflict.entries[0]).toMatchObject({ cause: "unexplained", shift: { support: 3 } });
});
