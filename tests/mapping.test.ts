import { readFileSync } from "node:fs";
import { prepareTables, suggestColumns, type Table, type ColumnMapping } from "@gaptrace/engine";
import { readInput } from "../apps/shared/input.js";
import { describe, expect, test } from "vitest";

function table(text: string | Uint8Array, delimiter: "comma" | "tab" = "comma"): Table {
  const result = readInput(text, delimiter);
  if (result.status !== "READY") throw Error(result.issue.code);
  return result.table;
}

const basic = { keys: [1], measure: 2 };
const both = { a: basic, b: basic };
const clean = table("id,amount\n001,2.50");

describe("column suggestions are hints only", () => {
  test("profiles every original value, keeping leading zero IDs and regional decimals", () => {
    const source = table(" Ghi chú \tMã giao dịch\tSố tiền\nA\t0017\t1.234,50\n\t017\t-20", "tab");
    expect(suggestColumns(source)).toMatchObject({
      key: 2,
      measure: 3,
      columns: [
        { column: 1, populated: 1, distinct: 1, numeric: 0 },
        { column: 2, populated: 2, distinct: 2, numeric: 2 },
        { column: 3, populated: 2, distinct: 2, numeric: 2 },
      ],
    });
  });

  test("suggests a repeated event ID without discarding its duplicate", () => {
    const source = table("event_id,amount,notes\nE01,125,a\nE01,125,b\nR03,-20,c");
    expect(suggestColumns(source)).toMatchObject({ key: 1, measure: 2 });
  });

  test("uses coverage and uniqueness for unnamed candidates and abstains on ties", () => {
    const clear = table("a,b,c\nz,10,\ny,20,\nx,10,z");
    expect(suggestColumns(clear)).toMatchObject({ key: 1, measure: 2 });
    const tied = table("x,y,id\n1,3,k1\n2,4,k2");
    expect(suggestColumns(tied)).toMatchObject({ key: 3, measure: null });
    const ambiguous = table("x,y\n1,2\n3,4");
    expect(suggestColumns(ambiguous)).toMatchObject({ key: null, measure: null });
    expect(suggestColumns(table("id,amount\na,\nb,bad"))).toMatchObject({ key: 1, measure: null });
  });
});

describe("explicit column positions and exact amounts", () => {
  test("maps independent sources, preserves every cell and copies the override", () => {
    const a = table(
      'id,amount,region,actual,date\nx,1,HN,"1.234,50",2026-02-01\ny,2,HN,-1,2026-02-02',
    );
    const b = table("value\tregion\tid\n1,234.51\tHN\tx", "tab");
    expect(suggestColumns(a)).toMatchObject({ measure: 2 });
    const override = { keys: [3, 1], measure: 4, date: 5 };
    const result = prepareTables(a, b, { a: override, b: { keys: [2, 3], measure: 1 } });
    override.keys.reverse();
    override.measure = 2;
    expect(result).toMatchObject({
      status: "READY",
      scale: 2,
      gap: 101n,
      a: {
        sum: 123350n,
        mapping: { keys: [3, 1], measure: 4, date: 5 },
        format: { decimal: "comma", group: "dot" },
        rows: [
          {
            row: 1,
            key: ["HN", "x"],
            cells: ["x", "1", "HN", "1.234,50", "2026-02-01"],
            units: 123450n,
          },
          { row: 2, key: ["HN", "y"], units: -100n },
        ],
      },
      b: { sum: 123451n, rows: [{ row: 1, key: ["HN", "x"], units: 123451n }] },
    });
  });

  test("raw composite keys stay distinct across spaces, delimiters and Unicode forms", () => {
    const source = table(
      "code,part,amount\na|b,c,1\na,b|c,1\n 001 ,é,0\n001,e\u0301,0\n\u00a0,世界,-1",
    );
    const mapping = { keys: [1, 2], measure: 3 };
    const result = prepareTables(source, source, { a: mapping, b: mapping });
    expect(result.status).toBe("READY");
    if (result.status !== "READY") return;
    expect(result.a.rows.map((row) => row.key)).toEqual([
      ["a|b", "c"],
      ["a", "b|c"],
      [" 001 ", "é"],
      ["001", "e\u0301"],
      ["\u00a0", "世界"],
    ]);
    expect(result.gap).toBe(0n);
  });

  test("checks actual promotion claim bytes with numeric readiness only", () => {
    const from = (name: string) => table(readFileSync(`fixtures/understand/offset/${name}.csv`));
    const result = prepareTables(from("a"), from("b"), both);
    expect(result).toMatchObject({
      status: "READY",
      scale: 2,
      gap: 0n,
      a: { sum: 23000n },
      b: {
        sum: 23000n,
        rows: [
          { row: 1, key: ["E01"], units: 12500n },
          { row: 2, key: ["E01"], units: 12500n },
          { row: 3, key: ["R03"], units: -2000n },
        ],
      },
    });
    expect(result).not.toHaveProperty("ledger");
  });

  test("surfaces conflicting conventions with side, column and logical row numbers", () => {
    const a = table('notes,key,n\n"hello\nthere",01,"1,234.56"\n,02,4\n,03,"1.234,56"');
    const b = table("id,amount\n01,1\n02,private");
    const result = prepareTables(a, b, { a: { keys: [2], measure: 3 }, b: basic });
    expect(result).toEqual({
      status: "INCONCLUSIVE",
      issues: [
        { side: "a", column: 3, code: "mixed_format", rows: [1, 3] },
        { side: "b", column: 2, code: "syntax", row: 2 },
      ],
    });
  });

  test("empty keys cannot hide invalid amounts or shift their locations", () => {
    const input = table('id,amount\n"\t ",1\n001,\n,abc');
    const result = prepareTables(clean, input, both);
    expect(result).toEqual({
      status: "INCONCLUSIVE",
      issues: expect.arrayContaining([
        { side: "b", code: "missing_key", column: 1, row: 1 },
        { side: "b", code: "missing_key", column: 1, row: 3 },
        { side: "b", code: "blank", column: 2, row: 2 },
        { side: "b", code: "syntax", column: 2, row: 3 },
      ]),
    });
  });

  test("an ambiguous TSV needs explicit format selection even with a fixed scale", () => {
    const source = table("id\tamount\n001\t1,234", "tab");
    expect(prepareTables(source, clean, both, { scale: 2 })).toMatchObject({
      status: "INCONCLUSIVE",
      issues: [{ side: "a", code: "ambiguous_format", column: 2 }],
    });
    expect(
      prepareTables(source, clean, both, { scale: 2, a: { decimal: "dot", group: "comma" } }),
    ).toMatchObject({
      status: "READY",
      gap: -123150n,
      a: { sum: 123400n },
    });
    expect(
      prepareTables(source, clean, both, { scale: 2, a: { decimal: "comma", group: "none" } }),
    ).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ side: "a", code: "precision", row: 1, column: 2 }],
    });
  });

  test("rejects missing, repeated, fractional and out-of-bounds positions before use", () => {
    const invalid: ColumnMapping[] = [
      { keys: [], measure: 2 },
      { keys: [1, 1], measure: 2 },
      { keys: [1], measure: 1 },
      { keys: [0], measure: 2 },
      { keys: [1], measure: 2.5 },
      { keys: [1], measure: 3 },
      { keys: [Number.NaN], measure: 2 },
      { ...basic, date: 2 },
      { ...basic, category: 3 },
      { keys: new Array<number>(1), measure: 2 },
    ];
    for (const map of invalid) {
      const res = prepareTables(clean, clean, { a: basic, b: map });
      expect(res).toEqual({
        status: "INCONCLUSIVE",
        issues: [{ side: "b", code: "invalid_mapping" }],
      });
    }
    expect(
      prepareTables(table("id,amount,sku\n01,2,x"), clean, {
        a: { keys: [1, 3], measure: 2 },
        b: basic,
      }),
    ).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ code: "key_arity" }],
    });
  });
});

describe("mapping review regressions", () => {
  test("does not substitute unique notes for an incomplete identifier", () => {
    const source = table("id,amount,notes\n,4,a\ny,3,b");
    expect(suggestColumns(source)).toMatchObject({ key: null, measure: 2 });
  });

  test("does not suggest units sold when a named money column contains a bad cell", () => {
    const source = table("id,amount,qty\nA,30,1\nB,unknown,2");
    expect(suggestColumns(source)).toMatchObject({ key: 1, measure: null });
  });

  test("changing caller-owned arrays cannot detach the evidence from its key and amount", () => {
    const cells = ["0017", "1.00"];
    const headers = ["id", "amount"];
    const source: Table = { delimiter: "comma", headers, rows: [{ row: 1, cells }] };
    const prepared = prepareTables(source, clean, both);
    cells.splice(0, 2, "other", "700");
    headers[0] = "changed";
    expect(prepared).toMatchObject({
      status: "READY",
      a: {
        headers: ["id", "amount"],
        rows: [
          {
            cells: ["0017", "1.00"],
            key: ["0017"],
            units: 100n,
          },
        ],
      },
    });
  });
});

test("invalid host configuration cannot crash or silently enable inference", () => {
  // @ts-expect-error Missing confirmation from an untyped caller
  expect(prepareTables(clean, clean, null)).toEqual({
    status: "INCONCLUSIVE",
    issues: [{ code: "invalid_options" }],
  });
  for (const value of [null, [], "auto"]) {
    // @ts-expect-error Invalid options from an untyped caller
    expect(prepareTables(clean, clean, both, value)).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ code: "invalid_options" }],
    });
  }
});
