import { strict as assert } from "node:assert";
import { buildLedger, prepareTables, type LedgerOptions } from "@gaptrace/engine";
import { expect, test } from "vitest";
import { readInput } from "../apps/shared/input.js";

function compare(a: string, b: string, options: LedgerOptions = {}, withDate = false) {
  function table(rows: string) {
    const result = readInput(`id,amount${withDate ? ",date" : ""}\n${rows}`, "comma");
    assert.equal(result.status, "READY");
    return result.table;
  }
  const map = { keys: [1], measure: 2, ...(withDate && { date: 3 }) };
  const input = prepareTables(table(a), table(b), { a: map, b: map });
  const ledger = buildLedger(input, options);
  assert.equal(ledger.status, "READY");
  return ledger;
}

test("A12 swaps flip only the delta, including credits and signed zero at a shared scale", () => {
  const a = "x,-40\ny,-0.00";
  const b = "x,40.0\ny,0";
  for (const [left, right, delta] of [
    [a, b, 8000n],
    [b, a, -8000n],
  ] as const) {
    expect(compare(left, right)).toMatchObject({
      entries: [
        { cause: "sign", a: [1], b: [1], delta },
        { cause: "matched", a: [2], b: [2], delta: 0n },
      ],
      scale: 2,
      gap: delta,
      gross: 8000n,
      located: 8000n,
      explained: 8000n,
      warnings: [],
    });
  }
});

test("A16 sign takes precedence and preserves formatting and date notes with no extra money", () => {
  const trim = { normalize: { trim: true } };
  expect(compare(" k,10,Jan", "k,-10,Feb", trim, true)).toMatchObject({
    entries: [{ cause: "sign", delta: -20n }],
    warnings: [
      { code: "key_format", entry: 1 },
      { code: "metadata_mismatch", entry: 1 },
    ],
    gross: 20n,
    located: 20n,
    explained: 20n,
  });
  expect(compare(" k,10", "k,10", trim)).toMatchObject({
    entries: [{ cause: "key_format", delta: 0n }],
    explained: 0n,
  });
});

test("two opposite changes can cancel while both remain explained", () => {
  expect(compare("x,-0.01\ny,0.01", "y,-0.01\nx,0.01")).toMatchObject({
    entries: [
      { cause: "sign", a: [1], b: [2], delta: 2n },
      { cause: "sign", a: [2], b: [1], delta: -2n },
    ],
    gap: 0n,
    gross: 4n,
    located: 4n,
    explained: 4n,
    warnings: [{ code: "offsetting_entries" }],
  });
});

test("a one-unit near miss above binary precision and a zero remain located only", () => {
  const result = compare("x,-9007199254740993\ny,0", "x,9007199254740992\ny,-1");
  expect(result.entries.map((e) => e.cause)).toEqual(["changed", "changed"]);
  expect(result).toMatchObject({
    gross: 18014398509481986n,
    located: 18014398509481986n,
    explained: 0n,
  });
});

test("opposite totals, collisions and a leftover after an exact match cannot prove a pair", () => {
  const aggregate = { grain: "aggregate" } as const;
  for (const result of [
    compare("x,10", "x,-10", aggregate),
    compare("x,3\nx,7", "x,-10", aggregate),
  ]) {
    expect(result).toMatchObject({ entries: [{ cause: "changed", delta: -20n }], explained: 0n });
  }
  const collision = compare("01,3\n1,7", "1,-10", { normalize: { leadingZeros: true } });
  expect(collision).toMatchObject({
    entries: [{ cause: "unexplained", a: [1, 2], b: [1] }],
    collisionCount: 1,
    explained: 0n,
  });
  expect(compare("x,5\nx,10", "x,5\nx,-10")).toMatchObject({
    entries: [{ cause: "matched" }, { cause: "unexplained", a: [2], b: [2] }],
    explained: 0n,
  });
});

test("sign, surplus copy and an unpaired opposite on another key have separate memberships", () => {
  const result = compare("x,-10\nd,3\nu,2", "x,10\nd,3\nd,3\nv,-2");
  expect(result.entries.map((e) => e.cause)).toEqual([
    "sign",
    "matched",
    "only_a",
    "duplicate",
    "only_b",
  ]);
  expect(result).toMatchObject({
    a: { assignment: [1, 2, 3] },
    b: { assignment: [1, 2, 4, 5] },
    gap: 19n,
    gross: 27n,
    located: 27n,
    explained: 23n,
  });
});
