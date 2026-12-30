import { strict as assert } from "node:assert";
import { expect, test } from "vitest";
import { prepareTables } from "@gaptrace/engine";
import { repairTemplates } from "@gaptrace/reports";
import { repairSession } from "../apps/web/src/repair-session.js";

function start() {
  const rows = (sign: number) => ({
    delimiter: "comma" as const,
    headers: ["id", "amount"],
    rows: Array.from({ length: 7 }, (_, i) => ({
      row: i + 1,
      cells: [`PRIVATE-${i}`, String(sign * (i + 1))],
    })),
  });
  const a = { keys: [1], measure: 2 };
  const input = prepareTables(rows(1), rows(-1), { a, b: a });
  const session = repairSession(input, { grain: "posting", normalize: {}, tolerance: "0" }, "b");
  assert.ok(session);
  return session;
}
test("repair pages share a selection but never a stale measurement", () => {
  const act = start();
  expect(act({ action: "run" })).toBeNull();
  expect(act({ action: "select", index: 6 })).toBeNull();
  expect(act({ action: "open", side: "b" })?.items).toHaveLength(5);
  expect(act({ action: "select", index: 0 })?.prediction?.gap).toBe(-54n);
  expect(act({ action: "next" })?.items).toHaveLength(2);
  expect(act({ action: "select", index: 5 })?.prediction?.gap).toBe(-42n);
  expect(act({ action: "run" })?.measured).toMatchObject({ gap: -42n, gross: 42n });
  expect(act({ action: "previous" })?.items[0]?.checked).toBe(true);
  expect(act({ action: "all" })).toMatchObject({
    selected: 7,
    prediction: { gap: 0n },
    measured: null,
  });
  expect(act({ action: "run" })?.measured).toMatchObject({ gap: 0n, gross: 0n });
  expect(act({ action: "clear" })).toMatchObject({ selected: 0, prediction: null, measured: null });
  expect(act({ action: "run" })).toBeNull();
});
test("a projected page and read-only SQL templates contain no input text", () => {
  const state = start()({ action: "all" });
  const serialized = JSON.stringify(state, (_, v) => (typeof v === "bigint" ? String(v) : v));
  expect(serialized).not.toContain("PRIVATE");
  for (const { sql } of Object.values(repairTemplates)) {
    expect(sql).toMatch(/^SELECT /);
    expect(sql).toContain(":target_id");
    expect(sql).not.toMatch(/PRIVATE|[;]|INSERT|UPDATE|DELETE|MERGE|EXECUTE|DROP/i);
  }
});
