// Optional B09 finite and generated checks. Compile the engine as described in ../B09.md.
import assert from "node:assert/strict";
import { prepareTables, buildLedger } from "../../../packages/engine/dist/index.js";
import { instant } from "../../../packages/engine/dist/instant.js";

// Calendar acceptance and elapsed milliseconds compared with a strict UTC round trip.
let calendars = 0;
const base = instant("1970-01-01T00:00:00Z");
for (const year of [1, 4, 99, 100, ...Array.from({ length: 400 }, (_, i) => i + 1601), 9999]) {
  for (let month = 1; month <= 12; month++)
    for (let day = 1; day <= 32; day++) {
      const stamp =
        String(year).padStart(4, "0") +
        "-" +
        String(month).padStart(2, "0") +
        "-" +
        String(day).padStart(2, "0") +
        "T23:59:59.999Z";
      const ms = Date.parse(stamp);
      const expected =
        Number.isFinite(ms) && new Date(ms).toISOString() === stamp
          ? base + BigInt(ms) * 1_000_000n
          : undefined;
      assert.equal(instant(stamp), expected, stamp);
      calendars++;
    }
}
console.log("calendar", calendars);
const L = "2024-02-29T23:00:00Z",
  M = "2024-03-01T00:00:00Z",
  E = "2024-03-01T01:00:00Z",
  N = "2024-03-01T02:00:00Z";
const W = { a: { start: L, end: E }, b: { start: M, end: N } };
const ma = { keys: [1], measure: 2, category: 3, date: 4 },
  mb = { keys: [4], measure: 3, category: 2, date: 1 };
const tb = (rows, back) => ({
  headers: ["a", "b", "c", "d"],
  delimiter: "comma",
  rows: rows.map((r, i) => ({ cells: back ? r.toReversed() : r, row: i + 1 })),
});
let cases = 0;
function probe(a, b, options, mirror = false, reorder = false) {
  const A = reorder ? a.toReversed() : a,
    B = reorder ? [...b.slice(1), b[0]] : b;
  const ta = tb(A, false),
    tbb = tb(B, true);
  const inp = mirror
    ? prepareTables(tbb, ta, { a: mb, b: ma })
    : prepareTables(ta, tbb, { a: ma, b: mb });
  if (mirror && options.windows)
    options = { ...options, windows: { a: options.windows.b, b: options.windows.a } };
  const result = buildLedger(inp, options);
  assert.equal(result.status, "READY", JSON.stringify(result.issues));
  const s = mirror ? -1n : 1n;
  let gross = 0n,
    sum = 0n;
  const seen = { a: new Set(), b: new Set() };
  const side = (x) => (mirror ? (x === "a" ? "b" : "a") : x);
  const norm = result.entries
    .map((e, i) => {
      let delta = 0n;
      const rows = (x) =>
        e[side(x)]
          .map((id) => {
            assert.ok(!seen[x].has(id));
            seen[x].add(id);
            assert.equal(result[side(x)].assignment[id - 1], i + 1);
            const src = (x === "a" ? A : B)[id - 1];
            delta += (x === "a" ? -1n : 1n) * BigInt(src[1]);
            return JSON.stringify(src);
          })
          .sort();
      const srcA = rows("a"),
        srcB = rows("b");
      assert.equal(e.delta, s * delta);
      sum += delta;
      gross += delta < 0n ? -delta : delta;
      const cause =
        e.cause === "only_a"
          ? "only_" + side("a")
          : e.cause === "only_b"
            ? "only_" + side("b")
            : e.cause;
      const warnings = result.warnings
        .filter((w) => w.entry === i + 1)
        .map((w) => w.code)
        .sort();
      return JSON.stringify({
        srcA,
        srcB,
        cause,
        delta: String(delta),
        warnings,
        support: e.categorySupport,
        shift: e.shift && [String(s * e.shift.offsetNs), e.shift.support],
      });
    })
    .sort();
  assert.equal(seen.a.size, a.length);
  assert.equal(seen.b.size, b.length);
  assert.equal(result.gap, sum * s);
  assert.equal(result.gross, gross);
  assert.ok(result.explained <= result.located && result.located <= gross);
  if (gross > 0n && sum === 0n)
    assert.ok(result.warnings.some((w) => w.code === "offsetting_entries"));
  if (gross === 0n && result.entries.some((e) => e.cause !== "matched"))
    assert.ok(result.warnings.some((w) => w.code === "zero_gross_differences"));
  cases++;
  return { result, norm: [norm, result.explained, result.located, result.unresolvedCount] };
}
function check(a, b, options = {}) {
  const first = probe(a, b, options);
  for (const [mirror, reorder] of [
    [true, false],
    [false, true],
    [true, true],
  ])
    assert.deepEqual(probe(a, b, options, mirror, reorder).norm, first.norm);
  return first.result;
}
const row = (id, date = M, cat = "C", amount = 1) => [id, String(amount), cat, date];
const shared = row("s", M, "D"),
  ab = ["x", "y", "z"].map((k) => row(k, L));
let result = check([shared, ...ab], [shared], { windows: W });
assert.equal(result.explained, 0n);
for (let i = 2; i <= 4; i++)
  for (const code of ["category_hint", "cutoff_hint", "context_conflict"])
    assert.ok(result.warnings.some((w) => w.entry === i && w.code === code));
for (const bad of [
  "",
  N,
  "1900-02-29T23:59:59Z",
  "2024-02-29T23:59:59-00:00",
  "2024-02-29T23:59:59+14:01",
]) {
  assert.equal(check([row("x", L), row("s", bad)], [row("s", bad)], { windows: W }).explained, 0n);
  assert.equal(check([shared, ...ab, row("t", bad, "E")], [shared], { windows: W }).explained, 0n);
}
for (const run of [
  [shared, ...ab.slice(0, 2)],
  [shared, ...ab, row("v", M, " ")],
  [shared, ...ab, row(" x", M, "C")],
  [shared, ...ab, row("x", M, "C")],
]) {
  assert.equal(check(run, [shared], { normalize: { trim: true } }).explained, 0n);
}
for (const d of [E, "2024-03-01T00:00:00.000000001Z", M]) {
  const a = [...ab, row("u", L)],
    b = ["x", "y", "z"].map((k) => row(k, M)).concat([row("u", d)]);
  const l = check(a, b);
  assert.ok(l.entries.every((e) => e.cause === (d === M ? "date_cutoff" : "unexplained")));
  if (d === M)
    assert.ok(
      l.entries.every((e) => e.shift?.offsetNs === 3600000000000n && e.shift.support === 4),
    );
}
let seed = 24681357;
const rnd = (n) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed * n) / 4294967296);
};
const pick = (a) => a[rnd(a.length)];
const randomRows = () =>
  Array.from({ length: 1 + rnd(9) }, () =>
    row(
      pick(["a", "b", "c", "d", "e", "f", "a ", "e", "A"]),
      pick([L, M, E, N, "", L, M, E, "2024-02-29T23:59:59.999999999Z"]),
      pick(["C", "D", "C", "E", " ", "E", "D"]),
      rnd(7) - 3,
    ),
  );
for (let i = 0; i < 3000; i++) {
  check(randomRows(), randomRows(), {
    normalize: { trim: !!rnd(2), asciiCase: !!rnd(2) },
    ...(rnd(2) ? { windows: W } : {}),
    grain: rnd(7) ? "posting" : "aggregate",
    tolerance: String(rnd(3)),
  });
}
console.log("independent ledger checks", cases);
