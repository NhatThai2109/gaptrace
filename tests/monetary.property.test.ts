import { strict as assert } from "node:assert";
import { buildLedger, prepareTables, type LedgerWarning, type Table } from "@gaptrace/engine";
import { test } from "vitest";
import { monetaryCases } from "../fixtures/monetary/cases.js";

const mapping = { keys: [1], measure: 2 };
function table(rows: string[][]): Table {
  return {
    delimiter: "tab",
    headers: ["id", "amount"],
    rows: rows.map((cells, i) => ({ row: i + 1, cells })),
  };
}
const abs = (n: bigint) => (n < 0n ? -n : n);

test("seed 61010 checks 120 planned ledgers, permutations and inverse factors", () => {
  const examples = monetaryCases(61010, 120);
  assert.equal(examples.length, 120);
  for (const { a, b, tolerance, expected, ratio, name } of examples) {
    const byKey = new Map(expected.map((e) => [e.key, e]));
    const gross = expected.reduce((sum, e) => sum + abs(e.delta), 0n);
    const gap = expected.reduce((sum, e) => sum + e.delta, 0n);
    const explained = expected.reduce(
      (sum, e) => sum + (e.cause === "changed" ? 0n : abs(e.delta)),
      0n,
    );
    for (const [left, right, flip] of [
      [a, b, false],
      [a.toReversed(), b, false],
      [b.toReversed(), a, true],
    ] as const) {
      const input = prepareTables(table(left), table(right), { a: mapping, b: mapping });
      const ledger = buildLedger(input, { tolerance });
      assert.equal(ledger.status, "READY", name);
      assert.equal(ledger.entries.length, expected.length);
      assert.equal(ledger.gap, flip ? -gap : gap);
      assert.equal(ledger.gross, gross);
      assert.equal(ledger.located, gross);
      assert.equal(ledger.explained, explained);
      for (const [i, entry] of ledger.entries.entries()) {
        const key = left[i]?.[0];
        assert.ok(key);
        const plan = byKey.get(key);
        assert.ok(plan);
        const j = right.findIndex((row) => row[0] === key);
        assert.deepEqual(entry.a, [i + 1]);
        assert.deepEqual(entry.b, [j + 1]);
        assert.equal(ledger.a.assignment[i], i + 1);
        assert.equal(ledger.b.assignment[j], i + 1);
        assert.equal(entry.cause, plan.cause, `${name} / ${key}`);
        assert.equal(entry.delta, flip ? -plan.delta : plan.delta);
        if (plan.cause === "factor") {
          assert.ok(ratio);
          assert.deepEqual(entry.factor, {
            numerator: flip ? ratio.denominator : ratio.numerator,
            denominator: flip ? ratio.numerator : ratio.denominator,
            support: 3,
            varied: true,
          });
        }
        const notes: LedgerWarning["code"][] = ledger.warnings
          .filter((w) => "entry" in w && w.entry === i + 1)
          .map((w) => w.code);
        assert.equal(
          notes.includes("within_tolerance"),
          name === "precedence" && (plan.cause === "factor" || plan.cause === "sign"),
        );
        assert.equal(
          notes.includes("factor_hint"),
          (name === "sparse" || name === "constant magnitude") && plan.cause === "changed",
        );
      }
    }
  }
});
