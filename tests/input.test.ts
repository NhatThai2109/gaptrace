import { readInput } from "../apps/shared/input.js";
import { describe, expect, test } from "vitest";

const encode = (text: string) => new TextEncoder().encode(text);

describe("file bytes and spreadsheet paste", () => {
  test("keeps the original UTF-8 bytes and logical rows through quoted CRLF and LF", () => {
    const csv =
      '\uFEFFid,ghi chú,amount\r\n0017,"Hà Nội, ""A""\r\nB\nC",1.20\r\n017,Đà Nẵng,-2\r\n';
    const original = Buffer.from(csv);
    const result = readInput(original, "comma");
    expect(result.status).toBe("READY");
    if (result.status !== "READY") return;
    expect(original.toString()).toBe(csv);
    original.fill(0);
    expect(result.bytes).toEqual(encode(csv));
    expect(result.table).toEqual({
      delimiter: "comma",
      headers: ["id", "ghi chú", "amount"],
      rows: [
        { row: 1, cells: ["0017", 'Hà Nội, "A"\r\nB\nC', "1.20"] },
        { row: 2, cells: ["017", "Đà Nẵng", "-2"] },
      ],
    });
  });

  test("paste preserves tabs, literal CR, Unicode forms, formulas and the final empty field", () => {
    const tsv = 'id\tname\tother\n" 01\t"\t"é\t😀\r"\t=1+1\ne\u0301\t\uFEFFtext\t';
    const pasted = readInput(tsv, "tab");
    expect(pasted).toEqual(readInput(encode(tsv), "tab"));
    expect(pasted).toMatchObject({
      status: "READY",
      bytes: encode(tsv),
      table: {
        rows: [
          { row: 1, cells: [" 01\t", "é\t😀\r", "=1+1"] },
          { row: 2, cells: ["e\u0301", "\uFEFFtext", ""] },
        ],
      },
    });
  });

  test("removes only the first BOM and leaves header spelling untouched", () => {
    expect(readInput("\uFEFF\uFEFFid, é ,e\u0301\n1,2,3", "comma")).toMatchObject({
      status: "READY",
      table: { headers: ["\uFEFFid", " é ", "e\u0301"] },
    });
  });

  test("a quoted empty cell is a record, an empty physical line is not", () => {
    expect(readInput('c\n""\n', "comma")).toMatchObject({
      status: "READY",
      table: { rows: [{ row: 1, cells: [""] }] },
    });
    expect(readInput("a,b\n,\n", "comma")).toMatchObject({
      status: "READY",
      table: { rows: [{ row: 1, cells: ["", ""] }] },
    });
  });

  test("fails closed for malformed UTF-8 even in an unmapped field", () => {
    for (const invalid of [
      [0xc0, 0xaf],
      [0xed, 0xa0, 0x80],
      [0xf4, 0x90, 0x80, 0x80],
      [0xe0, 0xbc],
      [0x80],
    ]) {
      const bytes = new Uint8Array([...encode("id,n\nsecret,"), ...invalid]);
      expect(readInput(bytes, "comma")).toEqual({
        status: "INCONCLUSIVE",
        issue: { code: "invalid_utf8", row: 1, column: 2 },
      });
    }
    expect(readInput("id\nx\uD800", "comma")).toEqual({
      status: "INCONCLUSIVE",
      issue: { code: "invalid_unicode" },
    });
  });

  test.each([
    ["", "empty_source", 0, 1],
    ["\uFEFF", "empty_source", 0, 1],
    ["id,n\r\n", "no_data", 1, 1],
    ["\na,b", "blank_record", 0, 1],
    ["id, \t ,n\n1,x,2", "empty_header", 0, 2],
    ['id,"\tid ",n\n1,2,3', "duplicate_header", 0, 2],
    ["id,n\n1,a\n\n", "blank_record", 2, 1],
    ["id,n\n1,a\r2,b", "bare_cr", 1, 2],
    ['id,n\n1,"private\nline"\n2', "ragged_record", 2, 2],
    ["id,n\n1,a,", "ragged_record", 1, 3],
    ["id,n\n1\ta", "ragged_record", 1, 2],
    ['id,n\n1,"a\r\n', "unterminated_quote", 1, 2],
    ['id,n\n1,a"b', "stray_quote", 1, 2],
    ['id,n\n1, "abc"', "stray_quote", 1, 2],
    ['id,n\n1,"a" ', "after_quote", 1, 2],
    ['id,n\n1,"a"b', "after_quote", 1, 2],
    ['id,n\n1,"a\0b"', "nul", 1, 2],
    ["id,n\n1,a\n2,\0", "nul", 2, 2],
  ] as const)("rejects malformed structure %#", (text, code, row, column) => {
    expect(readInput(text, "comma")).toEqual({
      status: "INCONCLUSIVE",
      issue: { code, row, column },
    });
  });

  test("never defaults an invalid separator to comma or tab", () => {
    // @ts-expect-error malformed host input
    expect(readInput("a,b\n1,2", "semicolon")).toEqual({
      status: "INCONCLUSIVE",
      issue: { code: "invalid_delimiter" },
    });
  });
});

describe("source bounds", () => {
  const mib = 1024 * 1024;
  test("counts unescaped UTF-8 bytes instead of UTF-16 code units or doubled quotes", () => {
    const field = `${"é".repeat(mib / 2 - 1)}""""`;
    expect(readInput(`id\n"${field}"`, "comma").status).toBe("READY");
    expect(readInput(`id\n"${field}a"`, "comma")).toEqual({
      status: "INCONCLUSIVE",
      issue: { code: "field_too_large", row: 1, column: 1 },
    });
    expect(readInput("x".repeat(mib + 1), "tab")).toMatchObject({
      issue: { code: "field_too_large", row: 0, column: 1 },
    });
  });

  test("rejects oversized bytes and enforces 512 columns and 200,000 data rows", () => {
    expect(readInput(new Uint8Array(64 * mib + 1), "comma")).toEqual({
      status: "INCONCLUSIVE",
      issue: { code: "source_too_large" },
    });
    const headers = Array.from({ length: 512 }, (_, i) => String(i)).join(",");
    expect(readInput(`${headers}\n${",".repeat(511)}`, "comma").status).toBe("READY");
    expect(readInput(`${headers},extra\n`, "comma")).toMatchObject({
      issue: { code: "too_many_columns", row: 0, column: 513 },
    });
    const max = `id\n${"x\n".repeat(200000)}`;
    expect(readInput(max, "tab").status).toBe("READY");
    expect(readInput(`${max}x`, "tab")).toMatchObject({
      issue: { code: "too_many_rows", row: 200001, column: 1 },
    });
  });
});

test("rejects missing inputs and objects that would be coerced into bytes", () => {
  for (const input of [null, undefined, [105, 100, 10, 65], new Uint16Array([105, 100, 10, 321])]) {
    // @ts-expect-error Only a string or a byte array is valid at the adapter boundary.
    expect(readInput(input, "tab")).toEqual({
      status: "INCONCLUSIVE",
      issue: { code: "invalid_source" },
    });
  }
});

test("reusing a transferred buffer reports an unreadable source", () => {
  const source = encode("id\nA");
  structuredClone(source, { transfer: [source.buffer] });
  expect(readInput(source, "tab")).toEqual({
    status: "INCONCLUSIVE",
    issue: { code: "invalid_source" },
  });
});
