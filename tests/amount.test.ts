import { parseAmount, parseAmountColumns } from "@gaptrace/engine";
import { describe, expect, test } from "vitest";

const dot = { decimal: "dot", group: "none" } as const;
const us = { decimal: "dot", group: "comma" } as const;
const eu = { decimal: "comma", group: "dot" } as const;

describe("explicit amount grammar", () => {
  test("preserves a 38-digit signed integer with all 12 fractional digits", () => {
    const raw = `-${"9".repeat(38)}.012345678901`;
    expect(parseAmount(raw, dot, 12)).toEqual({
      ok: true,
      units: -BigInt(`${"9".repeat(38)}012345678901`),
    });
  });

  test("normalizes negative zero and right-pads fractions without rounding", () => {
    expect(parseAmount(" \t-000.00\t ", dot, 2)).toEqual({ ok: true, units: 0n });
    expect(parseAmount("-1.234,5", eu, 2)).toEqual({ ok: true, units: -123450n });
    expect(parseAmount("001,234.50", us, 4)).toEqual({ ok: true, units: 12345000n });
    expect(parseAmount("0001", dot, 0)).toEqual({ ok: true, units: 1n });
  });

  test("rejects over-precision even when discarded digits would be zeros", () => {
    for (const [raw, scale] of [
      ["1.000", 2],
      ["1.0", 0],
      ["1.0000000000000", 12],
    ] as const) {
      expect(parseAmount(raw, dot, scale)).toEqual({ ok: false, code: "precision" });
    }
    expect(parseAmount("0".repeat(39), dot, 0)).toEqual({ ok: false, code: "integer_too_long" });
  });

  test("invalid configuration cannot fall through to a default", () => {
    for (const scale of [-1, 0.5, 13, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(parseAmount("1", dot, scale)).toEqual({ ok: false, code: "invalid_scale" });
      expect(parseAmountColumns(["1"], ["2"], { scale })).toMatchObject({
        status: "INCONCLUSIVE",
        issues: [{ code: "invalid_scale" }],
      });
    }
    const conflict = { decimal: "comma", group: "comma" } as const;
    expect(parseAmount("1", conflict, 2)).toEqual({ ok: false, code: "invalid_format" });
    expect(parseAmountColumns(["1"], ["1"], { b: conflict })).toMatchObject({
      status: "INCONCLUSIVE",
      issues: [{ side: "b", code: "invalid_format" }],
    });
  });

  test("rejects invalid signs, grouping, whitespace, digits and exponent notation", () => {
    for (const raw of [
      "",
      "\t ",
      "NaN",
      "+1",
      "-",
      ".5",
      "1.",
      "1e4",
      "1.2.3",
      "(2)",
      "12,34",
      "1,,234",
      "1234,567",
      "1,234.0,00",
      "1 234",
      "−1",
      "１",
      "١",
      "€2",
      "1\n",
      "\r1",
      "1\u00a0",
      "\ufeff9",
      "1\0",
      `1${" ".repeat(50_000)}2`,
    ]) {
      expect(parseAmount(raw, us, 2).ok).toBe(false);
    }
    expect(parseAmount("1,234", dot, 2).ok).toBe(false);
  });
});

describe("whole-column interpretation", () => {
  test("A09 asks for a choice before totaling, even if a fixed scale would discard a reading", () => {
    for (const options of [{}, { scale: 2 }]) {
      const result = parseAmountColumns(["1,234"], ["2"], options);
      expect(result).toMatchObject({
        status: "INCONCLUSIVE",
        issues: [
          {
            side: "a",
            code: "ambiguous_format",
            choices: expect.arrayContaining([us, { decimal: "comma", group: "none" }]),
          },
        ],
      });
      expect(result).not.toHaveProperty("gap");
    }
    expect(parseAmountColumns(["1,234"], ["2"], { a: us })).toMatchObject({
      status: "READY",
      scale: 0,
      gap: -1232n,
    });
    expect(parseAmountColumns(["1,234"], ["2"], { a: eu })).toMatchObject({
      status: "READY",
      scale: 3,
      gap: 766n,
    });
  });

  test("uses the entire column independently of order and selects one shared scale", () => {
    const a = ["1,234", "-0.50", "0"];
    const b = ["1.234,5000"];
    for (const rows of [a, [...a].reverse()]) {
      const r = parseAmountColumns(rows, b);
      expect(r).toMatchObject({
        status: "READY",
        scale: 4,
        a: { format: us, sum: 12335000n },
        b: { format: eu, sum: 12345000n },
        gap: 10000n,
      });
    }
  });

  test("collapses equivalent choices for plain integers and preserves observed precision", () => {
    expect(parseAmountColumns(["0", "-2"], ["2"])).toMatchObject({
      status: "READY",
      scale: 0,
      a: { format: dot, units: [0n, -2n] },
      b: { format: dot },
      gap: 4n,
    });
    expect(parseAmountColumns(["0,000"], ["0"])).toMatchObject({ status: "INCONCLUSIVE" });
    expect(parseAmountColumns(["0,000"], ["0"], { scale: 3 })).toMatchObject({
      status: "READY",
      scale: 3,
      gap: 0n,
    });
  });

  test("A08 cancels decimal fractions and preserves a cent above MAX_SAFE_INTEGER", () => {
    expect(parseAmountColumns(["0.10", "0.20"], ["0.30"])).toMatchObject({
      status: "READY",
      scale: 2,
      a: { units: [10n, 20n], sum: 30n },
      b: { sum: 30n },
      gap: 0n,
    });
    expect(parseAmountColumns(["9007199254740992.01"], ["9007199254740992.02"])).toMatchObject({
      status: "READY",
      scale: 2,
      gap: 1n,
    });
    expect(parseAmountColumns(["-40.25"], ["40.25"])).toMatchObject({
      status: "READY",
      gap: 8050n,
    });
  });

  test("mixed separators in one column are never resolved row by row", () => {
    const r = parseAmountColumns(["0", "1,234.56", "1.234,56"], ["2"]);
    expect(r).toMatchObject({
      status: "INCONCLUSIVE",
      issues: [
        {
          side: "a",
          code: "mixed_format",
          rows: [2, 3],
        },
      ],
    });
  });

  test("A10 reports every bad row on both sides without disclosing data or partial totals", () => {
    const r = parseAmountColumns(["10", "", "secret-amount", "3.210"], ["1", "NaN"], {
      a: dot,
      b: dot,
      scale: 2,
    });
    expect(r).toEqual({
      status: "INCONCLUSIVE",
      issues: [
        { side: "a", row: 2, code: "blank" },
        { side: "a", row: 3, code: "syntax" },
        { side: "a", row: 4, code: "precision" },
        { side: "b", row: 2, code: "syntax" },
      ],
    });
    expect(parseAmountColumns([], ["1"])).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ side: "a", code: "empty_column" }],
    });
    expect(parseAmountColumns(["1.25", "bad"], ["1.00", "\t"])).toEqual({
      status: "INCONCLUSIVE",
      issues: [
        { side: "a", row: 2, code: "syntax" },
        { side: "b", row: 2, code: "blank" },
      ],
    });
  });
});

describe("review regressions", () => {
  test("a missing cell is a row error with or without an explicit profile", () => {
    const sparse = new Array<string>(2);
    sparse[1] = "12.34";
    for (const options of [{}, { a: dot }]) {
      expect(parseAmountColumns(sparse, ["0"], options)).toEqual({
        status: "INCONCLUSIVE",
        issues: [{ side: "a", row: 1, code: "syntax" }],
      });
    }
  });

  test("untrusted runtime inputs never coerce a non-string to money", () => {
    const invalid = JSON.parse('[42, null, true, {}, ["1"]]');
    expect(parseAmountColumns(invalid, ["0"])).toEqual({
      status: "INCONCLUSIVE",
      issues: [1, 2, 3, 4, 5].map((row) => ({ side: "a", row, code: "syntax" })),
    });
  });

  test("only resolved separators survive in the output and later caller edits have no effect", () => {
    const format = { decimal: "dot", group: "none", extra: "private" } as const;
    const result = parseAmountColumns(["1.25"], ["0"], { a: format });
    Object.assign(format, { group: "comma" });
    expect(result.status).toBe("READY");
    if (result.status === "READY") expect(result.a.format).toStrictEqual(dot);
  });

  test("a shared scale from the other column resolves only equivalent zero readings", () => {
    expect(parseAmountColumns(["0,000"], ["1.2340"])).toMatchObject({
      status: "READY",
      scale: 4,
      gap: 12340n,
    });
    expect(parseAmountColumns(["1.2340"], ["-0,000"])).toMatchObject({
      status: "READY",
      scale: 4,
      gap: -12340n,
    });
    expect(parseAmountColumns(["0,000"], ["0.000"])).toMatchObject({ status: "INCONCLUSIVE" });
    expect(parseAmountColumns(["1,234", "-1,234"], ["0.0000"])).toMatchObject({
      status: "INCONCLUSIVE",
      issues: [{ side: "a", code: "ambiguous_format" }],
    });
  });
});
