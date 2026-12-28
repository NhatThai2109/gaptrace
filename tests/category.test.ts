import { strict as assert } from "node:assert";
import {
  buildLedger,
  prepareTables,
  type LedgerOptions,
  type ColumnMapping,
} from "@gaptrace/engine";
import { expect, test } from "vitest";
import { readInput } from "../apps/shared/input.js";

const map = { keys: [1], measure: 2, category: 3 };
const dated = { ...map, date: 4 };
const mid = "2026-11-10T00:00:00Z";
const edge = "2026-10-31T17:00:00Z";
const local = { start: "2026-11-01T00:00:00+07:00", end: "2026-12-01T00:00:00+07:00" };
const utc = { start: "2026-11-01T00:00:00Z", end: "2026-12-01T00:00:00Z" };
const shared = "s,42,D";
const lost = "x,9,C|y,2,C|z,-11,C";
const full = `${shared}|${lost}`;

function run(
  a: string,
  b: string,
  options: LedgerOptions = {},
  left: ColumnMapping = map,
  right: ColumnMapping = left,
) {
  const table = (lines: string) => {
    const csv = lines
      .split("|")
      .map((line) => (line.split(",").length === 3 ? `${line},${mid}` : line))
      .join("\n");
    const result = readInput(`id,amount,region,at\n${csv}`, "comma");
    assert.equal(result.status, "READY");
    return result.table;
  };
  const ledger = buildLedger(prepareTables(table(a), table(b), { a: left, b: right }), options);
  assert.equal(ledger.status, "READY");
  return ledger;
}

test("A19 three absent category keys with a matched control cover a net-zero loss", () => {
  for (const ledger of [run(full, shared), run(shared, full)]) {
    expect(ledger).toMatchObject({
      gap: 0n,
      gross: 22n,
      located: 22n,
      explained: 22n,
      unresolvedCount: 0,
    });
    expect(ledger.warnings).toEqual([{ code: "offsetting_entries" }]);
    for (const entry of ledger.entries.slice(1))
      expect(entry).toMatchObject({ cause: "category_filter", categorySupport: 3 });
    expect(
      JSON.stringify(ledger.entries, (_k, x) => (typeof x === "bigint" ? String(x) : x)),
    ).not.toContain('"C"');
  }
});

test("sparse, incomplete and unanchored category signals stay notes", () => {
  for (const a of [
    `${shared}|x,9,C`,
    `${shared}|x,9,C|y,2,C`,
    `${full}|w,5, `,
    full.replace("42", "41"),
    lost,
  ]) {
    const ledger = run(a, shared);
    expect(ledger.explained).toBe(0n);
    expect(ledger.warnings.some((w) => w.code === "category_hint")).toBe(true);
    expect(ledger.entries.some((e) => e.cause === "category_filter")).toBe(false);
  }
  expect(run(full, shared, {}, map, { keys: [1], measure: 2 }).explained).toBe(0n);
  expect(run(full, shared, { grain: "aggregate" }).explained).toBe(0n);
});

test("a category seen anywhere opposite, paired elsewhere, or tied to an ambiguous key vetoes attribution", () => {
  for (const ledger of [
    run(full, `${shared}|other,1,C`),
    run(`${full}|w,5,C`, `${shared}|w,5,E`),
    run(`${full}|w,5,C|w,2,C`, shared),
    run(`${full}| w,1,C|w,2,C`, shared, { normalize: { trim: true } }),
    run(`${full}|w,5,C|w,3,D`, `${shared}|w,3,D`),
  ])
    expect(ledger.explained).toBe(0n);
  const copies = run(`${full}|u,4,D`, `${shared}|u,4,D|u,4,D`);
  expect(copies).toMatchObject({ gross: 26n, explained: 26n });
  expect(copies.entries.at(-1)).toMatchObject({
    cause: "duplicate",
    copyOf: { side: "b", row: 2 },
  });
});

test("comparable declared periods use instants, incomplete or unequal periods disable category inference", () => {
  const equivalent = { start: "2026-11-01T07:00:00+07:00", end: "2026-12-01T07:00:00+07:00" };
  const same = { windows: { a: equivalent, b: utc } };
  expect(run(full, shared, same, dated).explained).toBe(22n);
  expect(run(`${full},${edge}`, shared, same, dated).explained).toBe(0n);
  const mixed = run(full, shared, { windows: { a: local, b: utc } }, dated);
  expect(mixed.explained).toBe(0n);
  expect(mixed.warnings).toContainEqual({ code: "category_hint", entry: 2 });
});

test("conflicting cutoff and category patterns retain both notes, unrelated edges still count once", () => {
  const a = `${shared}|${lost
    .split("|")
    .map((line) => `${line},${edge}`)
    .join("|")}`;
  const b = `${shared}|other,7,D,2026-11-30T17:00:00Z`;
  const ledger = run(a, b, { windows: { a: local, b: utc } }, dated);
  expect(ledger).toMatchObject({ gap: 7n, gross: 29n, located: 29n, explained: 7n });
  for (const entry of [2, 3, 4]) {
    expect(ledger.entries[entry - 1]).toMatchObject({ cause: "only_a", categorySupport: 3 });
    for (const code of ["cutoff_hint", "category_hint", "context_conflict"])
      expect(ledger.warnings).toContainEqual({ entry, code });
  }
  expect(ledger.entries.at(-1)).toMatchObject({ cause: "date_cutoff", delta: 7n });
  const mirror = run(b, a.split("|").reverse().join("|"), { windows: { a: utc, b: local } }, dated);
  expect(mirror).toMatchObject({ gap: -7n, gross: 29n, located: 29n, explained: 7n });
  expect(mirror.entries.filter((e) => e.cause === "only_b")).toHaveLength(3);
  const sparse = run(
    a.split("|").slice(0, 2).join("|"),
    b,
    { windows: { a: local, b: utc } },
    dated,
  );
  expect(sparse).toMatchObject({ gross: 16n, explained: 16n });
  expect(sparse.warnings).toContainEqual({ entry: 2, code: "category_hint" });
});
