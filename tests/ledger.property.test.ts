import { strict as assert } from "node:assert";
import {
  buildLedger,
  prepareTables,
  type PreparedTables,
  type Table,
  type LedgerEntry,
} from "@gaptrace/engine";
import * as fc from "fast-check";
import { test } from "vitest";
import { ledgerCases } from "../fixtures/ledger/cases.js";

const map = { keys: [1, 2], measure: 3 };
const sides = ["a", "b"] as const;

function table(rows: string[][]): Table {
  return {
    delimiter: "tab",
    headers: ["id", "part", "amount"],
    rows: rows.map((cells, i) => ({ row: i + 1, cells })),
  };
}

function run(a: string[][], b: string[][]) {
  const input = prepareTables(table(a), table(b), { a: map, b: map });
  assert.equal(input.status, "READY");
  const ledger = buildLedger(input);
  assert.equal(ledger.status, "READY");
  return { input, ledger };
}

function abs(n: bigint) {
  return n < 0n ? -n : n;
}

test("known entries from independently generated postings, including hidden offsets", () => {
  for (const fixture of ledgerCases(61004, 200)) {
    const { ledger } = run(fixture.a, fixture.b);
    assert.deepEqual(ledger.entries, fixture.entries);
    assert.equal(
      ledger.gap,
      fixture.entries.reduce((n, e) => n + e.delta, 0n),
    );
    assert.equal(
      ledger.gross,
      fixture.entries.reduce((n, e) => n + abs(e.delta), 0n),
    );
  }
});

const component = fc.constantFrom(
  "a|b",
  "a",
  "b|c",
  "c",
  "01",
  "1",
  "é",
  "e\u0301",
  " x",
  "x",
  "🥛",
);
const amount = fc.oneof(fc.constant(0n), fc.bigInt({ min: -(10n ** 12n), max: 10n ** 12n }));
const rows = fc
  .array(fc.tuple(component, component, amount), { minLength: 1, maxLength: 18 })
  .map((data) => data.map(([id, part, value]) => [id, part, value.toString()]));

type Input = Extract<PreparedTables, { status: "READY" }>;
function members(input: Input, entry: LedgerEntry, side: "a" | "b") {
  return entry[side].map((ref) => {
    const row = input[side].rows[ref - 1];
    assert.ok(row);
    return row;
  });
}

test("coverage, reverse membership and exact conservation hold for every generated ledger", () => {
  return fc.assert(
    fc.property(rows, rows, (a, b) => {
      const { input, ledger } = run(a, b);
      const seen = { a: new Set<number>(), b: new Set<number>() };
      let net = 0n;
      let gross = 0n;
      let located = 0n;
      let unresolved = 0;
      let explained = 0n;
      for (const [index, entry] of ledger.entries.entries()) {
        let delta = 0n;
        let key: readonly string[] | undefined;
        assert.ok(entry.a.length + entry.b.length > 0);
        for (const side of sides) {
          let previous = 0;
          for (const row of members(input, entry, side)) {
            assert.ok(row.row > previous);
            previous = row.row;
            assert.equal(seen[side].has(row.row), false);
            seen[side].add(row.row);
            assert.equal(ledger[side].assignment[row.row - 1], index + 1);
            key ??= row.key;
            assert.deepEqual(row.key, key);
            delta += side === "a" ? -row.units : row.units;
          }
        }
        assert.equal(entry.delta, delta);
        net += delta;
        gross += abs(delta);
        if (entry.cause === "duplicate" || entry.cause === "sign" || entry.cause === "factor")
          explained += abs(delta);
        if (entry.cause === "unexplained") unresolved++;
        else located += abs(delta);
      }
      for (const side of sides) {
        assert.equal(seen[side].size, input[side].rows.length);
        assert.equal(ledger[side].assignment.length, input[side].rows.length);
        assert.equal(ledger[side].sum, input[side].sum);
      }
      assert.equal(net, input.b.sum - input.a.sum);
      assert.equal(ledger.gap, net);
      assert.equal(ledger.gross, gross);
      assert.ok(gross >= abs(net));
      assert.equal(ledger.located, located);
      assert.equal(ledger.unresolvedCount, unresolved);
      assert.equal(ledger.explained, explained);
    }),
    { seed: 61005, numRuns: 500 },
  );
});

// Row numbers change on re-import. Recover membership from the original
// cells and attach each warning to the entry it describes before comparing.
function semantics({ input, ledger }: ReturnType<typeof run>, mirror = false) {
  const entries = ledger.entries.map((entry, i) => {
    const evidence = (side: "a" | "b") =>
      members(input, entry, side)
        .map((r) => JSON.stringify(r.cells))
        .sort();
    let cause = entry.cause;
    if (mirror && cause === "only_a") cause = "only_b";
    else if (mirror && cause === "only_b") cause = "only_a";
    const warnings = ledger.warnings
      .filter((w) => "entry" in w && w.entry === i + 1)
      .map((w) => w.code)
      .sort();
    return JSON.stringify([
      cause,
      String(mirror ? -entry.delta : entry.delta),
      evidence(mirror ? "b" : "a"),
      evidence(mirror ? "a" : "b"),
      warnings,
    ]);
  });
  return { entries: entries.sort(), global: ledger.warnings.filter((w) => !("entry" in w)) };
}

const permuted = rows.chain((original) =>
  fc
    .shuffledSubarray(original, { minLength: original.length })
    .map((shuffled) => ({ original, shuffled })),
);

test("independent row permutations keep evidence, warnings and totals", () => {
  return fc.assert(
    fc.property(permuted, permuted, (a, b) => {
      const forward = run(a.original, b.original);
      const reordered = run(a.shuffled, b.shuffled);
      assert.deepEqual(semantics(reordered), semantics(forward));
      assert.equal(reordered.ledger.gap, forward.ledger.gap);
      assert.equal(reordered.ledger.gross, forward.ledger.gross);
    }),
    { seed: 61006, numRuns: 500 },
  );
});

test("swapping A and B mirrors one-sided labels and signs while preserving gross", () => {
  return fc.assert(
    fc.property(rows, rows, (a, b) => {
      const forward = run(a, b);
      const reverse = run(b, a);
      assert.deepEqual(semantics(reverse, true), semantics(forward));
      assert.equal(reverse.ledger.gap, -forward.ledger.gap);
      assert.equal(reverse.ledger.gross, forward.ledger.gross);
      assert.equal(reverse.ledger.located, forward.ledger.located);
    }),
    { seed: 61007, numRuns: 500 },
  );
});

test("one unreadable cell blocks the whole ledger even in a balanced group of zeros", () => {
  return fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 30 }),
      fc.nat(),
      fc.constantFrom("a", "b"),
      fc.constantFrom("dot", "comma"),
      fc.constantFrom(
        ["", "blank"],
        ["NaN", "syntax"],
        ["1e4", "syntax"],
        ["+2", "syntax"],
        ["0.000", "precision"],
        ["0".repeat(39), "integer_too_long"],
      ),
      (length, index, side, decimal, [bad, code]) => {
        const row = index % length;
        const rows = Array.from({ length }, (_, i) => ["é", String(i % 2), "-0"]);
        const changed = rows.slice();
        changed[row] = ["é", String(row % 2), decimal === "dot" ? bad : bad.replace(".", ",")];
        const format = { decimal, group: "none" } as const;
        const evaluate = (a: string[][], b: string[][]) =>
          buildLedger(
            prepareTables(
              table(a),
              table(b),
              { a: map, b: map },
              { a: format, b: format, scale: 2 },
            ),
          );
        const control = evaluate(rows, rows);
        assert.equal(control.status, "READY");
        assert.equal(control.gross, 0n);
        const result = side === "a" ? evaluate(changed, rows) : evaluate(rows, changed);
        assert.deepEqual(result, {
          status: "INCONCLUSIVE",
          issues: [{ side, row: row + 1, column: 3, code }],
        });
      },
    ),
    { seed: 200020, numRuns: 500 },
  );
});
