import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkCertificate, type Bundle } from "../apps/web/src/verify.js";

function vector(name = "offset") {
  const read = (file: string) => readFileSync(`fixtures/certificate/v1/${name}/${file}`);
  const source = (file: string) => new Blob([read(file)]);
  const bundle = {
    certificate: source("certificate.json"),
    a: source("a.csv"),
    b: source(name === "mixed" ? "b.tsv" : "b.csv"),
    ...(name === "offset" && { contract: source("gaptrace.yml") }),
  };
  const expected = read("trusted.sha256").toString().trim();
  return { bundle, expected, source, json: read("certificate.json").toString() };
}

const { bundle, expected, json } = vector();
const check = (edits: Partial<Bundle>) => checkCertificate({ ...bundle, ...edits });
const changed = (text: string) => check({ certificate: new Blob([text]) });

describe("browser certificate check", () => {
  it.each(["offset", "equal", "mixed"])("recounts %s with and without an anchor", async (name) => {
    const { bundle, expected } = vector(name);
    expect(await checkCertificate(bundle)).toEqual({ result: "CONSISTENT", reason: "no_anchor" });
    expect(await checkCertificate({ ...bundle, expected })).toEqual({
      result: "VERIFIED",
      reason: "ok",
    });
  });

  it("accepts equivalent JSON but binds exact bytes to an external digest", async () => {
    const text = JSON.stringify(JSON.parse(json), null, 2);
    expect((await changed(text)).result).toBe("CONSISTENT");
    expect(await check({ certificate: new Blob([text]), expected })).toEqual({
      result: "INVALID",
      reason: "anchor",
    });
    expect((await changed(json.replace('"version"', '"vers\\u0069on"'))).result).toBe("CONSISTENT");
  });

  it("does not infer cause, pairing or trust from a balanced alternative", async () => {
    const { bundle, expected, source } = vector("equal");
    const swap = { ...bundle, certificate: source("reassigned.json") };
    expect((await checkCertificate(swap)).result).toBe("CONSISTENT");
    expect(await checkCertificate({ ...swap, expected })).toEqual({
      result: "INVALID",
      reason: "anchor",
    });
    expect((await changed(json.replace("matched", "sign"))).result).toBe("CONSISTENT");
  });

  it("takes the absolute value after grouping and still rejects unsorted references", async () => {
    const doc = JSON.parse(json);
    doc.entries = [{ a: [1, 2, 3], b: [1, 2, 3], cause: "unexplained", delta: "0" }];
    doc.a.assignment = doc.b.assignment = [1, 1, 1];
    expect(await changed(JSON.stringify(doc))).toEqual({ result: "INVALID", reason: "total" });
    doc.gross = "0";
    expect((await changed(JSON.stringify(doc))).result).toBe("CONSISTENT");
    doc.entries[0].b.reverse();
    expect(await changed(JSON.stringify(doc))).toEqual({ result: "INVALID", reason: "coverage" });
  });

  it("checks both sources, the opaque file contract and the two literal ad hoc bytes", async () => {
    for (const key of ["a", "b", "contract"] as const) {
      const file = bundle[key];
      if (!file) throw Error("Missing fixture");
      expect(await check({ [key]: new Blob([file, "\n"]) })).toEqual({
        result: "INVALID",
        reason: key === "contract" ? "contract" : "input",
      });
    }
    const { bundle: adhoc, json: text } = vector("equal");
    const wrong = text.replace(/"contractHash":"./, '"contractHash":"0');
    expect((await checkCertificate({ ...adhoc, certificate: new Blob([wrong]) })).result).toBe(
      "INVALID",
    );
    expect((await checkCertificate({ ...adhoc, contract: new Blob(["{}"]) })).result).toBe("ERROR");
    expect((await checkCertificate({ ...bundle, contract: new Blob([]) })).result).toBe("INVALID");
    const { contract: _, ...missing } = bundle;
    expect((await checkCertificate(missing)).result).toBe("ERROR");
  });

  it.each(["", expected.toUpperCase(), `${expected}\n`, "a".repeat(63)])(
    "refuses a malformed expected digest %j",
    async (value) => {
      expect(await check({ expected: value })).toEqual({ result: "ERROR", reason: "usage" });
    },
  );

  it.each([
    ['"version":1', '"version":1.0'],
    ['"version":1', '"version":1e0'],
    ['"version":1', '"version":true'],
    ['"version":1', '"version":2'],
    ['"version":1', '"version":1,"version":1'],
    ['"count":3', '"count":3,"co\\u0075nt":3'],
    ['"cause":"matched"', '"cause":"matched","cause":"matched"'],
    ['"matched"', '"unknown"'],
    ['"matched"', '"\\ud800"'],
    ['"scale":2', '"scale":13'],
    ['"keys":[1]', '"keys":[true]'],
    ['"keys":[1]', '"keys":[2]'],
    ['"keys":[1]', '"keys":[1,1]'],
    ['"dot"', '"comma"'],
    ['"group":"none"', '"group":"dot"'],
    ['"engine":"0.0.0"', '"engine":"01.0.0"'],
    ['"engine":"0.0.0"', '"engine":"0.0.0\\n"'],
    ['"delta":"0"', '"delta":"-0"'],
    ['"delta":"0"', '"delta":"1"'],
    ['"delta":"0"', '"delta":0'],
    ['"gap":"0"', '"gap":"1"'],
    ['"gross":"25000"', '"gross":"0"'],
    ['"sum":"23000"', '"sum":"23001"'],
    ['"count":3', '"count":2'],
    ['"a":[1]', '"a":[1,1]'],
    ['"a":[1]', '"a":[4]'],
    ['"a":[1]', '"a":[]'],
    ['"a":[1]', '"a":[2,1]'],
    ['"a":[1]', '"a":[1],"note":"private"'],
    ['"b":[2]', '"b":[]'],
    ['"assignment":[1,2,3]', '"assignment":[1,2,1]'],
    ['"assignment":[1,2,3]', '"assignment":[1,2]'],
    ['"assignment":[1,2,3]', '"assignment":[1,2,3,4]'],
  ])("rejects %s replaced by %s without an anchor", async (from, to) => {
    expect(json).toContain(from);
    expect((await changed(json.replace(from, to))).result).toBe("INVALID");
  });

  it("reports resource limits separately from malformed JSON and table data", async () => {
    expect(await changed("[".repeat(13) + "]".repeat(13))).toEqual({
      result: "ERROR",
      reason: "limit",
    });
    expect(await changed("[".repeat(12) + "]".repeat(12))).toEqual({
      result: "INVALID",
      reason: "schema",
    });
    for (const text of [
      "k,v\n",
      `k,v\n${"x".repeat(1048577)},0\n`,
      `${Array.from({ length: 513 }, (_, i) => String(i)).join(",")}\n`,
    ]) {
      const doc = JSON.parse(json);
      doc.a.hash = createHash("sha256").update(text).digest("hex");
      expect(
        await check({ a: new Blob([text]), certificate: new Blob([JSON.stringify(doc)]) }),
      ).toEqual({ result: "ERROR", reason: "limit" });
    }
  });

  it("rejects malformed bytes", async () => {
    for (const certificate of [
      new Blob(["\ufeff", json]),
      new Blob([new Uint8Array([255])]),
      new Blob([""]),
      new Blob([`${json}{}`]),
    ])
      expect((await check({ certificate })).result).toBe("INVALID");
  });

  it("does not accept missing zero rows or out-of-order entries with corrected assignments", async () => {
    const { bundle, json } = vector("mixed");
    const missing = JSON.parse(json);
    missing.entries.splice(1, 1);
    missing.a.assignment = [1, 1, 2];
    missing.b.assignment = [2, 1, 3];
    const reordered = JSON.parse(json);
    reordered.entries.reverse();
    reordered.a.assignment = [4, 3, 2];
    reordered.b.assignment = [2, 4, 1];
    for (const doc of [missing, reordered]) {
      expect(
        (await checkCertificate({ ...bundle, certificate: new Blob([JSON.stringify(doc)]) }))
          .result,
      ).toBe("INVALID");
    }
  });

  it("recounts a rehashed source instead of trusting recorded amounts", async () => {
    for (const value of ["125.01", "125.000", "1e2", "", "125\n", "12\r5", "125\0"]) {
      const text = (await bundle.a.text()).replace("125.00", value);
      const doc = JSON.parse(json);
      doc.a.hash = createHash("sha256").update(text).digest("hex");
      expect(
        (await check({ a: new Blob([text]), certificate: new Blob([JSON.stringify(doc)]) })).result,
      ).toBe("INVALID");
    }
  });

  it("permits a correctly rehashed CRLF record ending", async () => {
    const text = (await bundle.a.text()).replace("125.00\n", "125\r\n");
    const doc = JSON.parse(json);
    doc.a.hash = createHash("sha256").update(text).digest("hex");
    expect(
      (await check({ a: new Blob([text]), certificate: new Blob([JSON.stringify(doc)]) })).result,
    ).toBe("CONSISTENT");
  });

  it("refuses oversized inputs before reading and suppresses I/O details", async () => {
    let reads = 0;
    const arrayBuffer = async () => {
      reads++;
      throw Error("private");
    };
    for (const [key, mib] of Object.entries({ certificate: 128, a: 64, b: 64, contract: 1 })) {
      expect(await check({ [key]: { size: mib * 1048576 + 1, arrayBuffer } })).toEqual({
        result: "ERROR",
        reason: "limit",
      });
    }
    expect(reads).toBe(0);
    expect(await check({ a: { size: 1, arrayBuffer } })).toEqual({ result: "ERROR", reason: "io" });
  });
});
