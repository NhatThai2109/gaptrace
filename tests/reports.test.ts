import { expect, test } from "vitest";
import { buildLedger, prepareTables } from "@gaptrace/engine";
import { readInput } from "../apps/shared/input.js";
import { renderReport, type Run } from "@gaptrace/reports";

function runFor(keys: string[]): Run {
  const csv = (n: string) =>
    "key,amount,PRIVATE_HEADER\n" +
    keys.map((key) => `"${key.replaceAll('"', '""')}",${n},PRIVATE_CELL`).join("\n");
  const table = (n: string) => {
    const read = readInput(csv(n), "comma");
    if (read.status !== "READY") throw Error("Bad fixture");
    return read.table;
  };
  const mapping = { keys: [1], measure: 2 };
  const input = prepareTables(table("-10.02"), table("-10.01"), { a: mapping, b: mapping });
  const ledger = buildLedger(input);
  if (input.status !== "READY" || ledger.status !== "READY") throw Error("Bad ledger");
  return { input, ledger, choices: {} };
}

const keys = [
  "=1+1",
  "+2",
  "-3",
  "@name",
  " \t =1+1",
  "\r\n+1",
  "\uFEFF-1",
  "\u0001@x",
  "\u200b=2",
  "＝3",
  'a",=5,"z',
  "# title\n[open](https://example.invalid)",
  "<img src=x> & ` |",
  "0017",
  "Đà Nẵng",
  "\\u000a",
];
test("B11 keys stay inert even with quotes, Unicode padding and physical line breaks", () => {
  const run = runFor(keys);
  const csv = renderReport(run, "csv");
  expect(csv).toEqual(renderReport(run, "csv"));
  expect(csv).not.toContain("PRIVATE");
  expect(csv.split("\r\n")).toHaveLength(2 + 2 * keys.length);
  const read = readInput(csv, "comma");
  if (read.status !== "READY") throw Error("Unreadable CSV");
  let sum = 0n;
  for (const [i, { cells }] of read.table.rows.entries()) {
    expect(cells).toHaveLength(9);
    expect(cells[1]).toBe(i % 2 === 0 ? "A" : "B");
    expect(cells[2]).toBe(String(Math.floor(i / 2) + 1));
    expect(cells[4]?.startsWith("'")).toBe(true);
    expect(
      cells[4]
        ?.slice(1)
        .replace(/\\u([0-9a-f]{4})/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16))),
    ).toBe(keys[Math.floor(i / 2)]);
    for (const cell of cells) {
      if (!/^-?\d+(\.\d+)?$/.test(cell)) expect(cell).not.toMatch(/^[\s\p{Cc}\p{Cf}]*[=+@-]/u);
    }
    sum += BigInt(cells[6]?.replace(".", "") ?? "");
  }
  expect(sum).toBe(BigInt(keys.length));
});

test("B11 Markdown cannot escape a key into a new line, table cell, tag or code span", () => {
  const run = runFor(keys);
  const md = renderReport(run, "markdown");
  expect(md).toBe(renderReport(run, "markdown"));
  expect(md).not.toMatch(/PRIVATE|<img|& |[\r\t\uFEFF]|\n# title/);
  expect(md).toContain("Đà Nẵng");
  expect(md).toContain("\\u0060");
  const rows = md.split("\n").filter((line) => line.startsWith("| "));
  expect(rows).toHaveLength(keys.length + 1);
  for (const row of rows.slice(1)) {
    expect(row.split("|")).toHaveLength(7);
    expect(row.split("`")).toHaveLength(5);
  }
  const json = renderReport(run, "json");
  expect(json).not.toMatch(/PRIVATE|Đà Nẵng|img|=1\+1/);
  expect(JSON.parse(json).totals.net).toBe(String(keys.length));
});

function timed(amount: string, seconds: number[]) {
  const table = (b: boolean) => {
    const rows = seconds.map(
      (sec, i) => `k${i},${b ? amount : 1},2026-01-01T00:00:0${b ? sec : 0}Z`,
    );
    const result = readInput(["id,amount,t", ...rows].join("\n"), "comma");
    if (result.status !== "READY") throw Error("Invalid input");
    return result.table;
  };
  const mapping = { keys: [1], measure: 2, date: 3 };
  const input = prepareTables(table(false), table(true), { a: mapping, b: mapping });
  const ledger = buildLedger(input);
  if (input.status !== "READY" || ledger.status !== "READY") throw Error("Invalid ledger");
  return renderReport({ input, ledger, choices: {} }, "markdown");
}

test("B11 a timestamp hint never displaces the sign that explains a monetary change", () => {
  const text = timed("-1", [1]);
  expect(text).toContain("| sign ·");
  expect(text).toContain("shift_hint");
  expect(text).not.toContain("time_shift");
  expect(timed("1", [1, 1, 1])).toContain("| time_shift ·");
});

test("B11 mixed timestamp offsets do not claim shared support", () => {
  const text = timed("1", [1, 2]);
  expect(text).not.toMatch(/ns across 2 keys/);
  expect(text.match(/unexplained ·/g)).toHaveLength(2);
  expect(text).toContain("1000000000 ns");
  expect(text).toContain("2000000000 ns");
});

test("B11 a semicolon or pipe cannot introduce a new formula cell under delimiter inference", () => {
  const text = renderReport(runFor(["x;=1+1;y", "a|@x|b"]), "csv");
  expect(text).not.toMatch(/[;|]/);
  expect(text).toContain("\\u003b");
  expect(text).toContain("\\u007c");
});
