import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { expect, test } from "vitest";
import { compareSources, type Fields } from "../apps/shared/compare.js";
import { readInput } from "../apps/shared/input.js";
import schema from "../schemas/certificate-v1.schema.json";

// The schema's anyOf branches refine arrays typed by the enclosing object.
const valid = new Ajv2020({ strict: true, strictTypes: false }).compile(schema);
function hash(data: string | Uint8Array) {
  return createHash("sha256").update(data).digest("hex");
}
function source(text: string | Uint8Array, delimiter: "comma" | "tab" = "comma") {
  const result = readInput(text, delimiter);
  if (result.status !== "READY") throw Error(result.issue.code);
  return result;
}
const fields: Fields = { key: 1, measure: 2, date: 0, category: 0, format: "auto" };
const mapping = { a: fields, b: fields };
function canonical(text: string) {
  const doc = JSON.parse(text);
  expect(valid(doc), JSON.stringify(valid.errors)).toBe(true);
  const names = new Set<string>();
  JSON.parse(text, (key, value) => {
    names.add(key);
    return value;
  });
  expect(text).toBe(`${JSON.stringify(doc, [...names].sort())}\n`);
  return doc;
}

for (const name of ["offset", "equal"]) {
  test(`B13 ${name} reproduces frozen bytes and the separately recorded SHA-256`, async () => {
    const read = (path: string) => readFileSync(`fixtures/certificate/v1/${name}/${path}`);
    const a = read("a.csv");
    const b = read("b.csv");
    const run = compareSources({ a: source(a), b: source(b) }, mapping, {});
    if (run.status !== "READY") throw Error("expected complete run");
    a.fill(0);
    b.fill(0);
    const contract = name === "offset" ? read("gaptrace.yml") : undefined;
    const text = await run.certificate(contract);
    expect(text).toEqual(read("certificate.json").toString());
    expect(hash(text)).toBe(read("trusted.sha256").toString().trim());
    expect(await run.certificate(contract)).toBe(text);
    const document = canonical(text);
    if (name === "equal") {
      const other = read("reassigned.json").toString();
      const reassigned = canonical(other);
      expect(reassigned.b.assignment).toEqual([2, 1]);
      expect(document.b.assignment).toEqual([1, 2]);
      expect([reassigned.gap, reassigned.gross]).toEqual([document.gap, document.gross]);
      expect(hash(other)).not.toBe(hash(text));
    }
    for (const part of [document, document.a, document.b, document.entries[0]]) {
      part.owner = "PRIVATE";
      expect(valid(document)).toBe(false);
      delete part.owner;
    }
  });
}

test("B13 preserves BOM, line endings, mapping and resolved formats without free text", async () => {
  const a = '\uFEFFKEY,SECRET,VALUE\r\nK1,"note\r\nSECRET","1.234,50"\r\nK2,z,-0\r\n';
  const b = "COST\tREFERENCE\n1234.501\tK1\n-0.000\tK2";
  const run = compareSources(
    { a: source(a), b: source(b, "tab") },
    {
      a: { ...fields, measure: 3 },
      b: { ...fields, measure: 1, key: 2, format: "dot" },
    },
    {},
  );
  if (run.status !== "READY") throw Error("expected complete run");
  const contract = new Uint8Array([255, 0, 13, 10]);
  const text = await run.certificate(contract);
  const doc = canonical(text);
  expect(text).not.toMatch(
    /SECRET|VALUE|REFERENCE|K1|K2|note|key_format|copyOf|warning|headers|path/i,
  );
  expect(doc).toMatchObject({
    scale: 3,
    mode: "file",
    contractHash: hash(contract),
    gap: "1",
    gross: "1",
    a: {
      hash: hash(a),
      delimiter: "comma",
      decimal: "comma",
      group: "dot",
      keys: [1],
      measure: 3,
      sum: "1234500",
      assignment: [1, 2],
    },
    b: {
      hash: hash(b),
      delimiter: "tab",
      decimal: "dot",
      group: "comma",
      keys: [2],
      measure: 1,
      sum: "1234501",
      assignment: [1, 2],
    },
  });
  expect(doc.a.hash).not.toBe(hash(a.slice(1)));
  expect(doc.a.hash).not.toBe(hash(a.replaceAll("\r\n", "\n")));
  expect(doc.contractHash).not.toBe(hash(contract.slice(0, -1)));
});

test("B13 ad hoc and file modes remain distinct even when contract bytes are identical", async () => {
  const a = source("KEY,n\nk,1");
  const run = compareSources({ a, b: a }, mapping, {});
  if (run.status !== "READY") throw Error("expected complete run");
  const adhoc = canonical(await run.certificate());
  const file = canonical(await run.certificate(Buffer.from("{}")));
  expect(adhoc.contractHash).toBe(hash("{}"));
  expect(file).toEqual({ ...adhoc, mode: "file" });
  await expect(run.certificate(new Uint8Array())).rejects.toThrow();
  await expect(run.certificate(new Uint8Array(1048577))).rejects.toThrow();
  const atLimit = new Uint8Array(1048576);
  expect(canonical(await run.certificate(atLimit)).contractHash).toBe(hash(atLimit));
});

test("B13 emits sorted logical membership even for grouped offsets and B-only rows", async () => {
  const a = source("KEY,n\nz,2\na,0\nz,-2");
  const b = source("KEY,n\nc,0\nz,1\nb,0\nz,-1");
  const run = compareSources({ a, b }, mapping, { grain: "aggregate" });
  if (run.status !== "READY") throw Error("expected complete run");
  const doc = canonical(await run.certificate());
  expect(doc.entries.map((e: { a: number[]; b: number[] }) => [e.a, e.b])).toEqual([
    [
      [1, 3],
      [2, 4],
    ],
    [[2], []],
    [[], [1]],
    [[], [3]],
  ]);
  expect(doc.a.assignment).toEqual([1, 2, 1]);
  expect(doc.b.assignment).toEqual([3, 1, 4, 1]);
  expect([doc.scale, doc.gap, doc.gross]).toEqual([0, "0", "0"]);
});

test("B13 incomplete mappings, ambiguous amounts and failed comparisons cannot issue", () => {
  const a = source("id,n\nx,1");
  for (const text of ["id,n\nx,", 'id,n\nx,"1,234"', "id,n\n,1"]) {
    const failed = compareSources({ a, b: source(text) }, mapping, {});
    expect(failed.status).toBe("INCONCLUSIVE");
    expect(failed).not.toHaveProperty("certificate");
  }
  expect(compareSources({ a, b: a }, mapping, { tolerance: "-1" })).not.toHaveProperty(
    "certificate",
  );
});

test("B13 a one-unit difference at scale 12 survives mixed files and one-sided zero rows", async () => {
  const read = (file: string) => readFileSync(`fixtures/certificate/v1/mixed/${file}`);
  const a = source(read("a.csv"));
  const b = source(read("b.tsv"), "tab");
  const run = compareSources({ a, b }, { a: fields, b: { ...fields, key: 2, measure: 1 } }, {});
  if (run.status !== "READY") throw Error("expected complete run");
  a.bytes.fill(0);
  const text = await run.certificate();
  const doc = canonical(text);
  expect(doc).toMatchObject({
    scale: 12,
    gross: "1",
    gap: "1",
    a: { sum: "9007199254740990000000000001", assignment: [1, 2, 3], hash: hash(read("a.csv")) },
    b: { sum: "9007199254740990000000000002", assignment: [3, 1, 4], hash: hash(read("b.tsv")) },
    entries: [
      { a: [1], b: [2], cause: "changed", delta: "1" },
      { a: [2], b: [], cause: "only_a", delta: "0" },
      { a: [3], b: [1], cause: "matched", delta: "0" },
      { a: [], b: [3], cause: "only_b", delta: "0" },
    ],
  });
  expect(text).toBe(read("certificate.json").toString());
  expect(hash(text)).toBe(read("trusted.sha256").toString().trim());
});

test("B13 export guards reject a dropped zero, reused row, reversed order or false gross", async () => {
  for (const change of [
    "drop",
    "reuse",
    "assignment",
    "order",
    "gross",
    "delta",
    "shifted totals",
  ]) {
    const a = source("id,n\nx,0\ny,0");
    const run = compareSources({ a, b: a }, mapping, {});
    if (run.status !== "READY") throw Error("expected complete run");
    const { ledger } = run;
    // Simulate a regression in the producer before serialization.
    const entries = ledger.entries;
    const [first, last] = entries;
    if (!first || !last) throw Error("two entries required");
    switch (change) {
      case "drop":
        Object.assign(ledger, { entries: [first] });
        break;
      case "reuse":
        Object.assign(first, { b: [1, 1] });
        break;
      case "assignment":
        Object.assign(ledger.a, { assignment: [2, 1] });
        break;
      case "order":
        Object.assign(ledger, { entries: [last, first] });
        Object.assign(ledger.a, { assignment: [2, 1] });
        Object.assign(ledger.b, { assignment: [2, 1] });
        break;
      case "shifted totals":
        // Matching false offsets preserve net and gross. Each side still has to sum correctly.
        for (const side of ["a", "b"] as const) {
          Object.assign(run.input[side], { sum: 1n });
          Object.assign(ledger[side], { sum: 1n });
        }
        break;
      case "gross":
        Object.assign(ledger, { gross: 1n });
        break;
      case "delta":
        Object.assign(first, { delta: 1n });
        break;
    }
    await expect(run.certificate(), change).rejects.toThrow();
  }
});

test("B13 cannot leak unsupported fields through cause tokens or invalid profiles", async () => {
  for (const change of ["cause", "delimiter", "decimal", "group", "keys", "scale", "width"]) {
    const a = source("id,n\nx,0");
    const run = compareSources({ a, b: a }, mapping, {});
    if (run.status !== "READY") throw Error("expected complete run");
    const { input, ledger } = run;
    const entry = ledger.entries[0];
    if (!entry) throw Error("expected one entry");
    switch (change) {
      case "cause":
        Object.assign(entry, { cause: "PRIVATE" });
        break;
      case "delimiter":
        Object.assign(input.a, { delimiter: "PRIVATE" });
        break;
      case "decimal":
        Object.assign(input.b.format, { decimal: "PRIVATE" });
        break;
      case "group":
        Object.assign(input.a.format, { group: input.a.format.decimal });
        break;
      case "keys":
        Object.assign(input.b.mapping, { keys: [1, 1] });
        break;
      case "width":
        Object.assign(input.a.mapping, { measure: 3 });
        break;
      case "scale":
        Object.assign(ledger, { scale: 13 });
        Object.assign(input, { scale: 13 });
        break;
    }
    await expect(run.certificate(), change).rejects.toThrow();
  }
});

test("A09 ambiguous and conflicting TSV measures cannot issue a certificate", () => {
  const a = source("id\tn\nx\t1", "tab");
  for (const text of ["x\t1,234", "x\t1,234.56\ny\t1.234,56"]) {
    const run = compareSources({ a, b: source(`id\tn\n${text}`, "tab") }, mapping, {});
    expect(run.status).toBe("INCONCLUSIVE");
    expect(run).not.toHaveProperty("certificate");
  }
});

test("A11 the source hash covers BOM and original CRLF around a quoted LF", async () => {
  const raw = Buffer.from('\uFEFFid,n,name\r\nx,1,"first\nline"\r\ny,2,second\r\n');
  const run = compareSources({ a: source(raw), b: source(raw) }, mapping, {});
  if (run.status !== "READY") throw Error("expected complete run");
  const doc = canonical(await run.certificate());
  expect(doc.a).toMatchObject({ hash: hash(raw), assignment: [1, 2], sum: "3" });
  expect(doc.a.hash).not.toBe(hash(raw.subarray(3)));
  expect(doc.a.hash).not.toBe(hash(raw.toString().replaceAll("\r\n", "\n")));
});
