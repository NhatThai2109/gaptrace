import { expect, test } from "vitest";
import { isSignPair } from "../packages/engine/src/sign.js";

const rows = (amounts: bigint[]) => amounts.map((units) => ({ units }));
const group = (a: bigint[], b: bigint[]) => ({
  a: rows(a),
  b: rows(b),
  collision: false,
  repeated: false,
});

const examples: [string, bigint, bigint, boolean][] = [
  ["a credit in A", -40n, 40n, true],
  ["a credit in B", 40n, -40n, true],
  ["one unit", 1n, -1n, true],
  ["beyond safe integers", -(10n ** 50n + 1n), 10n ** 50n + 1n, true],
  ["zero pair", 0n, 0n, false],
  ["zero on the left", 0n, 10n, false],
  ["zero on the right", -10n, 0n, false],
  ["same credit twice", -10n, -10n, false],
  ["same debit twice", 10n, 10n, false],
  ["different credits", -10n, -20n, false],
  ["different debits", 10n, 20n, false],
  ["opposite signs only", -40n, 41n, false],
  ["one unit off above safe integers", 9007199254740992n, -9007199254740993n, false],
];
test.each(examples)("%s", (_name, a, b, expected) => {
  expect(isSignPair(group([a], [b]), false)).toBe(expected);
  expect(isSignPair(group([b], [a]), false)).toBe(expected);
});

const controls: [string, ReturnType<typeof group>, boolean][] = [
  ["no postings", group([], []), false],
  ["missing A", group([], [-10n]), false],
  ["missing B", group([10n], []), false],
  ["two A rows", group([10n, 0n], [-10n]), false],
  ["two B rows", group([10n], [-10n, 0n]), false],
  ["opposite totals", group([2n, 3n], [-5n]), true],
  ["aggregate grain even with singletons", group([10n], [-10n]), true],
  ["quarantined identity", { ...group([10n], [-10n]), collision: true }, false],
  ["residual in a repeated group", { ...group([10n], [-10n]), repeated: true }, false],
];
test.each(controls)("abstain for %s", (_name, input, aggregate) => {
  expect(isSignPair(input, aggregate)).toBe(false);
});

test("a frozen pair can be examined repeatedly", () => {
  const input = group([5n], [-5n]);
  for (const side of [input.a, input.b]) {
    side.forEach(Object.freeze);
    Object.freeze(side);
  }
  Object.freeze(input);
  expect(isSignPair(input, false)).toBe(true);
  expect(isSignPair(input, false)).toBe(true);
});
