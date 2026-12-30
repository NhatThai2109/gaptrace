import { expect, test } from "vitest";
import type { LedgerEntry } from "@gaptrace/engine";
import { amount, coverage, indexFindings, waterfall } from "../apps/web/src/waterfall.js";

test("TradePulse primary counts exhaust six rows and ignore the supporting copy", () => {
  const entries: LedgerEntry[] = [
    { a: [1], b: [1], cause: "matched", delta: 0n },
    { a: [2], b: [], cause: "only_a", delta: -12500n },
    { a: [3], b: [3], cause: "matched", delta: 0n },
    { a: [], b: [2], cause: "duplicate", delta: 12500n, copyOf: { side: "b", row: 1 } },
  ];
  const { groups, indices } = indexFindings(entries);
  expect(groups).toEqual([
    { finding: "duplicate", count: 1, rows: 1, net: 12500n, gross: 12500n },
    { finding: "only_a", count: 1, rows: 1, net: -12500n, gross: 12500n },
    { finding: "matched", count: 2, rows: 4, net: 0n, gross: 0n },
  ]);
  expect(indexFindings(entries.toReversed()).groups).toEqual(groups);
  expect(indices.get("matched")).toEqual([0, 2]);
  expect(waterfall(23000n, groups).steps.map((s) => s.to)).toEqual([
    23000n,
    35500n,
    23000n,
    23000n,
  ]);
});

test("a zero-net finding retains gross and zero-money shifts remain separate from cutoffs", () => {
  const { groups } = indexFindings([
    { a: [1], b: [2], cause: "sign", delta: 10n },
    { a: [2], b: [1], cause: "sign", delta: -10n },
    { a: [3], b: [3], cause: "date_cutoff", delta: 0n, shift: { offsetNs: 1n, support: 3 } },
    { a: [4], b: [], cause: "date_cutoff", delta: 0n },
  ]);
  expect(groups.map((g) => g.finding)).toEqual(["sign", "time_shift", "date_cutoff"]);
  expect(groups[0]).toMatchObject({ net: 0n, gross: 20n, count: 2, rows: 4 });
  const { steps, position } = waterfall(0n, groups);
  expect(steps).toHaveLength(5);
  expect(steps.map((s) => position(s.to))).toEqual([50, 50, 50, 50, 50]);
});

test("the zero axis includes credits, crossings, huge integers and a subpixel change", () => {
  const base = 10n ** 47n;
  const { groups } = indexFindings([
    { a: [], b: [1], cause: "only_b", delta: 2n * base },
    { a: [1], b: [2], cause: "changed", delta: 1n },
  ]);
  const { position, steps } = waterfall(-base, groups);
  expect(steps.map((s) => s.to)).toEqual([-base, 1n - base, base + 1n, base + 1n]);
  expect(steps.map((s) => position(s.to))).toEqual([2, 2, 98, 98]);
  expect(position(0n)).toBeLessThanOrEqual(50);
  expect(position(0n)).toBeGreaterThan(49);
  expect(amount(steps[2]?.to ?? 0n, 12)).toBe(
    "100,000,000,000,000,000,000,000,000,000,000,000.000000000001",
  );
});

test("grouped coverage cannot round a residual to full or a nonzero amount to zero", () => {
  const gross = 10n ** 48n;
  expect(coverage(0n, 0n)).toBe("N/A");
  expect(coverage(0n, gross)).toBe("0%");
  expect(coverage(1n, gross)).toBe("<0.1%");
  expect(coverage(2n, 3n)).toBe("66.7%");
  expect(coverage(gross - 1n, gross)).toBe(">99.9%");
  expect(coverage(gross, gross)).toBe("100%");
});
