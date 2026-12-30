// R01 standalone replay. Run beside the isolated TypeScript build in docs/05-review.md.
// Input amounts in the ledger sweep are integer strings. The decimal probes run separately.
import { strict as assert } from "node:assert";
import {
  parseTable,
  prepareTables,
  buildLedger,
  planRepairs,
  parseAmountColumns,
} from "./dist/index.js";
const serialize = (x) => JSON.stringify(x, (_, v) => (typeof v === "bigint" ? v.toString() : v));
const abs = (x) => (x < 0n ? -x : x),
  sum = (v) => v.reduce((a, b) => a + b, 0n);
const date = (i) => `2026-01-0${i}T00:00:00Z`,
  d1 = date(1),
  d2 = date(2),
  d3 = date(3),
  d4 = date(4);
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }),
  encoder = new TextEncoder();
const table = (x) => {
  const parsed = parseTable(
    encoder.encode(`id\tamt\ttime\tcat\tmemo\n${x.map((c) => c.join("\t")).join("\n")}`),
    "tab",
    (s) => decoder.decode(s),
  );
  assert.equal(parsed.status, "READY");
  return parsed.table;
};
const calls = {
  pairs: 0,
  comparisons: 0,
  offsetWarnings: 0,
  zeroGrossWarnings: 0,
  plans: 0,
  selections: 0,
  duplicate: 0,
  factor: 0,
  sign: 0,
  rejections: 0,
};
const simple = { keys: [1], measure: 2 },
  full = { ...simple, date: 3, category: 4 };
function verify(a, b, mapping, options, mirror = false, repair = false) {
  const prepared = prepareTables(table(a), table(b), { a: mapping, b: mapping });
  assert.equal(prepared.status, "READY");
  const ledger = buildLedger(prepared, options);
  assert.equal(ledger.status, "READY");
  calls.comparisons++;
  const units = (x) => x.map((c) => BigInt(c[1])),
    A = units(a),
    B = units(b);
  assert.equal(ledger.a.sum, sum(A));
  assert.equal(ledger.b.sum, sum(B));
  assert.equal(ledger.gap, sum(B) - sum(A));
  assert.equal(ledger.gap, sum(ledger.entries.map((e) => e.delta)));
  assert.equal(ledger.gross, sum(ledger.entries.map((e) => abs(e.delta))));
  assert.ok(ledger.explained <= ledger.located && ledger.located <= ledger.gross);
  for (const [s, arr] of [
    ["a", a],
    ["b", b],
  ]) {
    const refs = ledger.entries.flatMap((e) => e[s]).sort((x, y) => x - y);
    assert.deepEqual(
      refs,
      arr.map((_, i) => i + 1),
    );
    for (const [i, entry] of ledger.entries.entries())
      for (const id of entry[s]) assert.equal(ledger[s].assignment[id - 1], i + 1);
  }
  if (ledger.gap === 0n && ledger.gross > 0n) {
    assert.ok(ledger.warnings.some((w) => w.code === "offsetting_entries"));
    calls.offsetWarnings++;
  }
  if (ledger.gross === 0n && ledger.entries.some((e) => e.cause !== "matched")) {
    assert.ok(ledger.warnings.some((w) => w.code === "zero_gross_differences"));
    calls.zeroGrossWarnings++;
  }
  // Compare contents instead of row IDs. Undo the file swap for directional evidence.
  const result = ledger.entries
    .map((e, i) => {
      assert.ok(e.a.length + e.b.length > 0);
      assert.equal(e.delta, sum(e.b.map((j) => B[j - 1])) - sum(e.a.map((j) => A[j - 1])));
      const left = e.a.map((j) => serialize(a[j - 1])).sort(),
        right = e.b.map((j) => serialize(b[j - 1])).sort();
      const f = e.factor,
        s = e.shift,
        c = e.copyOf;
      if (c) {
        assert.equal(
          (c.side === "a" ? left : right)[0],
          serialize((c.side === "a" ? a : b)[c.row - 1]),
        );
        assert.equal(ledger.entries[ledger[c.side].assignment[c.row - 1] - 1].cause, "matched");
      }
      return serialize([
        mirror ? right : left,
        mirror ? left : right,
        mirror ? ({ only_a: "only_b", only_b: "only_a" }[e.cause] ?? e.cause) : e.cause,
        mirror ? -e.delta : e.delta,
        f && [
          mirror ? f.denominator : f.numerator,
          mirror ? f.numerator : f.denominator,
          f.support,
          f.varied,
        ],
        s && [mirror ? -s.offsetNs : s.offsetNs, s.support],
        e.categorySupport,
        c && [(c.side === "a") !== mirror, serialize((c.side === "a" ? a : b)[c.row - 1])],
        ledger.warnings
          .filter((w) => w.entry === i + 1)
          .map((w) => w.code)
          .sort(),
      ]);
    })
    .sort();
  // Predict from the selected rows, rebuild the copy, and check every nonempty subset.
  if (repair)
    for (const side of ["a", "b"]) {
      const before = serialize(prepared);
      const plan = planRepairs(prepared, options, side);
      assert.equal(plan.status, "READY");
      if (!plan.repairs.length) continue;
      calls.plans++;
      assert.equal(plan.predict([plan.repairs[0], plan.repairs[0]]).reason, "overlap");
      assert.equal(plan.predict([{ ...plan.repairs[0] }]).reason, "unknown_repair");
      assert.equal(plan.predict([]).reason, "empty_selection");
      for (const edit of plan.repairs) {
        calls[edit.kind]++;
        const e = ledger.entries[edit.entry - 1];
        assert.equal(edit.before, (side === "a" ? A : B)[edit.row - 1]);
        assert.equal(
          edit.after,
          edit.kind === "duplicate" ? null : side === "a" ? B[e.b[0] - 1] : A[e.a[0] - 1],
        );
      }
      assert.ok(plan.repairs.length <= 8);
      for (let k = 1; k < 1 << plan.repairs.length; k++) {
        const sel = plan.repairs.filter((_, i) => (k >> i) & 1),
          x = sel.map((v) => v.row);
        const redo = (arr, target) =>
          arr.flatMap((record, i) => {
            if (!target || !x.includes(i + 1)) return [record];
            const e = sel[x.indexOf(i + 1)];
            return e.after === null ? [] : [[record[0], String(e.after), ...record.slice(2)]];
          });
        const a2 = redo(a, side === "a"),
          b2 = redo(b, side === "b");
        const oracle = {
          a: sum(units(a2)),
          b: sum(units(b2)),
          gap: sum(units(b2)) - sum(units(a2)),
        };
        const pred = plan.predict(sel);
        assert.deepEqual(pred.prediction, oracle);
        const measure = pred.rerun();
        assert.equal(measure.status, "TESTED");
        assert.deepEqual([measure.a, measure.b, measure.gap], [oracle.a, oracle.b, oracle.gap]);
        assert.deepEqual(measure, plan.predict(sel.toReversed()).rerun());
        const run2 = buildLedger(
          prepareTables(table(a2), table(b2), { a: mapping, b: mapping }),
          options,
        );
        assert.equal(measure.gross, run2.gross);
        assert.equal(measure.unresolved, run2.unresolvedCount);
        calls.selections++;
      }
      assert.equal(before, serialize(prepared));
    }
  return [
    ledger.gross,
    ledger.itemGross,
    ledger.located,
    ledger.explained,
    ledger.repeatedCount,
    ledger.collisionCount,
    ledger.unresolvedCount,
    result,
  ];
}
function check(a, b, mapping, options, repair = true) {
  const base = verify(a, b, mapping, options, false, repair);
  assert.deepEqual(
    verify(
      b,
      a,
      mapping,
      options.windows
        ? { ...options, windows: { a: options.windows.b, b: options.windows.a } }
        : options,
      true,
    ),
    base,
  );
  assert.deepEqual(verify(a.toReversed(), b.slice(1).concat([b[0]]), mapping, options), base);
  calls.pairs++;
}
const record = (i, n, d = d2, c = "G", memo = "") => [i, String(n), d, c, memo];
const rows = [
  record("x", 1),
  record("x", -1),
  record("x", 0),
  record("x", 1, d2, "G", "z"),
  record("X", 1),
  record("y", 0),
];
// Enumerate multisets up to three rows before exercising larger seeded cases.
const combinations = [];
function enumerate(arr, start) {
  if (arr.length) combinations.push(arr);
  if (arr.length === 3) return;
  for (let i = start; i < rows.length; i++) enumerate([...arr, rows[i]], i);
}
enumerate([], 0);
const normalize = { asciiCase: true, leadingZeros: true, nfc: true, trim: true };
for (const a of combinations)
  for (const b of combinations)
    for (const opts of [{}, { grain: "aggregate", normalize }, { normalize, tolerance: "1" }])
      check(a, b, simple, opts);
let seed = 0x393129;
function rand(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed % n;
}
const pick = (a) => a[rand(a.length)];
const random = () =>
  Array.from({ length: 1 + rand(7) }, () =>
    record(
      pick(["x", "X", " x", "y", "é", "e\u0301", "0", "00", "1", "01", "🦄", "\uE000"]),
      pick([0, 1, -1, 2, -2, 3, -3, 4, -4, 9007199254740993n, 10n ** 38n - 1n]),
      pick([d1, d2, d3, "bad"]),
      pick(["S", "A", "B", ""]),
      pick(["", "z", "𝔸", "\uE000"]),
    ),
  );
const windows = { a: { start: d1, end: d3 }, b: { start: d2, end: d4 } };
for (let i = 0; i < 4000; i++)
  check(random(), random(), full, { normalize, tolerance: "2", ...(i % 2 ? { windows } : {}) });
const all = [
    record("a", 2),
    record("b", 4),
    record("c", -6),
    record("d", -1),
    record("e", 0),
    record("f", 3),
  ],
  other = [
    record("a", 3),
    record("b", 6),
    record("c", -9),
    record("d", 1),
    record("e", 0),
    record("e", 0),
    record("f", 3),
    record("f", 3),
  ];
check(all, other, full, { tolerance: "8" });
check(other, all, full, { tolerance: "8" });
check(
  [1, 2, 3].map((x) => record(x, 0, d1)),
  [1, 2, 3].map((x) => record(x, 0, d2)),
  full,
  {},
);
check([record("p", 1), ...[1, 2, 3].map((x) => record(x, 1, d1, "A"))], [record("p", 1)], full, {});
check([record("x", 1, d1)], [record("y", 1, d3)], full, { windows });
for (const x of [
  "",
  "\t ",
  "NaN",
  "1e0",
  "+2",
  "1\n",
  "٠",
  "0\u00a0",
  "9".repeat(39),
  "0.0000000000000",
  "-",
  ".1",
  "1.",
  "1,234.00.",
  "00+",
  "\u0000",
]) {
  for (const options of [{}, { a: { decimal: "dot", group: "none" }, scale: 2 }]) {
    const ans = parseAmountColumns(["1", x, "-1"], ["0"], options);
    assert.equal(ans.status, "INCONCLUSIVE");
    assert.ok(ans.issues.some((i) => i.row === 2));
    assert.ok(!("gap" in ans));
    calls.rejections++;
  }
}
for (const x of ["1,234", "0.000", "1.0000"]) {
  const ans = parseAmountColumns([x], ["0"], { scale: 2 });
  assert.equal(ans.status, "INCONCLUSIVE");
  calls.rejections++;
}
assert.equal(
  parseAmountColumns(["9007199254740992.000000000001"], ["9007199254740992.000000000002"]).gap,
  1n,
);
console.log(calls);
