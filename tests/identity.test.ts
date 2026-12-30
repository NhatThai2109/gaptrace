import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { buildLedger, prepareTables, type LedgerOptions, type Table } from "@gaptrace/engine";
import { expect, test } from "vitest";
import { readInput } from "../apps/shared/input.js";

function parse(bytes: Uint8Array | string): Table {
  const result = readInput(bytes, "comma");
  assert.equal(result.status, "READY");
  return result.table;
}
const mapping = { keys: [1], measure: 2 };
function files(caseName: string) {
  const file = (side: string) => parse(readFileSync(`fixtures/understand/${caseName}/${side}.csv`));
  return prepareTables(file("a"), file("b"), { a: mapping, b: mapping });
}
function run(
  a: string,
  b: string,
  options: LedgerOptions = {},
  headers = "id,amount",
  map = mapping,
) {
  const input = prepareTables(parse(`${headers}\n${a}`), parse(`${headers}\n${b}`), {
    a: map,
    b: map,
  });
  const result = buildLedger(input, options);
  assert.equal(result.status, "READY");
  return result;
}
const strip = { normalize: { leadingZeros: true } };
const aggregate = { grain: "aggregate" } as const;

test("A01 pairs one common posting and explains only the extra B copy", () => {
  const ledger = buildLedger(files("offset"));
  assert.equal(ledger.status, "READY");
  expect(ledger).toMatchObject({
    gap: 0n,
    gross: 25000n,
    located: 25000n,
    explained: 12500n,
    unresolvedCount: 0,
    repeatedCount: 1,
    a: { assignment: [1, 2, 3] },
    b: { assignment: [1, 4, 3] },
    entries: [
      { cause: "matched", a: [1], b: [1], delta: 0n },
      { cause: "only_a", a: [2], b: [], delta: -12500n },
      { cause: "matched", a: [3], b: [3], delta: 0n },
      { cause: "duplicate", a: [], b: [2], delta: 12500n, copyOf: { side: "b", row: 1 } },
    ],
  });
  expect(ledger.warnings).toContainEqual({ code: "offsetting_entries" });
});

test("A04 enabling leading-zero removal quarantines all four rows and raw mode is reversible", () => {
  const input = files("collision");
  const before = structuredClone(input);
  const raw = buildLedger(input);
  expect(raw).toMatchObject({ gap: 500n, gross: 20500n });
  for (const grain of ["posting", "aggregate"] as const) {
    const result = buildLedger(input, { grain, ...strip });
    assert.equal(result.status, "READY");
    expect(result).toMatchObject({
      gap: 500n,
      gross: 500n,
      located: 0n,
      explained: 0n,
      unresolvedCount: 1,
      collisionCount: 1,
      itemGross: null,
      a: { assignment: [1, 1] },
      b: { assignment: [1, 1] },
      entries: [{ cause: "unexplained", a: [1, 2], b: [1, 2], delta: 500n }],
    });
    expect(result.warnings).toContainEqual({ code: "key_collision", entry: 1 });
  }
  expect(input).toEqual(before);
  expect(buildLedger(input)).toEqual(raw);
});

test("A02 preserves a signed duplicate before considering a residual", () => {
  const result = run("x,1\nx,1", "x,1\nx,2");
  expect(result).toMatchObject({
    gap: 1n,
    gross: 3n,
    located: 3n,
    explained: 1n,
    entries: [
      { cause: "matched", delta: 0n },
      { cause: "duplicate", a: [2], delta: -1n, copyOf: { side: "a", row: 1 } },
      { cause: "only_b", b: [2], delta: 2n },
    ],
  });
  expect(run("x,-2\nx,-2\nx,-2", "x,-2")).toMatchObject({
    gap: 4n,
    explained: 4n,
    entries: [
      { cause: "matched" },
      { cause: "duplicate", delta: 2n },
      { cause: "duplicate", delta: 2n },
    ],
  });
  expect(run("x,0", "x,0\nx,0")).toMatchObject({
    gross: 0n,
    entries: [{ cause: "matched" }, { cause: "duplicate" }],
  });
});

test("A03 quarantine precedes even a raw common match, regardless of amounts", () => {
  const result = run("01,1\n1,1", "1,1\n1,1", strip);
  expect(result.entries).toEqual([{ cause: "unexplained", a: [1, 2], b: [1, 2], delta: 0n }]);
  expect(result.warnings).toContainEqual({ code: "zero_gross_differences" });
  expect(run("01,1\n1,1", "1,2").gross).toBe(2n);
  const collision = run("01,1\n1,1", "1,2", strip);
  expect(collision).toMatchObject({
    gap: 0n,
    gross: 0n,
    unresolvedCount: 1,
    entries: [{ cause: "unexplained", a: [1, 2], b: [1], delta: 0n }],
  });
  expect(collision.warnings).toContainEqual({ code: "key_collision", entry: 1 });
});

test("A06 NFC, ASCII folding, padding and digit handling are explicit component operations", () => {
  const composed = "é,1\ne\u0301,1";
  expect(run(composed, "é,1").entries.map((e) => e.cause)).toEqual(["matched", "only_a"]);
  expect(run(composed, "é,1", { normalize: { nfc: true } }).collisionCount).toBe(1);
  const options = { normalize: { trim: true, nfc: true, asciiCase: true, leadingZeros: true } };
  const result = run(" 000\t,4, CAFE\u0301 ", "0,4,cafÉ", options, "id,amount,part", {
    keys: [1, 3],
    measure: 2,
  });
  expect(result.entries).toEqual([{ a: [1], b: [1], cause: "key_format", delta: 0n }]);
  for (const [left, right] of [
    ["É", "é"],
    ["00A", "a"],
    ["\u00a0x", "x"],
    ["００1", "1"],
  ]) {
    expect(run(`${left},1`, `${right},1`, options).gross).toEqual(2n);
  }
  const changed = run(" 01,10", "1,12", options);
  expect(changed.entries[0]).toMatchObject({ cause: "changed", delta: 2n });
  expect(changed.explained).toBe(0n);
  expect(changed.warnings).toContainEqual({ code: "key_format", entry: 1 });
});

test("A07 and A08 aggregate signed totals without inventing matches or copies", () => {
  for (const [a, b] of [
    ["x,2\nx,5", "x,1\nx,6"],
    ["x,0.10\nx,0.20", "x,0.30"],
    ["x,-1\nx,1", "x,0"],
  ] as const) {
    const result = run(a, b, aggregate);
    expect(result).toMatchObject({
      gap: 0n,
      gross: 0n,
      itemGross: null,
      unresolvedCount: 1,
      entries: [{ cause: "unexplained" }],
    });
    expect(result.warnings).toContainEqual({ code: "within_key_offset", entry: 1 });
  }
  expect(run("x,4\nx,4", "x,4", aggregate)).toMatchObject({
    explained: 0n,
    gross: 4n,
    entries: [{ cause: "changed", a: [1, 2], b: [1] }],
  });
  expect(run("x,-4\nx,4", "x,4\nx,-4", aggregate)).toMatchObject({
    repeatedCount: 1,
    entries: [{ cause: "matched" }],
  });
});

test("full cells break ties by scalar value before logical position, mixed surplus stays unresolved", () => {
  const result = run("x,3,😀\nx,3,\uE000", "x,3,memo", {}, "id,amount,note");
  expect(result.entries).toEqual([
    { a: [1], b: [], cause: "unexplained", delta: -3n },
    { a: [2], b: [1], cause: "matched", delta: 0n },
  ]);
  expect(run("x,3.0\nx,3.00", "x,3").unresolvedCount).toBe(1);
  expect(run("x,3\nx,3", "y,3").explained).toBe(0n);
  const mixed = run("x,4,p\nx,4,p\nx,4,q", "x,4,p", {}, "id,amount,note");
  expect(mixed.entries.map((e) => e.cause)).toEqual(["matched", "unexplained"]);
  expect(mixed.explained).toBe(0n);
});

test("metadata joins the common signature and conflicting remainders cannot form a new pair", () => {
  const map = { ...mapping, category: 3 };
  const result = run("x,3,A\nx,3,B", "x,3,B\nx,4,C", {}, "id,amount,cat", map);
  expect(result.entries).toEqual([
    { a: [1], b: [2], cause: "unexplained", delta: 1n },
    { a: [2], b: [1], cause: "matched", delta: 0n },
  ]);
  expect(run("x,3,A\nx,3,B", "x,3,B", {}, "id,amount,cat", map).entries[0]?.cause).toBe("only_a");
  expect(run("x,3,A\nx,3,B", "x,3,B\nx,3,A", {}, "id,amount,cat", map).unresolvedCount).toBe(0);
  expect(run("x,3,A\nx,3,B", "x,3,B\nx,3,C", aggregate, "id,amount,cat", map).unresolvedCount).toBe(
    1,
  );
});

test("invalid options cannot silently enable a transformation or change grain", () => {
  for (const options of [
    null,
    { grain: "total" },
    { normalize: { trim: "false" } },
    { normalize: { typo: true } },
    { normalise: true },
  ]) {
    expect(buildLedger(files("offset"), options as LedgerOptions)).toEqual({
      status: "INCONCLUSIVE",
      issues: [{ code: "invalid_options" }],
    });
  }
});

test("preview counts side-local collisions once without consuming raw tuples", async () => {
  const { previewKeys } = await import("@gaptrace/engine");
  expect(previewKeys(["0017", "017"], ["17", "17"], strip.normalize)).toEqual({
    repeatedCount: 1,
    collisionCount: 1,
    changedCount: 2,
    examples: [
      { side: "a", raw: "0017", effective: "17", collision: true },
      { side: "a", raw: "017", effective: "17", collision: true },
      { side: "b", raw: "17", effective: "17", collision: true },
    ],
  });
  expect(previewKeys(["01"], ["1"], strip.normalize)).toMatchObject({
    collisionCount: 0,
    repeatedCount: 0,
  });
  expect(previewKeys(["01", "1"], ["1"], {})).toMatchObject({ collisionCount: 0, changedCount: 0 });
});

test("a one-sided aggregate cannot certify equal sums when credits cancel the entire group", () => {
  const left = "x,1\nx,-1\ny,1";
  const right = "y,1";
  for (const [a, b] of [
    [left, right],
    [right, left],
  ] as const) {
    const result = run(a, b, aggregate);
    expect(result).toMatchObject({ gap: 0n, gross: 0n, unresolvedCount: 1 });
    expect(result.warnings).toContainEqual({
      code: "within_key_offset",
      entry: result.entries.findIndex((e) => e.cause === "unexplained") + 1,
    });
    expect(result.warnings).toContainEqual({ code: "zero_gross_differences" });
  }
  expect(run("x,1\nx,-1\ny,1", "y,1", aggregate).entries[0]?.a).toEqual([1, 2]);
  expect(run("x,1\nx,-1\ny,1", "y,1", aggregate).entries[0]?.b).toEqual([]);
});

test("A26 replay keeps the small grouped difference unresolved after two source corrections", () => {
  // Preserve the three domains as a composite key. Project only id and amount.
  const records = (domain: string, side: string) =>
    parse(readFileSync(`fixtures/understand/${domain}/${side}.csv`)).rows.map(({ cells }) =>
      [domain, cells[0], cells.at(-1)].join(","),
    );
  const left = ["offset", "cutoff", "collision"].flatMap((d) => records(d, "a"));
  const claims = records("offset", "b");
  const window = records("cutoff", "b");
  const compare = (events: string[], period: string[]) =>
    run(
      left.join("\n"),
      [...events, ...period, ...records("collision", "b")].join("\n"),
      strip,
      "domain,id,amount",
      { keys: [1, 2], measure: 3 },
    );
  const initial = compare(claims, window);
  expect(initial).toMatchObject({
    a: { sum: 51000n },
    b: { sum: 48500n },
    gap: -2500n,
    gross: 38500n,
    unresolvedCount: 1,
    itemGross: null,
  });
  expect(initial.a.assignment).toHaveLength(8);
  expect(initial.b.assignment).toHaveLength(8);
  const deduped = [...new Set(claims)];
  expect(compare(deduped, window)).toMatchObject({ gap: -15000n, gross: 26000n });
  const restored = [...deduped, "offset,E02,125.00"];
  expect(compare(restored, window).gap).toBe(-2500n);
  const realigned = records("cutoff", "source").filter((row) => /^cutoff,C0[123],/.test(row));
  const replay = compare(restored, realigned);
  expect(replay).toMatchObject({
    gap: 500n,
    gross: 500n,
    explained: 0n,
    located: 0n,
    unresolvedCount: 1,
    itemGross: null,
  });
  expect(replay.entries.filter((e) => e.cause !== "matched")).toEqual([
    { cause: "unexplained", a: [7, 8], b: [7, 8], delta: 500n },
  ]);
});
