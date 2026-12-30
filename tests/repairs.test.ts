import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { expect, test, vi } from "vitest";
import * as ledgerModule from "../packages/engine/src/ledger.js";
import {
  buildLedger,
  convertUnitsExactly,
  parseInstant,
  planRepairs,
  prepareTables,
  type LedgerOptions,
  type PreparedTables,
  type Repair,
} from "@gaptrace/engine";
import { readInput } from "../apps/shared/input.js";

const file = (dir: string, side: string) => readFileSync(`fixtures/${dir}/${side}.csv`, "utf8");
const map = { keys: [1], measure: 2 };
function table(csv: string) {
  const parsed = readInput(csv, "comma");
  assert.equal(parsed.status, "READY");
  return parsed.table;
}
function pair(a: string, b: string, mapping = map) {
  const input = prepareTables(table(a), table(b), { a: mapping, b: mapping });
  assert.equal(input.status, "READY");
  return input;
}
function plan(input: PreparedTables, side: "a" | "b" = "b", options: LedgerOptions = {}) {
  const result = planRepairs(input, options, side);
  assert.equal(result.status, "READY");
  return result;
}
function predict(p: ReturnType<typeof plan>, selected: readonly Repair[] = p.repairs) {
  const prediction = p.predict(selected);
  assert.equal(prediction.status, "PREDICTED");
  return prediction;
}
const offset = () => pair(file("understand/offset", "a"), file("understand/offset", "b"));
const mixed = () => pair(file("repairs", "a"), file("repairs", "b"));

test("A01 predicts B = 105 before rerunning. Only E01 is removable, E02 stays missing", () => {
  const input = offset();
  const original = structuredClone(input);
  const p = plan(input);
  expect(p.repairs).toEqual([
    { kind: "duplicate", entry: 4, side: "b", row: 2, before: 12500n, after: null, copyOf: 1 },
  ]);
  const preview = predict(p);
  expect(preview.prediction).toEqual({ a: 23000n, b: 10500n, gap: -12500n });
  const measured = preview.rerun();
  expect(measured).toMatchObject({
    status: "TESTED",
    a: 23000n,
    b: 10500n,
    gap: -12500n,
    gross: 12500n,
    rows: { a: 3, b: 2 },
    differences: 1,
    matchedWithWarnings: 0,
    unresolved: 0,
  });
  expect(preview.rerun()).toEqual(measured);
  expect(input).toEqual(original);
  expect(buildLedger(input)).toMatchObject({ gap: 0n, gross: 25000n });
  expect(plan(input, "a").repairs).toHaveLength(0);
});

test("R01 count warned matches once after the repair even if every amount agrees", () => {
  const period = { start: "2026-01-01T00:00:00Z", end: "2027-01-01T00:00:00Z" };
  const options = { windows: { a: period, b: period } };
  const csv = (amount: number) =>
    `id,amount,time\nx,${amount},2025-01-01T00:00:00Z\ny,2,invalid\ny,3,invalid`;
  const columns = { ...map, date: 3 };
  const input = pair(csv(1), csv(-1), columns);
  const measured = predict(plan(input, "b", options)).rerun();
  // x has a period warning. Each y has both a period and a repeated-key warning.
  expect(measured).toMatchObject({
    status: "TESTED", gap: 0n, gross: 0n, differences: 0, matchedWithWarnings: 3,
  });
});

test("A21 refuses a repeated target, a fabricated insert, stale handles and an empty selection", () => {
  const p = plan(offset());
  const first = p.repairs[0];
  assert.ok(first);
  expect(p.predict([first, first])).toEqual({ status: "INCONCLUSIVE", reason: "overlap" });
  expect(p.predict([])).toMatchObject({ status: "INCONCLUSIVE" });
  for (const selected of [
    plan(offset()).repairs,
    [{ ...first, after: 0n }],
    [{ ...first, row: 4, kind: "insert" }],
    [undefined],
  ])
    expect(p.predict(selected as Repair[])).toMatchObject({ status: "INCONCLUSIVE" });
  expect(planRepairs({ status: "INCONCLUSIVE", issues: [] }, {}, "b")).toMatchObject({
    status: "INCONCLUSIVE",
  });
  const input = offset();
  expect(planRepairs({ ...input, gap: 1n }, {}, "b")).toMatchObject({ status: "INCONCLUSIVE" });
  expect(planRepairs(input, {}, "x" as "a")).toMatchObject({ status: "INCONCLUSIVE" });
});

test("the staged confirmation is bound to a private snapshot and an immutable selection", () => {
  const input = offset();
  const p = plan(input);
  const edits = [...p.repairs];
  const preview = predict(p, edits);
  edits.length = 0;
  const record = input.b.rows[0];
  assert.ok(record);
  (record.cells as string[])[0] = "OTHER";
  expect(preview.rerun()).toMatchObject({ status: "TESTED", gap: -12500n });
  expect(planRepairs(input, {}, "b").status).toBe("INCONCLUSIVE");
  assert.ok(Object.isFrozen(p.repairs[0]) && Object.isFrozen(preview.prediction));
});

test("the mixed fixture supports partial and complete sets with explicit direction", () => {
  const input = mixed();
  const original = structuredClone(input);
  const p = plan(input);
  expect(buildLedger(input)).toMatchObject({ gap: 0n, gross: 94n, explained: 77n });
  expect(p.repairs).toHaveLength(5);
  for (const [kind, gap, gross] of [
    ["factor", -35n, 59n],
    ["sign", 30n, 64n],
    ["duplicate", -12n, 82n],
    ["all", -17n, 17n],
  ] as const) {
    const chosen = p.repairs.filter((e) => kind === "all" || kind === e.kind);
    const result = predict(p, chosen);
    expect(result.prediction).toEqual({ a: 114n, b: 114n + gap, gap });
    expect(result.rerun()).toMatchObject({ status: "TESTED", gap, gross });
  }
  expect(p.repairs.find((e) => e.row === 1)).toMatchObject({
    kind: "factor",
    numerator: 2n,
    denominator: 3n,
    before: 15n,
    after: 10n,
  });
  const left = plan(input, "a");
  expect(left.repairs).toHaveLength(4);
  expect(left.repairs.find((e) => e.row === 1)).toMatchObject({
    numerator: 3n,
    denominator: 2n,
    before: 10n,
    after: 15n,
  });
  expect(predict(left).rerun()).toMatchObject({ status: "TESTED", gap: -5n, gross: 29n });
  expect(input).toEqual(original);
});

test("A17 filtering a partial November export leaves −80. Only re-extracting from source restores C01", () => {
  const local = { start: "2026-11-01T00:00:00+07:00", end: "2026-12-01T00:00:00+07:00" };
  const utc = { start: "2026-11-01T00:00:00Z", end: "2026-12-01T00:00:00Z" };
  const mapping = { keys: [1], date: 2, measure: 3 };
  const load = (name: string) => file("understand/cutoff", name);
  const extract = (csv: string) =>
    csv
      .trim()
      .split("\n")
      .filter((line, i) => {
        if (!i) return true;
        const t = parseInstant(line.split(",")[1]);
        assert.ok(t !== undefined);
        const start = parseInstant(local.start),
          end = parseInstant(local.end);
        assert.ok(start !== undefined && end !== undefined);
        return t >= start && t < end;
      })
      .join("\n");
  const original = pair(load("a"), load("b"), mapping);
  const choices = { windows: { a: local, b: utc } };
  expect(buildLedger(original, choices)).toMatchObject({ gap: -3000n, gross: 13000n });
  const p = plan(original, "b", choices);
  expect(p.repairs).toHaveLength(0);
  expect(p.predict([{ kind: "restore", row: 4 } as unknown as Repair]).status).toBe("INCONCLUSIVE");
  const recheck = (csv: string) =>
    buildLedger(pair(load("a"), extract(csv), mapping), { windows: { a: local, b: local } });
  expect(recheck(load("b"))).toMatchObject({ gap: -8000n, gross: 8000n });
  expect(recheck(load("source"))).toMatchObject({ gap: 0n, gross: 0n });
});

test("a conflicting ratio, hints, ambiguous repeats, collisions and totals mode offer no such repair", () => {
  const a = "id,amount\n";
  for (const [x, y] of [
    ["x,10\ny,20", "x,15\ny,30"],
    ["x,10\ny,20\nz,40", "x,15\ny,30\nz,61"],
    ["x,15", "x,-14"],
    ["x,12", "x,12\nx,13"],
    ["x,17", "y,17"],
  ] as const)
    expect(plan(pair(a + x, a + y)).repairs).toEqual([]);
  const h = "id,amount,memo\n";
  expect(plan(pair(`${h}x,5,A`, `${h}x,5,A\nx,5,B`)).repairs).toEqual([]);
  expect(
    plan(pair(`${a}1,10\n01,20`, `${a}1,-10`), "b", { normalize: { leadingZeros: true } }).repairs,
  ).toEqual([]);
  expect(plan(mixed(), "b", { grain: "aggregate" }).repairs).toEqual([]);
});

test("fractional minor units and nonpositive or zero divisors cannot be rounded into a repair", () => {
  expect(convertUnitsExactly(-9n, 2n, 3n)).toBe(-6n);
  for (const [n, d] of [
    [2n, 3n],
    [0n, 1n],
    [1n, 0n],
    [-1n, 1n],
    [1n, -1n],
  ] as const)
    expect(convertUnitsExactly(1n, n, d)).toBeUndefined();
});

test("the rerun retains comma decimals, scale 12, mapped columns and zero-gross alerts", () => {
  const h = "id,amount,extra\n";
  const input = pair(
    `${h} r,"9007199254740992,000000000001",a\nz,0,x`,
    `${h}r,"-9007199254740992,000000000001",a\nz,0,x\nz,0,x`,
  );
  const p = plan(input, "b", { normalize: { trim: true } });
  expect(p.repairs).toHaveLength(2);
  expect(predict(p).rerun()).toMatchObject({
    status: "TESTED",
    gap: 0n,
    gross: 0n,
    differences: 1,
    unresolved: 0,
  });
  expect(
    predict(
      p,
      p.repairs.filter((e) => e.kind === "sign"),
    ).rerun(),
  ).toMatchObject({ differences: 2, gross: 0n });
});

test("generated sets match a separate fresh ledger on both sides, including reversed selection order", () => {
  const n = fc.bigInt({ min: 1n, max: 10n ** 22n });
  return fc.assert(
    fc.property(
      n,
      n,
      fc.bigInt({ min: -500n, max: 500n }),
      fc.integer({ min: 1, max: 31 }),
      fc.boolean(),
      (base, sign, duplicate, mask, swap) => {
        const a = [base * 2n, (base + 1n) * 2n, (base + 2n) * 2n, sign, duplicate, 17n];
        const b = [base * 3n, (base + 1n) * 3n, (base + 2n) * 3n, -sign, duplicate, duplicate];
        const csv = (values: bigint[], keys: number[]) =>
          `id,amount\n${values.map((v, i) => `k${keys[i]},${v}`).join("\n")}`;
        const left = csv(a, [0, 1, 2, 3, 4, 5]),
          right = csv(b, [0, 1, 2, 3, 4, 4]);
        const make = (other: string) => (swap ? pair(other, left) : pair(left, other));
        const original = make(right);
        const p = plan(original, swap ? "a" : "b");
        const selected = p.repairs.filter((e) => mask & (1 << (e.row === 6 ? 4 : e.row - 1)));
        const copy = b.slice();
        for (let i = 0; i < 4; i++)
          if (mask & (1 << i)) {
            const value = a[i];
            assert.ok(value !== undefined);
            copy[i] = value;
          }
        if (mask & 16) copy.pop();
        const oracle = buildLedger(make(csv(copy, [0, 1, 2, 3, 4, 4])));
        assert.equal(oracle.status, "READY");
        const preview = predict(p, selected);
        expect(preview.prediction).toEqual({ a: oracle.a.sum, b: oracle.b.sum, gap: oracle.gap });
        const measured = preview.rerun();
        expect(measured).toMatchObject({ status: "TESTED", gap: oracle.gap, gross: oracle.gross });
        expect(predict(p, selected.reverse()).rerun()).toEqual(measured);
        expect(original).toEqual(make(right));
      },
    ),
    { seed: 160018, numRuns: 200 },
  );
});

test("a plan snapshots confirmed field values even when object spread would omit them", () => {
  const input = pair("id,amount\n x,1", "id,amount\nx,-1");
  const normalize = Object.defineProperty({}, "trim", { value: true });
  const preview = predict(plan(input, "b", { normalize }));
  expect(preview.rerun()).toMatchObject({ status: "TESTED", gap: 0n, gross: 0n, differences: 1 });
  const hidden = <T extends object>(obj: T, key: keyof T) =>
    Object.defineProperty(obj, key, { enumerable: false });
  hidden(input.b.format, "decimal");
  hidden(input.a.mapping, "measure");
  expect(predict(plan(input, "b", hidden({ normalize }, "normalize"))).rerun()).toMatchObject({
    status: "TESTED",
    gap: 0n,
    gross: 0n,
    differences: 1,
  });
});

test("a mismatched fresh ledger cannot be reported as a tested prediction", () => {
  const input = offset();
  const original = buildLedger(input);
  assert.equal(original.status, "READY");
  const preview = predict(plan(input));
  // Fault injection after prediction. A cached original or even the right gap
  // with the wrong side totals must fail closed.
  const build = vi.spyOn(ledgerModule, "buildLedger");
  try {
    for (const gap of [original.gap, preview.prediction.gap]) {
      build.mockReturnValueOnce({ ...original, gap });
      expect(preview.rerun()).toEqual({ status: "INCONCLUSIVE", reason: "prediction_mismatch" });
    }
    build.mockReturnValueOnce({ status: "INCONCLUSIVE", issues: [] });
    expect(preview.rerun()).toEqual({ status: "INCONCLUSIVE", reason: "rerun_failed" });
  } finally {
    build.mockRestore();
  }
});
