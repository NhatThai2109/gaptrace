// Optional replay of the B08 auditor sweep. Build the engine as described in ../B08.md.
import assert from "node:assert/strict";
import { prepareTables, buildLedger } from "../../../packages/engine/dist/index.js";
const map = { keys: [1], measure: 2 };
const fmt = { decimal: "dot", group: "none" };
const table = (rows) => ({
  headers: ["id", "amt"],
  delimiter: "tab",
  rows: rows.map((cells, i) => ({ row: i + 1, cells })),
});
const abs = (n) => (n < 0n ? -n : n);
const sum = (arr) => arr.reduce((a, b) => a + b, 0n);
const gcd = (a, b) => (b === 0n ? a : gcd(b, a % b));
const keys = ["007", "a|b", "가"];
// Vary the amounts on both sides independently, including unchanged postings.
const values = [-4n, -2n, -1n, 0n, 1n, 2n, 4n];
const pairs = values.flatMap((x) => values.map((y) => [x, y]));

function check(amounts, direction, tol, grain) {
  const rows = amounts.map((p, i) => [keys[i], p[direction], p[1 - direction]]);
  const sourceA = [2, 0, 1].map((i) => [rows[i][0], String(rows[i][1])]),
    sourceB = [1, 2, 0].map((i) => [rows[i][0], String(rows[i][2])]);
  const prep = prepareTables(
    table(sourceA),
    table(sourceB),
    { a: map, b: map },
    { a: fmt, b: fmt, scale: 0 },
  );
  const result = buildLedger(prep, { grain, tolerance: String(tol) });
  try {
    assert.equal(result.status, "READY");
    const posting = grain === "posting";
    const candidates = rows.filter(
      ([, x, y]) => posting && x !== y && ((x > 0n && y > 0n) || (x < 0n && y < 0n)),
    );
    // Reduce every pair independently instead of using the engine's first-pair cross product.
    const ratios = new Set(
      candidates.map(([, x, y]) => {
        const d = gcd(abs(x), abs(y));
        return `${abs(y) / d}/${abs(x) / d}`;
      }),
    );
    const varied =
      new Set(candidates.map(([, x]) => abs(x))).size >= 2 &&
      new Set(candidates.map(([, , y]) => abs(y))).size >= 2;
    const uniform = candidates.length >= 2 && ratios.size === 1;
    const strong = uniform && varied && candidates.length >= 3;
    let explained = 0n;
    const warnings = [];
    assert.equal(result.entries.length, rows.length);
    for (const r of rows) {
      const [k, x, y] = r;
      const left = sourceA.findIndex((t) => t[0] === k),
        right = sourceB.findIndex((t) => t[0] === k);
      const e = result.entries[left];
      const d = y - x;
      const eligible = uniform && candidates.includes(r);
      const near = posting && d !== 0n && abs(d) <= tol;
      let cause = "changed";
      if (!d) cause = "matched";
      else if (posting && x === -y) cause = "sign";
      else if (eligible && strong) cause = "factor";
      else if (near) cause = "rounding";
      if (cause !== "changed") explained += abs(d);
      assert.equal(e.delta, d);
      assert.equal(e.cause, cause);
      assert.deepEqual(e.a, [left + 1]);
      assert.deepEqual(e.b, [right + 1]);
      assert.equal(result.a.assignment[left], left + 1);
      assert.equal(result.b.assignment[right], left + 1);
      if (eligible) {
        assert.equal(`${e.factor.numerator}/${e.factor.denominator}`, [...ratios][0]);
        assert.equal(e.factor.varied, varied);
        assert.equal(e.factor.support, candidates.length);
        if (!strong) warnings.push({ code: "factor_hint", entry: left + 1 });
      } else assert.equal(e.factor, undefined);
      if (near && ["sign", "factor"].includes(cause))
        warnings.push({ code: "within_tolerance", entry: left + 1 });
    }
    const gap = sum(rows.map(([, x, y]) => y - x));
    const gross = sum(rows.map(([, x, y]) => abs(y - x)));
    warnings.sort((a, b) => a.entry - b.entry);
    if (gross > abs(gap)) warnings.push({ code: "offsetting_entries" });
    assert.deepEqual(result.warnings, warnings);
    assert.equal(result.gap, gap);
    assert.equal(result.gross, gross);
    assert.equal(result.located, gross);
    assert.equal(result.explained, explained);
    assert.equal(result.toleranceUnits, posting ? tol : 0n);
    assert.equal(result.itemGross, posting ? gross : null);
  } catch (e) {
    console.dir({ rows, tol, grain, result }, { depth: null });
    throw e;
  }
}

let runs = 0;
for (const first of pairs) {
  for (const second of pairs) {
    for (const third of pairs) {
      const amounts = [first, second, third];
      check(amounts, 0, 0n, "posting");
      check(amounts, 0, 1n, "posting");
      check(amounts, 1, 3n, "posting");
      check(amounts, 0, 4n, "aggregate");
      runs += 4;
    }
  }
}
assert.equal(runs, 470596);
console.log("Checked", pairs.length ** 3, "three-pair inputs and", runs, "ledgers.");
