import { strict as assert } from "node:assert";
import { buildLedger, prepareTables, type LedgerOptions, type Table } from "@gaptrace/engine";
import { expect, test } from "vitest";

function prepare(a: string, b: string) {
  const table = (text: string): Table => ({
    delimiter: "tab",
    headers: ["id", "amount"],
    rows: text.split("|").map((line, i) => ({ row: i + 1, cells: line.split(",") })),
  });
  const map = { keys: [1], measure: 2 };
  const input = prepareTables(table(a), table(b), { a: map, b: map });
  assert.equal(input.status, "READY");
  return input;
}

function run(a: string, b: string, options: LedgerOptions) {
  const result = buildLedger(prepare(a, b), options);
  assert.equal(result.status, "READY");
  return result;
}

test("A15 inclusive nonzero boundary is symmetric, never changes the source or erases the gap", () => {
  const a = "x,10.00|y,10|z,-10|w,0";
  const b = "x,10.01|y,10.02|z,-10.01|w,-0.00";
  for (const [left, right, direction] of [
    [a, b, 1n],
    [b, a, -1n],
  ] as const) {
    const input = prepare(left, right);
    const copy = structuredClone(input);
    const off = buildLedger(input);
    expect(buildLedger(input, { tolerance: "0.00" })).toEqual(off);
    expect(off).toMatchObject({ gap: 2n * direction, gross: 4n, located: 4n, explained: 0n });
    expect(buildLedger(input, { tolerance: "0.01" })).toMatchObject({
      gap: 2n * direction,
      gross: 4n,
      located: 4n,
      explained: 2n,
      toleranceUnits: 1n,
      entries: [
        { cause: "rounding", delta: direction },
        { cause: "changed", delta: 2n * direction },
        { cause: "rounding", delta: -direction },
        { cause: "matched", delta: 0n },
      ],
    });
    expect(input).toEqual(copy);
    expect(buildLedger(input)).toEqual(off);
  }
});

test("a difference of one minimum unit can be visible at scale twelve on a large amount", () => {
  const a = "x,9007199254740993.000000000001";
  const b = "x,9007199254740993.000000000002";
  expect(run(a, b, { tolerance: "0.000000000001" })).toMatchObject({
    scale: 12,
    gross: 1n,
    explained: 1n,
    entries: [{ cause: "rounding" }],
  });
});

test("zero and identity cases, surplus and unresolved groups do not inherit rounding", () => {
  const result = run("a,0|b,0|c,0|d,1|d,1|e,2|e,1|f,1", "a,0|b,1|d,1|e,2|e,2|g,1", {
    tolerance: "1",
  });
  expect(result.entries.map((entry) => entry.cause)).toEqual([
    "matched",
    "rounding",
    "only_a",
    "matched",
    "duplicate",
    "matched",
    "only_a",
    "only_a",
    "duplicate",
    "only_b",
  ]);
  expect(result.explained).toBe(4n);
  const collision = run("01,1|1,1", "1,3", { tolerance: "1", normalize: { leadingZeros: true } });
  expect(collision).toMatchObject({ gross: 1n, explained: 0n, unresolvedCount: 1 });
});

test("primary sign or factor gets the money even if tolerance and formatting overlap", () => {
  const result = run(" x,2|y,4|z,-6|s,1", "x,3|y,6|z,-9|s,-1", {
    tolerance: "2",
    normalize: { trim: true },
  });
  expect(result).toMatchObject({
    gap: -2n,
    gross: 8n,
    located: 8n,
    explained: 8n,
    entries: [{ cause: "factor" }, { cause: "factor" }, { cause: "factor" }, { cause: "sign" }],
    warnings: [
      { code: "key_format", entry: 1 },
      { code: "within_tolerance", entry: 1 },
      { code: "within_tolerance", entry: 2 },
      { code: "within_tolerance", entry: 4 },
      { code: "offsetting_entries" },
    ],
  });
});

test("a weak ratio remains a note alongside rounding or a located-only change", () => {
  const result = run("x,2|y,4", "x,3|y,6", { tolerance: "1" });
  expect(result).toMatchObject({
    entries: [{ cause: "rounding" }, { cause: "changed" }],
    gross: 3n,
    explained: 1n,
    warnings: [
      { code: "factor_hint", entry: 1 },
      { code: "factor_hint", entry: 2 },
    ],
  });
});

test("small conflicting pairs cannot be removed before checking a common factor", () => {
  const result = run("x,2|y,4|z,6|w,100", "x,6|y,12|z,18|w,101", { tolerance: "1" });
  expect(result.entries.map((e) => e.cause)).toEqual(["changed", "changed", "changed", "rounding"]);
  expect(result.explained).toBe(1n);
});

test("totals mode withholds posting claims, including near-equal grouped sums", () => {
  expect(run("x,1|x,2|y,2", "x,4|y,3", { grain: "aggregate", tolerance: "1" })).toMatchObject({
    entries: [{ cause: "changed" }, { cause: "changed" }],
    gross: 2n,
    explained: 0n,
    toleranceUnits: 0n,
  });
});

test("invalid tolerance is inconclusive, even if a rounded value would fit", () => {
  const input = prepare("x,1.00", "x,1.01");
  for (const value of [
    "",
    " ",
    "01",
    "-1",
    "-0",
    "+1",
    ".1",
    "1.",
    "0,01",
    "1e2",
    "0.010",
    "0.001",
    "1".repeat(57),
    "1\n",
    NaN,
    1,
    null,
    false,
    1n,
  ]) {
    expect(buildLedger(input, { tolerance: value } as LedgerOptions)).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ code: "invalid_tolerance" }],
    });
  }
});
