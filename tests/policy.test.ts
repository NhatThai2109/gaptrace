import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { expect, it } from "vitest";
import {
  evaluatePolicy,
  prepareTables,
  type LedgerOptions,
  type PolicyRules,
} from "@gaptrace/engine";
import { readInput } from "../apps/shared/input.js";

const dir = "fixtures/policy/v1/";
const read = (name: string) => readFileSync(dir + name, "utf8");
const rules = (name: string): PolicyRules => parse(read(name));
const strict = { limits: [], exceptions: [] };
const approved = rules("exception.yml");
const exception = approved.exceptions[0];
if (!exception) throw Error("Expected exception fixture");
const context = { hashA: exception.hashA, hashB: exception.hashB, asOf: "2027-01-15" };
const mapping = { keys: [1], measure: 2 };
const format = { decimal: "dot", group: "none" } as const;
function prepare(left = read("a.csv"), right = read("b.csv"), scale = 2) {
  const a = readInput(left, "comma"),
    b = readInput(right, "comma");
  if (a.status !== "READY" || b.status !== "READY") throw Error("Bad fixture");
  return prepareTables(
    a.table,
    b.table,
    { a: mapping, b: mapping },
    { a: format, b: format, scale },
  );
}
const pair = prepare();
function gate(policy: PolicyRules, options: LedgerOptions = {}) {
  return evaluatePolicy(pair, options, policy, context);
}
it("fails the 9.99 gross limit on cancelling changes even though net is zero", () => {
  expect(gate(rules("fail.yml"))).toMatchObject({
    status: "FAIL",
    violations: [{ code: "gross_limit", cause: "changed" }],
    ledger: { gap: 0n, gross: 1000n, entries: [{ delta: 500n }, { delta: -500n }, { delta: 0n }] },
  });
  expect(gate(rules("pass.yml")).status).toBe("PASS");
  expect(gate(strict)).toMatchObject({
    status: "FAIL",
    violations: [{ code: "gross_limit" }, { code: "count_limit" }],
  });
  expect(
    gate({ ...strict, limits: [{ cause: "changed", maxEntries: 1, maxGross: "10" }] }),
  ).toMatchObject({
    status: "FAIL",
    violations: [{ code: "count_limit" }],
  });
});
it("removes only the approved entry from thresholds and preserves all postings and totals", () => {
  const before = structuredClone(pair);
  const result = gate(approved);
  expect(result).toMatchObject({
    status: "PASS_WITH_EXCEPTIONS",
    applied: [1],
    violations: [],
    remaining: [{ cause: "changed", gross: 500n, entries: 1 }],
    ledger: {
      gap: 0n,
      gross: 1000n,
      a: { sum: 7900n, assignment: [1, 2, 3] },
      b: { sum: 7900n, assignment: [1, 2, 3] },
    },
  });
  expect(pair).toEqual(before);
  expect(gate({ ...approved, limits: [] })).toMatchObject({ status: "FAIL", applied: [1] });
  expect(
    gate({ ...approved, exceptions: [{ ...exception, entry: 2, maxAmount: "4.99" }] }),
  ).toMatchObject({ status: "FAIL", applied: [] });
});
it.each([
  ["expired", { expires: "2027-01-14" }],
  ["over_cap", { maxAmount: "4.99" }],
  ["source_mismatch", { hashA: "0".repeat(64) }],
  ["source_mismatch", { hashB: "0".repeat(64) }],
  ["cause_mismatch", { cause: "only_b" as const }],
  ["cause_mismatch", { entry: 3 }],
  ["missing_target", { entry: 4 }],
] as const)("blocks %s even if normal limits would pass", (code, edit) => {
  const policy = { ...rules("pass.yml"), exceptions: [{ ...exception, ...edit }] };
  expect(gate(policy)).toMatchObject({ status: "FAIL", applied: [], violations: [{ code }] });
});
it("blocks both overlapping claims regardless of order", () => {
  const a = { ...exception, maxAmount: "9.00" };
  for (const exceptions of [
    [exception, a],
    [a, exception],
  ]) {
    expect(gate({ ...rules("pass.yml"), exceptions })).toMatchObject({
      status: "FAIL",
      applied: [],
      violations: [{ entry: 1, code: "overlap" }],
    });
  }
});
it("uses inclusive expiry on a real explicit UTC calendar day", () => {
  for (const asOf of ["2027-01-16", "2028-02-29"]) {
    expect(evaluatePolicy(pair, {}, approved, { ...context, asOf }).status).toBe("FAIL");
  }
  for (const asOf of [
    "0000-01-01",
    "2027-02-29",
    "2100-02-29",
    "2026-13-01",
    "2027-1-15",
    "2027-01-15T00:00:00Z",
    "2027-01-15\n",
    "",
  ]) {
    expect(evaluatePolicy(pair, {}, approved, { ...context, asOf }).status).toBe("INCONCLUSIVE");
  }
  const noDate = { hashA: context.hashA, hashB: context.hashB };
  expect(evaluatePolicy(pair, {}, approved, noDate).status).toBe("INCONCLUSIVE");
  expect(evaluatePolicy(pair, {}, rules("pass.yml"), noDate).status).toBe("PASS");
  expect(gate({ ...approved, exceptions: [{ ...exception, expires: "2027-02-29" }] }).status).toBe(
    "INCONCLUSIVE",
  );
});
it("rejects duplicate limits, incomplete mappings, unreadable values and inconsistent sums", () => {
  const limit = { cause: "changed" as const, maxGross: "100", maxEntries: 2 };
  expect(gate({ ...strict, limits: [limit, limit] }).status).toBe("INCONCLUSIVE");
  expect(gate({ ...strict, limits: [{ ...limit, maxGross: "100.000" }] }).status).toBe(
    "INCONCLUSIVE",
  );
  expect(gate({ ...approved, exceptions: [{ ...exception, maxAmount: "5.000" }] }).status).toBe(
    "INCONCLUSIVE",
  );
  expect(gate(approved, { tolerance: "1.000" }).status).toBe("INCONCLUSIVE");
  if (pair.status !== "READY") throw Error("Bad pair");
  for (const input of [
    prepare("id,v\nx,no\n"),
    prepare("id,v\n,0\n"),
    { ...pair, gap: 1n },
    { ...pair, a: { ...pair.a, rows: [] } },
    { ...pair, a: { ...pair.a, sum: 0n } },
  ])
    expect(evaluatePolicy(input, {}, approved, context).status).toBe("INCONCLUSIVE");
});
it("never excuses an unresolved zero gross group", () => {
  const input = prepare("id,v\nx,1\nx,3\n", "id,v\nx,2\nx,2\n");
  const result = evaluatePolicy(input, { grain: "aggregate" }, approved, context);
  expect(result).toMatchObject({
    status: "FAIL",
    applied: [],
    ledger: { gross: 0n, unresolvedCount: 1 },
  });
});
it("counts one-sided zeros, key format and rounding even with zero net or positive tolerance", () => {
  const check = (a: string, b: string, options: LedgerOptions = {}) =>
    evaluatePolicy(prepare("id,v\n" + a, "id,v\n" + b), options, strict, context);
  expect(check("x,0", "x,0")).toMatchObject({ status: "PASS", remaining: [] });
  expect(check("x,0", "x,0\ny,0")).toMatchObject({
    status: "FAIL",
    violations: [{ code: "count_limit", cause: "only_b" }],
  });
  expect(check("01,0", "1,0", { normalize: { leadingZeros: true } })).toMatchObject({
    status: "FAIL",
    remaining: [{ cause: "key_format", gross: 0n }],
  });
  expect(check("x,1", "x,1.01", { tolerance: "0.01" })).toMatchObject({
    status: "FAIL",
    remaining: [{ cause: "rounding", gross: 1n }],
  });
});
it("preserves one unit beyond binary precision at scale twelve", () => {
  const input = prepare("k,v\nx,1", "k,v\nx,9007199254740993.000000000001", 12);
  const check = (maxGross: string) =>
    evaluatePolicy(
      input,
      {},
      {
        ...strict,
        limits: [{ cause: "changed", maxEntries: 1, maxGross }],
      },
      context,
    );
  expect(check("9007199254740992").status).toBe("FAIL");
  expect(check("9007199254740992.000000000001").status).toBe("PASS");
});
