import { strict as assert } from "node:assert";
import { buildLedger, prepareTables, type LedgerOptions, type Table } from "@gaptrace/engine";
import { expect, test } from "vitest";

function table(rows: string): Table {
  return {
    headers: ["id", "amount", "region"],
    delimiter: "tab",
    rows: rows.split("|").map((line, i) => {
      const [key = "", amount = "", region = ""] = line.split(",");
      return { row: i + 1, cells: [key, amount, region] };
    }),
  };
}

const map = { keys: [1], measure: 2, category: 3 };
function run(a: string, b: string, options: LedgerOptions = {}) {
  const input = prepareTables(table(a), table(b), { a: map, b: map });
  const result = buildLedger(input, options);
  assert.equal(result.status, "READY");
  return result;
}

const a = "x,1|y,2|z,4";
const b = "x,3|y,6|z,12";

test("A13 one exact factor covers all comparable keys and inverts when files swap", () => {
  for (const [left, right, numerator, denominator, gap] of [
    [a, b, 3n, 1n, 14n],
    [b, a, 1n, 3n, -14n],
  ] as const) {
    const ledger = run(left, right);
    expect(ledger).toMatchObject({ gap, gross: 14n, located: 14n, explained: 14n, warnings: [] });
    expect(ledger.entries).toHaveLength(3);
    for (const entry of ledger.entries)
      expect(entry).toMatchObject({
        cause: "factor",
        factor: { numerator, denominator, support: 3, varied: true },
      });
  }
});

test("reduce fractions at mixed scales, retain notes and expose zero-net credits", () => {
  const result = run(" x,2,North|y,4|z,-6", "z,-9.00|x,3.0,South|y,6", {
    normalize: { trim: true },
  });
  expect(result).toMatchObject({
    scale: 2,
    gap: 0n,
    gross: 600n,
    located: 600n,
    explained: 600n,
    a: { assignment: [1, 2, 3] },
    b: { assignment: [3, 1, 2] },
    warnings: [
      { code: "key_format", entry: 1 },
      { code: "metadata_mismatch", entry: 1 },
      { code: "offsetting_entries" },
    ],
  });
  for (const entry of result.entries)
    expect(entry.factor).toEqual({ numerator: 3n, denominator: 2n, support: 3, varied: true });
});

test("two supporting keys or three copies of one magnitude give a hint only", () => {
  for (const [left, right, support, varied] of [
    ["x,1|y,2", "x,3|y,6", 2, true],
    ["x,1|y,-1|z,1", "x,3|y,-3|z,3", 3, false],
  ] as const) {
    const result = run(left, right);
    expect(result.explained).toBe(0n);
    expect(result.located).toBe(result.gross);
    for (const [i, entry] of result.entries.entries()) {
      expect(entry.cause).toBe("changed");
      expect(entry.factor).toEqual({ numerator: 3n, denominator: 1n, support, varied });
      expect(result.warnings).toContainEqual({ code: "factor_hint", entry: i + 1 });
    }
  }
  expect(run("x,1", "x,3").entries[0]?.factor).toBeUndefined();
});

test("A14 exclude zero, opposite signs, equal pairs and missing keys from support", () => {
  const zeros = "x,0|y,0|z,-0";
  for (const [left, right] of [
    [a, zeros],
    [zeros, a],
  ] as const) {
    const result = run(left, right);
    expect(result.entries.map((e) => e.cause)).toEqual(["changed", "changed", "changed"]);
    expect(result.entries.every((e) => !e.factor)).toBe(true);
  }
  const result = run(a + "|u,0|v,7|w,1|s,-1|m,9|a,1", b + "|u,8|v,0|w,-2|s,1|m,9|b,3");
  expect(result.entries.map((e) => e.cause)).toEqual([
    "factor",
    "factor",
    "factor",
    "changed",
    "changed",
    "changed",
    "sign",
    "matched",
    "only_a",
    "only_b",
  ]);
  expect(result.entries.map((e) => e.factor?.support ?? 0)).toEqual([3, 3, 3, 0, 0, 0, 0, 0, 0, 0]);
  expect(result.explained).toBe(16n);
});

test("a repeated residual or a collapsed key cannot supply a third pair, even with proportional totals", () => {
  for (const [left, right] of [
    ["z,2|z,2", "z,12"],
    ["z,7|z,4", "z,7|z,12"],
    ["z,2| z,2", "z,12"],
  ] as const) {
    const result = run("x,1|y,2|" + left, "x,3|y,6|" + right, { normalize: { trim: true } });
    expect(result.entries.filter((e) => e.factor).map((e) => e.factor?.support)).toEqual([2, 2]);
    expect(result.explained).toBe(0n);
    expect(result.unresolvedCount).toBe(1);
  }
  const grouped = run(a, b, { grain: "aggregate" });
  expect(grouped.entries.every((e) => e.cause === "changed" && !e.factor)).toBe(true);
  expect(grouped.explained).toBe(0n);
});

test("one inconsistent unit vetoes the whole pattern in either order, even above binary precision", () => {
  const n = 10n ** 36n;
  const large = `u,${n}`;
  const off = `u,${3n * n + 1n}`;
  for (const [left, right] of [
    [a + "|" + large, off + "|" + b],
    [large + "|" + a, b + "|" + off],
  ] as const) {
    const result = run(left, right);
    expect(result.entries.every((e) => e.cause === "changed" && !e.factor)).toBe(true);
    expect(result.explained).toBe(0n);
    expect(result.warnings).toEqual([]);
  }
});

test("nearly equal large coprime amounts keep all ratio digits", () => {
  const n = 10n ** 36n;
  const series = (base: bigint) => [1n, 2n, 3n].map((v) => `${v},${v * base}`).join("|");
  const result = run(series(n), series(n + 1n));
  expect(result.entries[0]?.factor).toEqual({
    numerator: n + 1n,
    denominator: n,
    support: 3,
    varied: true,
  });
  expect(result.explained).toBe(6n);
});
