import { strict as assert } from "node:assert";
import { prepareTables } from "@gaptrace/engine";
import { test } from "vitest";
import { readInput } from "../apps/shared/input.js";

// Keep the independent audit's language check small. This grammar sees only
// complete strings of at most six characters and never processes user inputs.
test("short quote, separator and newline combinations agree with the record grammar", () => {
  let checked = 0;
  for (const delimiter of ["comma", "tab"] as const) {
    const sep = delimiter === "comma" ? "," : "\t";
    const alphabet = ['"', "\r", "\n", "x", sep, " "];
    const field = `(?:"(?:[^"]|"")*"|[^"\\r\\n${sep}]*)`;
    for (const header of ["a", `a${sep}b`]) {
      const record = header === "a" ? field : `${field}${sep}${field}`;
      const grammar = new RegExp(`^(?:(?!\\r?\\n)${record}(?:\\r?\\n|$))+$`);
      function visit(text: string) {
        const result = readInput(`${header}\n${text}`, delimiter);
        assert.equal(
          result.status === "READY",
          text.length > 0 && grammar.test(text),
          JSON.stringify({ header, text }),
        );
        checked++;
        if (text.length < 6) for (const char of alphabet) visit(text + char);
      }
      visit("");
    }
  }
  assert.equal(checked, 223948);
});

test("high byte pairs in quoted cells follow strict UTF-8 without shifting logical rows", () => {
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const bytes = Buffer.from('id,m\n"one\ntwo",1\n"XX",2');
  const offset = bytes.indexOf("XX");
  for (let first = 128; first < 256; first++) {
    for (let second = 128; second < 256; second++) {
      bytes[offset] = first;
      bytes[offset + 1] = second;
      let expected: string | undefined;
      try {
        expected = decoder.decode(bytes.subarray(offset, offset + 2));
      } catch {
        expected = undefined;
      }
      const parsed = readInput(bytes, "comma");
      if (expected === undefined) {
        assert.deepEqual(parsed, {
          status: "INCONCLUSIVE",
          issue: { code: "invalid_utf8", row: 2, column: 1 },
        });
      } else {
        assert.equal(parsed.status, "READY");
        assert.equal(parsed.table.rows[1]?.cells[0], expected);
      }
    }
  }
});

test("exchanging sources preserves numeric readiness and reverses each available gap", () => {
  const amounts = [
    "1,234",
    "1.234,56",
    "1,234.56",
    "+0",
    "-0",
    "NaN",
    "1e4",
    "",
    "0.0000000000000",
    "0",
    "1",
    "-2.0",
    "1.00",
  ];
  const base = readInput("id,n\nx,1", "comma");
  assert.equal(base.status, "READY");
  const mapping = { keys: [1], measure: 2 };
  const both = { a: mapping, b: mapping };
  for (const first of amounts) {
    for (const second of amounts) {
      const input = readInput(`id\tn\n"0\nx"\t${first}\n01\t${second}`, "tab");
      assert.equal(input.status, "READY");
      const forward = prepareTables(input.table, base.table, both);
      const reverse = prepareTables(base.table, input.table, both);
      assert.equal(forward.status, reverse.status);
      if (forward.status === "READY" && reverse.status === "READY") {
        assert.equal(forward.gap, -reverse.gap);
        assert.equal(forward.gap, forward.b.sum - forward.a.sum);
        assert.deepEqual(
          forward.a.rows.map((r) => r.key),
          [["0\nx"], ["01"]],
        );
        assert.equal(
          forward.a.sum,
          forward.a.rows.reduce((sum, r) => sum + r.units, 0n),
        );
      }
    }
  }
});
