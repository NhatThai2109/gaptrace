import { parseTable } from "@gaptrace/engine";
import { expect, test } from "vitest";
import { tableCases } from "../fixtures/input/tables.js";

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const decode = (field: Uint8Array) => utf8.decode(field);

test("both separators recover the original cells and logical record numbers (seed 51103)", () => {
  for (const sample of tableCases(51103, 300)) {
    const bytes = new TextEncoder().encode(sample.text);
    expect(parseTable(bytes, sample.delimiter, decode)).toEqual({
      status: "READY",
      table: {
        delimiter: sample.delimiter,
        headers: sample.headers,
        rows: sample.rows.map((cells, index) => ({ row: index + 1, cells })),
      },
    });
  }
});

test("a short data row cannot become a complete table", () => {
  expect(parseTable(new TextEncoder().encode("id,n\n1,0\n2"), "comma", decode)).toEqual({
    status: "INCONCLUSIVE",
    issue: { code: "ragged_record", row: 2, column: 2 },
  });
});
