import { type AmountFormat, parseAmountColumns } from "@gaptrace/engine";
import * as fc from "fast-check";
import { expect, test } from "vitest";

const formats = fc.constantFrom(
  { decimal: "dot", group: "none" },
  { decimal: "dot", group: "comma" },
  { decimal: "comma", group: "none" },
  { decimal: "comma", group: "dot" },
);

// Generate integer answers first. Only the fixture renderer sees the separators.
function render(units: bigint, scale: number, format: AmountFormat) {
  const magnitude = units < 0n ? -units : units;
  const base = 10n ** BigInt(scale);
  let integer = (magnitude / base).toString();
  if (format.group !== "none") {
    integer = integer.replace(/\B(?=(\d{3})+(?!\d))/g, format.group === "dot" ? "." : ",");
  }
  const mark = format.decimal === "dot" ? "." : ",";
  const fraction = (magnitude % base).toString().padStart(scale, "0");
  return (units < 0n ? "-" : "") + integer + (scale ? mark + fraction : "");
}

const columns = fc.tuple(formats, fc.integer({ min: 0, max: 12 })).chain(([format, scale]) => {
  const limit = 10n ** BigInt(38 + scale) - 1n;
  return fc
    .array(fc.bigInt({ min: -limit, max: limit }), { minLength: 1, maxLength: 16 })
    .map((units) => ({
      format,
      scale,
      units,
      rows: units.map((amount) => render(amount, scale, format)),
      sum: units.reduce((total, amount) => total + amount, 0n),
    }));
});

test("signed totals at a shared scale are exact and exchanging sides negates the gap", async () => {
  await fc.assert(
    fc.property(columns, columns, (a, b) => {
      const scale = Math.max(a.scale, b.scale);
      const sumA = a.sum * 10n ** BigInt(scale - a.scale);
      const sumB = b.sum * 10n ** BigInt(scale - b.scale);
      const result = parseAmountColumns(a.rows, b.rows, { a: a.format, b: b.format });
      const reverse = parseAmountColumns(b.rows, a.rows, { a: b.format, b: a.format });
      expect(result).toMatchObject({
        status: "READY",
        scale,
        a: { sum: sumA },
        b: { sum: sumB },
        gap: sumB - sumA,
      });
      expect(reverse).toMatchObject({ status: "READY", scale, gap: sumA - sumB });
    }),
    { seed: 42001, numRuns: 500 },
  );
});

test("a decisive decimal resolves the whole column in either row order", async () => {
  await fc.assert(
    fc.property(columns, (col) => {
      const marker = col.format.decimal === "dot" ? "0.00" : "0,00";
      const scale = Math.max(2, col.scale);
      const expected = col.units.map((amount) => amount * 10n ** BigInt(scale - col.scale));
      for (const [rows, units] of [
        [
          [...col.rows, marker],
          [...expected, 0n],
        ],
        [
          [marker, ...col.rows.toReversed()],
          [0n, ...expected.toReversed()],
        ],
      ] as const) {
        expect(parseAmountColumns(rows, ["0"])).toMatchObject({
          status: "READY",
          scale,
          a: { units },
        });
      }
    }),
    { seed: 42002, numRuns: 500 },
  );
});

test("one separator and exactly three following digits can represent two different amounts", async () => {
  await fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 999 }),
      fc.constantFrom(".", ","),
      fc.integer({ min: 0, max: 999 }),
      (whole, mark, tail) => {
        const raw = `-${whole}${mark}${String(tail).padStart(3, "0")}`;
        const result = parseAmountColumns(["0", raw], ["1.00"]);
        expect(result).toMatchObject({
          status: "INCONCLUSIVE",
          issues: [{ side: "a", code: "ambiguous_format" }],
        });
        expect(result).not.toHaveProperty("gap");
      },
    ),
    { seed: 42003, numRuns: 500 },
  );
});

test("one extra fractional zero invalidates the entire run at a fixed scale", async () => {
  await fc.assert(
    fc.property(columns, (col) => {
      const mark = col.format.decimal === "dot" ? "." : ",";
      const invalid = `1${mark}${"0".repeat(col.scale + 1)}`;
      const result = parseAmountColumns(["1"], [...col.rows, invalid], {
        b: col.format,
        scale: col.scale,
      });
      expect(result).toEqual({
        status: "INCONCLUSIVE",
        issues: [{ side: "b", row: col.rows.length + 1, code: "precision" }],
      });
    }),
    { seed: 42004, numRuns: 500 },
  );
});
