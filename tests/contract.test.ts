import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseContract } from "../apps/cli/src/contract.js";
const read = (file: string) => readFileSync(`fixtures/policy/v1/${file}.yml`, "utf8");
const valid = read("exception");
const parse = (text: string) => parseContract(new TextEncoder().encode(text));
it("accepts a single v1 YAML document with exact strings, including a quoted date", () => {
  expect(parse(valid)).toMatchObject({
    version: 1,
    scale: 2,
    tolerance: "0.00",
    exceptions: [{ expires: "2027-01-15", maxAmount: "5.00" }],
  });
  expect(parse(`---\n${valid}...\n`)).toBeDefined();
  expect(parse(read("pass").replace("10.00", "9007199254740993.00"))?.limits[0]?.maxGross).toBe(
    "9007199254740993.00",
  );
});
it.each([
  ["version: 1", "version: 2"],
  ["version: 1", 'version: "1"'],
  ["version: 1", "version: 1.000000000000000001"],
  ["scale: 2", "scale: 2e0"],
  ["scale: 2", "scale: 0x2"],
  ["scale: 2", "scale: 13"],
  ["scale: 2", "scale: 2\nscale: 2"],
  ["scale: 2", "scale: 2\n'scale': 2"],
  ["owner: example-reviewers", "owner: '  '"],
  ["owner: example-reviewers", "owner: !!str name"],
  ["owner: example-reviewers", "owner: &name example"],
  ["owner: example-reviewers", "owner: *name"],
  ["owner: example-reviewers", "owner: !private name"],
  ["owner: example-reviewers", 'owner: "\\uD800"'],
  ["owner: example-reviewers", "owner: 2027-01-02"],
  ["sources:", "sources: &s"],
  ["limits:", "limits: !!seq"],
  ["limits:", "<<: {owner: alternate}\nlimits:"],
  ["limits:", "__proto__: {}\nlimits:"],
  ["limits:", "unknown: 1\nlimits:"],
  ["limits:", "normalize: [trim, trim]\nlimits:"],
  ["limits:", "normalize: [case]\nlimits:"],
  ["limits:", "grain: guessed\nlimits:"],
  ["a.csv", "../a.csv"],
  ["a.csv", "/a.csv"],
  ["a.csv", "https://invalid.example/a.csv"],
  ["a.csv", "b.csv"],
  ["file: a.csv", "note: secret, file: a.csv"],
  ["keys: [event_id]", "keys: [event_id, another]"],
  ["keys: [event_id]", "keys: [amount]"],
  ["keys: [event_id]", "keys: [event_id, event_id]"],
  ["group: none", "group: dot"],
  ["group: none", "group: space"],
  ['tolerance: "0.00"', "tolerance: 0.00"],
  ['tolerance: "0.00"', "tolerance: |- \n  0.00"],
  ['tolerance: "0.00"', 'tolerance: "0.000"'],
  ['maxGross: "5.00"', 'maxGross: "05"'],
  ['maxGross: "5.00"', 'maxGross: "5.000"'],
  ['maxGross: "5.00"', "maxGross: 5"],
  ['maxAmount: "5.00"', 'maxAmount: "5.000"'],
  ['maxAmount: "5.00"', 'maxAmount: "5e0"'],
  ["maxEntries: 1", "maxEntries: true"],
  ["maxEntries: 1", "maxEntries: 400001"],
  ["cause: changed", "cause: unexplained"],
  ["cause: changed", "cause: matched"],
  ["entry: 1", "entry: 0"],
  ["entry: 1", "entry: 1\n    note: private"],
  ["hashA:", "hashX:"],
  ['"2027-01-15"', "2027-01-15"],
  ['"2027-01-15"', '"2027-02-29"'],
  ['"2027-01-15"', '"2027-02-01T00:00:00Z"'],
  ["measure: amount", "measure: amount, date: posted"],
  ["measure: amount", "measure: amount, category: region"],
  ["measure: amount", "measure: amount, windowStart: '2027-01-01T00:00:00Z'"],
] as const)("rejects %s replaced by %s", (from, to) => {
  expect(valid).toContain(from);
  expect(parse(valid.replace(from, to))).toBeUndefined();
});
it("rejects multiple documents, directives, malformed files and excessive size", () => {
  for (const text of [
    "",
    "---",
    "---\n---\n",
    `${valid}---\n`,
    `${valid}---\n${valid}`,
    `%YAML 1.1\n---\n${valid}`,
    `%TAG !g! tag:example.org,2001:\n---\n${valid}`,
    `${valid}x: [`,
    `${valid}#${"x".repeat(1048576)}`,
  ])
    expect(parse(text)).toBeUndefined();
  expect(parseContract(new Uint8Array([255]))).toBeUndefined();
});
it("checks both windows, real instants, matching date columns and ordering", () => {
  const start = "2028-02-29T00:00:00+07:00";
  const end = "2028-03-01T00:00:00+07:00";
  const full = valid.replaceAll(
    "measure: amount",
    `measure: amount, date: posted, windowStart: "${start}", windowEnd: "${end}"`,
  );
  expect(parse(full)).toBeDefined();
  for (const value of [
    end,
    "2028-02-29T17:00:00Z",
    "2027-02-29T00:00:00Z",
    "2028-02-29T00:00:00",
    "2028-02-29T00:00:00-00:00",
  ])
    expect(parse(full.replace(start, value))).toBeUndefined();
  expect(parse(full.replace("date: posted", "date: amount"))).toBeUndefined();
  expect(parse(full.replace(`, windowStart: "${start}", windowEnd: "${end}"`, ""))).toBeUndefined();
});

it.each(["\u0000", "\u0001", "\u000b", "\u007f", "\u009f", "\ufffe", "\uffff"])(
  "rejects non-printable YAML in a comment or owner %j",
  (bad) => {
    expect(parse(`${valid}# note${bad}\n`)).toBeUndefined();
    expect(parse(valid.replace("example-reviewers", `a${bad}b`))).toBeUndefined();
    expect(
      parse(valid.replace("  - owner: example-reviewers", `  - owner: "${bad}"`)),
    ).toBeUndefined();
  },
);
it("does not let a CR-terminated comment hide another limit or a directive", () => {
  expect(parse(`${valid}# note\rlimits: []\n`)).toBeUndefined();
  expect(parse(`# note\r%YAML 1.1\r---\r${valid}`)).toBeUndefined();
  expect(parse(`\ufeff\ufeff${valid}`)).toBeUndefined();
});
it("refuses control escapes in owner or reason text", () => {
  expect(parse(valid.replace("example-reviewers", '"\\x01"'))).toBeUndefined();
  expect(parse(valid.replace("example-reviewers", '"\\u0007"'))).toBeUndefined();
});
