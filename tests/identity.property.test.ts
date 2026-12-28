import { strict as assert } from "node:assert";
import { buildLedger, prepareTables, type LedgerOptions, type Table } from "@gaptrace/engine";
import * as fc from "fast-check";
import { test } from "vitest";
import { identityCases } from "../fixtures/identity/cases.js";

function table(rows: string[][]): Table {
  return {
    delimiter: "tab",
    headers: ["id", "amount", "memo"],
    rows: rows.map((cells, i) => ({ row: i + 1, cells })),
  };
}

const mapping = { keys: [1], measure: 2 };
function reconcile(a: string[][], b: string[][], options: LedgerOptions) {
  const input = prepareTables(table(a), table(b), { a: mapping, b: mapping });
  assert.equal(input.status, "READY");
  const result = buildLedger(input, options);
  assert.equal(result.status, "READY");
  return { input, result };
}
type Data = { a: string[][]; b: string[][] };

const groups = fc
  .array(
    fc.tuple(
      fc.constantFrom("é", "e\u0301", "x", " X", "X", "01", "1", "001", "ß", "SS"),
      fc.constantFrom("-1", "0", "1", "1.0", "2"),
      fc.constantFrom("", "same", "different", "🌐", "\uE000"),
    ),
    { minLength: 1, maxLength: 18 },
  )
  .chain((rows) =>
    fc.shuffledSubarray(rows, { minLength: rows.length }).map((shuffled) => ({ rows, shuffled })),
  );
const options = fc.record({
  grain: fc.constantFrom("posting" as const, "aggregate" as const),
  normalize: fc.record({
    trim: fc.boolean(),
    nfc: fc.boolean(),
    asciiCase: fc.boolean(),
    leadingZeros: fc.boolean(),
  }),
});

function semantics(data: Data, settings: LedgerOptions, reverse = false) {
  const { input, result } = reconcile(data.a, data.b, settings);
  let explained = 0n;
  const entries = result.entries
    .map((entry, index) => {
      const cells = (side: "a" | "b") =>
        entry[side].map((ref) => JSON.stringify(data[side][ref - 1])).sort();
      const notes = result.warnings
        .filter((w) => "entry" in w && w.entry === index + 1)
        .map((w) => w.code)
        .sort();
      const { copyOf } = entry;
      if (entry.cause === "duplicate") {
        assert.equal(settings.grain ?? "posting", "posting");
        assert.ok(copyOf);
        const { side, row } = copyOf;
        const ref = entry[side][0];
        assert.ok(ref && ref !== row);
        assert.deepEqual(data[side][ref - 1], data[side][row - 1]);
        const support = result[side].assignment[row - 1];
        assert.ok(support);
        assert.equal(result.entries[support - 1]?.cause, "matched");
        explained += entry.delta < 0n ? -entry.delta : entry.delta;
      } else assert.equal(copyOf, undefined);
      if (
        settings.grain !== "aggregate" &&
        !notes.includes("repeated_key") &&
        !notes.includes("key_collision") &&
        entry.a.length === 1 &&
        entry.b.length === 1
      ) {
        const [a] = entry.a;
        const [b] = entry.b;
        assert.ok(a && b);
        const left = input.a.rows[a - 1];
        const right = input.b.rows[b - 1];
        assert.ok(left && right);
        const opposite = left.units !== 0n && left.units + right.units === 0n;
        assert.equal(entry.cause === "sign", opposite);
        if (opposite) {
          assert.equal(entry.delta, 2n * right.units);
        } else if (entry.cause === "factor") {
          assert.ok(entry.factor?.varied && entry.factor.support >= 3);
          assert.equal(left.units * entry.factor.numerator, right.units * entry.factor.denominator);
        }
        if (opposite || entry.cause === "factor") {
          explained += entry.delta < 0n ? -entry.delta : entry.delta;
        }
      } else assert.notEqual(entry.cause, "sign");
      const cause =
        reverse && entry.cause === "only_a"
          ? "only_b"
          : reverse && entry.cause === "only_b"
            ? "only_a"
            : entry.cause;
      return JSON.stringify([
        cause,
        String(reverse ? -entry.delta : entry.delta),
        cells(reverse ? "b" : "a"),
        cells(reverse ? "a" : "b"),
        notes,
      ]);
    })
    .sort();
  for (const side of ["a", "b"] as const) {
    const refs = result.entries
      .flatMap((entry, i) =>
        entry[side].map((ref) => {
          assert.equal(result[side].assignment[ref - 1], i + 1);
          return ref;
        }),
      )
      .sort((x, y) => x - y);
    assert.deepEqual(
      refs,
      data[side].map((_, i) => i + 1),
    );
  }
  assert.equal(
    result.entries.reduce((sum, e) => sum + e.delta, 0n),
    result.b.sum - result.a.sum,
  );
  assert.equal(result.explained, explained);
  return {
    entries,
    explained,
    gross: result.gross,
    located: result.located,
    net: reverse ? -result.gap : result.gap,
    collisions: result.collisionCount,
    repeats: result.repeatedCount,
    unresolved: result.unresolvedCount,
    global: result.warnings.filter((w) => !("entry" in w)),
  };
}

test("signs, copies and collisions survive shuffles and side swaps under every grain", () => {
  return fc.assert(
    fc.property(groups, groups, options, (a, b, settings) => {
      const before = semantics({ a: a.rows, b: b.rows }, settings);
      assert.deepEqual(semantics({ a: a.shuffled, b: b.shuffled }, settings), before);
      assert.deepEqual(semantics({ a: b.rows, b: a.rows }, settings, true), before);
    }),
    { seed: 61009, numRuns: 750 },
  );
});

test("100 preplanned posting ledgers include interchangeable copies, mixed notes and negative controls", () => {
  for (const sample of identityCases(61008, 100)) {
    const { result } = reconcile(sample.a, sample.b, {});
    assert.deepEqual(
      result.entries.map(({ a, b, cause, delta }) => ({ a, b, cause, delta })),
      sample.entries,
    );
    const forward = semantics(sample, {});
    assert.deepEqual(semantics({ a: sample.b, b: sample.a }, {}, true), forward);
    assert.deepEqual(
      semantics({ a: sample.a.toReversed(), b: sample.b.toReversed() }, {}),
      forward,
    );
  }
});
