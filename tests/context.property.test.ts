import { strict as assert } from "node:assert";
import { buildLedger, prepareTables } from "@gaptrace/engine";
import { expect, test } from "vitest";
import { readInput } from "../apps/shared/input.js";
import { contextCases } from "../fixtures/context/cases.js";

test("seed 61011 preserves membership, net, gross and support through swaps and shuffles", () => {
  const plans = contextCases();
  expect(plans).toHaveLength(56);
  for (const { name, a, b, field, windows, expected, gross, explained } of plans) {
    const first = { keys: [1], measure: 2, [field]: 3 };
    const second = { keys: [3], measure: 2, [field]: 1 };
    const reordered = b
      .split("\n")
      .map((line) => line.split(",").reverse().join(","))
      .join("\n");
    for (const mirror of [false, true])
      for (const shuffle of [false, true]) {
        const table = (csv: string) => {
          const parsed = readInput(csv, "comma");
          assert.equal(parsed.status, "READY");
          const data = parsed.table;
          return shuffle
            ? { ...data, rows: data.rows.toReversed().map((r, i) => ({ ...r, row: i + 1 })) }
            : data;
        };
        const input = prepareTables(table(mirror ? reordered : a), table(mirror ? a : reordered), {
          a: mirror ? second : first,
          b: mirror ? first : second,
        });
        assert.equal(input.status, "READY");
        const ledger = buildLedger(
          input,
          windows ? { windows: mirror ? { a: windows.b, b: windows.a } : windows } : {},
        );
        assert.equal(ledger.status, "READY");
        const sign = mirror ? -1n : 1n;
        expect(ledger, name).toMatchObject({
          gross,
          located: gross,
          explained,
          gap: sign * expected.reduce((sum, e) => sum + e.delta, 0n),
        });
        expect(ledger.entries, name).toHaveLength(expected.length);
        const byKey = new Map(expected.map((e) => [e.key, e]));
        for (const [i, entry] of ledger.entries.entries()) {
          const keys = new Set<string>();
          for (const side of ["a", "b"] as const)
            for (const id of entry[side]) {
              expect(ledger[side].assignment[id - 1], name).toBe(i + 1);
              keys.add(input[side].rows[id - 1]?.key[0] ?? "");
            }
          expect(keys.size, name).toBe(1);
          const [key] = keys;
          assert.ok(key);
          const plan = byKey.get(key);
          assert.ok(plan);
          byKey.delete(key);
          const cause =
            mirror && plan.cause === "only_a"
              ? "only_b"
              : mirror && plan.cause === "only_b"
                ? "only_a"
                : plan.cause;
          expect(entry, name).toMatchObject({ cause, delta: sign * plan.delta });
        }
        expect(byKey.size).toBe(0);
      }
  }
});
