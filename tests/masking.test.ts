import { expect, test } from "vitest";
import { renderReport, resolveMask, UnknownMask } from "@gaptrace/reports";
import { compareSources } from "../apps/shared/compare.js";
import { readInput } from "../apps/shared/input.js";

const mapping = { keys: [1], measure: 2, date: 3, category: 4 };
const fields = { key: 1, measure: 2, date: 3, category: 4, format: "auto" } as const;
function source(time: string) {
  const parsed = readInput(
    [
      "id,amount,when,category",
      ...[1, 2, 3].map((n) => `B17-${n},73194628.53,2037-06-17T${time}:47:51Z,B17-COBALT`),
    ].join("\n"),
    "comma",
  );
  if (parsed.status !== "READY") throw Error("Bad fixture");
  return parsed;
}
const files = { a: source("13"), b: source("20") };
const columns = { a: fields, b: fields };
test("B17 aliases link across roles until stable and unknown names cannot fall back", () => {
  const tables = {
    a: { headers: ["number", "amount", "date", "category"] },
    b: { headers: ["order", "total", "created", "number"] },
  };
  const mappings = { a: mapping, b: mapping };
  const mask = resolveMask(tables, mappings, ["category"]);
  expect(mask.hidden).toEqual(new Set(["category", "number", "order"]));
  expect(mask).toMatchObject({ key: true, category: true, measure: false, date: false });
  expect(resolveMask(tables, mappings, ["total"]).measure).toBe(true);
  expect(() => resolveMask(tables, mappings, ["missing"])).toThrow(UnknownMask);
});

test("B17 event windows and derived shift disappear without changing the ledger or certificate", async () => {
  const window = { start: "2037-06-17T13:47:51Z", end: "2037-06-21T00:00:00Z" };
  const options = { windows: { a: window, b: window } };
  const before = compareSources(files, columns, options);
  const after = compareSources(files, columns, options, ["when", "id"]);
  if (before.status !== "READY" || after.status !== "READY") throw Error("Bad fixture");
  expect(after.ledger).toEqual(before.ledger);
  expect(await after.certificate()).toBe(await before.certificate());
  expect(renderReport(before, "json")).toContain("25200000000000");
  expect(renderReport(before, "markdown")).toContain(window.start);
  for (const format of ["json", "markdown", "csv"] as const) {
    expect(renderReport(after, format)).not.toMatch(/B17|2037|25200000000000|offsetNs/);
  }
  expect(renderReport(after, "markdown")).toContain("time_shift");
});

test("B17 renderers independently refuse a masked measure, even for a zero-net comparison", async () => {
  const run = compareSources(files, columns, {}, ["amount"]);
  if (run.status !== "READY") throw Error("Bad fixture");
  expect(run.ledger.gap).toBe(0n);
  for (const format of ["json", "markdown", "csv"] as const)
    expect(() => renderReport(run, format)).toThrow(/Masked amounts/);
  await expect(run.certificate()).rejects.toThrow(/Masked amounts/);
});
