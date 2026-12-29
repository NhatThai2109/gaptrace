import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { buildLedger, prepareTables, type PreparedTables, type Table } from "@gaptrace/engine";
import { describe, expect, test } from "vitest";
import { readInput } from "../apps/shared/input.js";

const basic = { keys: [1], measure: 2 };
const both = { a: basic, b: basic };

function source(csv: string | Uint8Array): Table {
  const input = readInput(csv, "comma");
  assert.equal(input.status, "READY");
  return input.table;
}

function prepare(a: string, b: string) {
  const result = prepareTables(source(`id,amount\n${a}`), source(`id,amount\n${b}`), both);
  assert.equal(result.status, "READY");
  return result;
}

function ledger(input: PreparedTables) {
  const result = buildLedger(input);
  assert.equal(result.status, "READY");
  return result;
}

describe("exact-key ledger", () => {
  test("recounts credits, zero rows and exact changes in canonical membership order", () => {
    const input = prepare(
      "a,0\nb,-2.75\nc,9007199254740992.01",
      "z,-1.50\nc,9007199254740992.02\na,0.00",
    );
    const result = ledger(input);
    expect(result).toMatchObject({
      scale: 2,
      gap: 126n,
      gross: 426n,
      located: 426n,
      explained: 0n,
      unresolvedCount: 0,
      a: { sum: input.a.sum, assignment: [1, 2, 3] },
      b: { sum: input.b.sum, assignment: [4, 3, 1] },
      warnings: [{ code: "offsetting_entries" }],
    });
    expect(result.entries).toEqual([
      { a: [1], b: [3], cause: "matched", delta: 0n },
      { a: [2], b: [], cause: "only_a", delta: 275n },
      { a: [3], b: [2], cause: "changed", delta: 1n },
      { a: [], b: [1], cause: "only_b", delta: -150n },
    ]);
  });

  test("catches cancelling differences even if both sides have unique keys", () => {
    const result = ledger(prepare("x,10\ny,40", "y,30\nx,20"));
    expect(result).toMatchObject({
      gap: 0n,
      gross: 20n,
      located: 20n,
      explained: 0n,
      entries: [
        { cause: "changed", delta: 10n },
        { cause: "changed", delta: -10n },
      ],
      warnings: [{ code: "offsetting_entries" }],
    });
  });

  test("aggregate grain keeps the complete claim group without a duplicate diagnosis", () => {
    const file = (name: string) => source(readFileSync(`fixtures/understand/offset/${name}.csv`));
    const result = buildLedger(prepareTables(file("a"), file("b"), both), { grain: "aggregate" });
    assert.equal(result.status, "READY");
    expect(result).toMatchObject({
      scale: 2,
      a: { sum: 23000n, assignment: [1, 2, 3] },
      b: { sum: 23000n, assignment: [1, 1, 3] },
      gap: 0n,
      gross: 25000n,
      located: 25000n,
      explained: 0n,
      unresolvedCount: 0,
      itemGross: null,
      warnings: [{ code: "repeated_key", entry: 1 }, { code: "offsetting_entries" }],
    });
    expect(result.entries).toEqual([
      { a: [1], b: [1, 2], cause: "changed", delta: 12500n },
      { a: [2], b: [], cause: "only_a", delta: -12500n },
      { a: [3], b: [3], cause: "matched", delta: 0n },
    ]);
  });

  test("neither cancels away an ambiguous zero nor expands it into a cross product", () => {
    const result = ledger(prepare("x,2\nx,5", "x,1\nx,6"));
    expect(result).toMatchObject({
      gap: 0n,
      gross: 0n,
      located: 0n,
      unresolvedCount: 1,
      warnings: [{ code: "repeated_key", entry: 1 }, { code: "zero_gross_differences" }],
    });
    expect(result.entries).toEqual([{ a: [1, 2], b: [1, 2], cause: "unexplained", delta: 0n }]);
  });

  test("repetition on one side still warns when there is no counterpart", () => {
    const result = ledger(prepare("z,0\nx,10\nx,-10", "z,0\ny,1\ny,-2"));
    expect(result.entries).toEqual([
      { a: [1], b: [1], cause: "matched", delta: 0n },
      { a: [2, 3], b: [], cause: "unexplained", delta: 0n },
      { a: [], b: [2, 3], cause: "unexplained", delta: -1n },
    ]);
    expect(result.warnings).toEqual([
      { code: "repeated_key", entry: 2 },
      { code: "repeated_key", entry: 3 },
    ]);
    expect(result.unresolvedCount).toBe(2);
  });

  test("a missing zero is visible while a clean run is quiet", () => {
    const zero = ledger(prepare("a,0\nb,0", "b,0"));
    expect(zero.entries[0]).toEqual({ a: [1], b: [], cause: "only_a", delta: 0n });
    expect(zero.warnings).toEqual([{ code: "zero_gross_differences" }]);
    expect(ledger(prepare("x,10.0\ny,-1", "y,-1.00\nx,10"))).toMatchObject({
      gap: 0n,
      gross: 0n,
      warnings: [],
      unresolvedCount: 0,
      entries: [{ cause: "matched" }, { cause: "matched" }],
    });
  });

  test("compares ordered raw components even with Unicode, whitespace and key-like punctuation", () => {
    const a = source("one,two,m\na|b,c,8\n0017,e\u0301,3\n x,__proto__,4\nA,é,2\n017,q,1");
    const b = source("m,two,one\n8,b|c,a\n3,é,0017\n4,__proto__,x\n2,é,A\n1,q,17");
    const result = ledger(
      prepareTables(a, b, { a: { keys: [1, 2], measure: 3 }, b: { keys: [3, 2], measure: 1 } }),
    );
    expect(result.entries.map((e) => e.cause)).toEqual([
      "only_a",
      "only_a",
      "only_a",
      "matched",
      "only_a",
      "only_b",
      "only_b",
      "only_b",
      "only_b",
    ]);
    expect(result.gross).toBe(32n);
  });

  test("respects optional field positions and never double counts a metadata difference", () => {
    const a = source("id,m,at,region,memo\na,1,Jan,X,A\nb,2,Jan,Y,B\nc,3,Feb,X,C");
    const b = source("id,m,region,at,memo\na,1,X,Jan,other\nb,2,X,Jan,B\nc,5,X,Mar,C");
    const left = { ...basic, date: 3, category: 4 };
    const result = ledger(prepareTables(a, b, { a: left, b: { ...basic, date: 4, category: 3 } }));
    expect(result).toMatchObject({
      entries: [
        { cause: "matched" },
        { cause: "unexplained", delta: 0n },
        { cause: "changed", delta: 2n },
      ],
      gap: 2n,
      gross: 2n,
      located: 2n,
      unresolvedCount: 1,
      warnings: [
        { code: "metadata_mismatch", entry: 2 },
        { code: "metadata_mismatch", entry: 3 },
      ],
    });
    const missing = ledger(prepareTables(a, b, { a: left, b: basic }));
    expect(missing.entries[0]?.cause).toBe("unexplained");
  });

  test("rejects malformed or ambiguous amounts without a ledger, even when sums might cancel", () => {
    const raw = source('id,amount\n1,"1,234"\n2,"-1,234"');
    const bad = prepareTables(raw, raw, both);
    assert.equal(bad.status, "INCONCLUSIVE");
    expect(buildLedger(bad)).toEqual(bad);
    const empty = prepareTables(source("id,amount\na,"), source("id,amount\nb,0"), both);
    expect(buildLedger(empty)).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ code: "blank", side: "a", column: 2, row: 1 }],
    });
  });

  test("guards coverage and both source totals, including a reused zero reference", () => {
    const valid = prepare("a,0\nb,0", "a,0\nb,0");
    const first = valid.a.rows[0];
    assert.ok(first);
    for (const bad of [
      { ...valid, gap: 1n },
      { ...valid, a: { ...valid.a, sum: 1n }, b: { ...valid.b, sum: 1n } },
      { ...valid, a: { ...valid.a, rows: [first, first] } },
      { ...valid, a: { ...valid.a, rows: [first, { ...first, row: 3 }] } },
      { ...valid, b: { ...valid.b, rows: [] } },
    ]) {
      expect(buildLedger(bad)).toEqual({
        status: "INCONCLUSIVE",
        issues: [{ code: "invalid_prepared_input" }],
      });
    }
  });

  test("orders member references numerically without sorting the caller's rows", () => {
    const input = prepare("z,1\na,2\nz,3", "b,1\na,2\nb,3");
    const reversed = {
      ...input,
      a: { ...input.a, rows: input.a.rows.toReversed() },
      b: { ...input.b, rows: input.b.rows.toReversed() },
    };
    const before = structuredClone(reversed);
    expect(ledger(reversed)).toEqual(ledger(input));
    expect(reversed).toEqual(before);
    expect(ledger(reversed).entries).toEqual([
      { a: [1, 3], b: [], cause: "unexplained", delta: -4n },
      { a: [2], b: [2], cause: "matched", delta: 0n },
      { a: [], b: [1, 3], cause: "unexplained", delta: 4n },
    ]);
  });
});

describe("B04 boundaries", () => {
  test("keeps 0017, 017 and 17 separate until a normalization is confirmed", () => {
    const file = (name: string) =>
      source(readFileSync(`fixtures/understand/collision/${name}.csv`));
    const result = ledger(prepareTables(file("a"), file("b"), both));
    expect(result.entries).toEqual([
      { a: [1], b: [], cause: "only_a", delta: -6000n },
      { a: [2], b: [], cause: "only_a", delta: -4000n },
      { a: [], b: [1, 2], cause: "unexplained", delta: 10500n },
    ]);
    expect(result).toMatchObject({ gap: 500n, gross: 20500n, unresolvedCount: 1 });
  });

  test("leaves time-window hypotheses out of the raw ledger", () => {
    const file = (name: string) => source(readFileSync(`fixtures/understand/cutoff/${name}.csv`));
    const mapping = { keys: [1], date: 2, measure: 3 };
    const result = ledger(prepareTables(file("a"), file("b"), { a: mapping, b: mapping }));
    expect(result).toMatchObject({ gap: -3000n, gross: 13000n, located: 13000n, explained: 0n });
    expect(result.entries.map((e) => e.cause)).toEqual(["only_a", "matched", "matched", "only_b"]);
  });

  test("a large repeated key keeps one reference per input without pair expansion", () => {
    const count = 25000;
    const lines = "01,-1\n".repeat(count);
    const input = prepare(lines, lines);
    const result = ledger(input);
    expect(result.entries.length).toBe(count);
    expect(result.unresolvedCount).toBe(0);
    expect(result.repeatedCount).toBe(1);
    expect(result.gross).toBe(0n);
    const grouped = buildLedger(input, { grain: "aggregate" });
    assert.equal(grouped.status, "READY");
    expect(grouped.entries.length).toBe(1);
    for (const side of ["a", "b"] as const) {
      expect(
        result.entries.every(
          (e, i) => e.cause === "matched" && e[side].length === 1 && e[side][0] === i + 1,
        ),
      ).toBe(true);
      expect(result[side].assignment.every((entry, i) => entry === i + 1)).toBe(true);
      const refs = grouped.entries[0]?.[side];
      assert.ok(refs);
      expect(refs.length).toBe(count);
      expect(refs.every((row, i) => row === i + 1)).toBe(true);
      expect(grouped[side].assignment.every((entry) => entry === 1)).toBe(true);
    }
  });
});

describe("prepared input review", () => {
  test("a remapped measure cannot overlap a key and metadata must exist", () => {
    const input = prepare("x,1", "x,1");
    for (const mapping of [
      { ...basic, measure: 1 },
      { ...basic, category: 3 },
      { ...basic, date: 1 },
    ]) {
      expect(
        buildLedger({ ...input, a: { ...input.a, mapping }, b: { ...input.b, mapping } }),
      ).toEqual({
        status: "INCONCLUSIVE",
        issues: [{ code: "invalid_prepared_input" }],
      });
    }
  });

  test("rejects a stale measure position even if the replacement column has the same sum", () => {
    const table = source("id,m,alternate\nx,1,2\ny,2,1");
    const input = prepareTables(table, table, both);
    assert.equal(input.status, "READY");
    const a = { ...input.a, mapping: { ...basic, measure: 3 } };
    expect(buildLedger({ ...input, a })).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ code: "invalid_prepared_input" }],
    });
  });

  test("a balanced change in prepared units cannot detach an entry from its source cells", () => {
    const input = prepare("x,1.00\ny,2.00", "x,1\ny,2");
    const rows = input.b.rows.map((r) => ({ ...r, units: r.units + (r.row === 1 ? 1n : -1n) }));
    expect(buildLedger({ ...input, b: { ...input.b, rows } })).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ code: "invalid_prepared_input" }],
    });
  });
});
