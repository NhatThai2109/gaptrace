import { MAX_SOURCE_BYTES, prepareTables, type PreparedTable } from "@gaptrace/engine";
import { readInput, sha256 } from "../../shared/input.js";
import { isDigest, parseCertificate, type Certificate } from "./certificate-json.js";

type Input = Pick<Blob, "size" | "arrayBuffer">;
export interface Bundle {
  certificate: Input;
  a: Input;
  b: Input;
  contract?: Input;
  expected?: string;
}

type Mismatch =
  "schema" | "anchor" | "contract" | "input" | "table" | "number" | "coverage" | "entry" | "total";
export type Outcome =
  | { result: "VERIFIED"; reason: "ok" }
  | { result: "CONSISTENT"; reason: "no_anchor" }
  | { result: "INVALID"; reason: Mismatch }
  | { result: "ERROR"; reason: "usage" | "io" | "limit" };

const invalid = (reason: Mismatch): Outcome => ({ result: "INVALID", reason });
const bytes = async (file: Input) => new Uint8Array(await file.arrayBuffer());

// Check the submitted partition. Re-running the matcher would answer a
// different question and would wrongly reject valid alternative groupings.
function counter(table: PreparedTable, declared: number[]) {
  const seen = new Uint8Array(table.rows.length);
  return {
    complete: () => !seen.includes(0),
    sum(refs: number[], id: number): bigint | undefined {
      let previous = 0;
      let total = 0n;
      for (const ref of refs) {
        const row = table.rows[ref - 1];
        if (!row || ref <= previous || seen[ref - 1] || declared[ref - 1] !== id) return;
        seen[ref - 1] = 1;
        previous = ref;
        total += row.units;
      }
      return total;
    },
  };
}

function recount(doc: Certificate, a: PreparedTable, b: PreparedTable): Mismatch | undefined {
  if (doc.a.count !== a.rows.length || doc.b.count !== b.rows.length) return "coverage";
  const left = counter(a, doc.a.assignment);
  const right = counter(b, doc.b.assignment);
  let previousA = 0;
  let previousB = 0;
  let gap = 0n;
  let gross = 0n;
  for (const [index, entry] of doc.entries.entries()) {
    const firstA = entry.a[0] ?? 200001;
    const firstB = entry.b[0] ?? 200001;
    if (firstA < previousA || (firstA === previousA && firstB <= previousB)) return "coverage";
    previousA = firstA;
    previousB = firstB;
    const sumA = left.sum(entry.a, index + 1);
    const sumB = right.sum(entry.b, index + 1);
    if (sumA === undefined || sumB === undefined) return "coverage";
    const delta = sumB - sumA;
    if (delta.toString() !== entry.delta) return "entry";
    gap += delta;
    gross += delta < 0n ? -delta : delta;
  }
  if (!left.complete() || !right.complete()) return "coverage";
  if (
    a.sum.toString() !== doc.a.sum ||
    b.sum.toString() !== doc.b.sum ||
    gap !== b.sum - a.sum ||
    gap.toString() !== doc.gap ||
    gross.toString() !== doc.gross
  )
    return "total";
  return;
}

export async function checkCertificate(files: Bundle): Promise<Outcome> {
  const { certificate, a, b, contract, expected } = files;
  if (!certificate || !a || !b || (expected !== undefined && !isDigest(expected)))
    return { result: "ERROR", reason: "usage" };
  if (
    certificate.size > 128 * 1048576 ||
    a.size > MAX_SOURCE_BYTES ||
    b.size > MAX_SOURCE_BYTES ||
    (contract && contract.size > 1048576)
  )
    return { result: "ERROR", reason: "limit" };
  try {
    const received = await bytes(certificate);
    if (expected !== undefined && (await sha256(received)) !== expected) return invalid("anchor");
    const doc = parseCertificate(received);
    if (doc === "limit") return { result: "ERROR", reason: "limit" };
    if (!doc) return invalid("schema");
    if ((doc.mode === "file") !== Boolean(contract)) return { result: "ERROR", reason: "usage" };
    const config = contract ? await bytes(contract) : new TextEncoder().encode("{}");
    if (!config.length || (await sha256(config)) !== doc.contractHash) return invalid("contract");
    const left = await bytes(a);
    if ((await sha256(left)) !== doc.a.hash) return invalid("input");
    const right = await bytes(b);
    if ((await sha256(right)) !== doc.b.hash) return invalid("input");
    const sourceA = readInput(left, doc.a.delimiter);
    const sourceB = readInput(right, doc.b.delimiter);
    if (sourceA.status !== "READY" || sourceB.status !== "READY") {
      const limits = ["field_too_large", "too_many_columns", "too_many_rows", "no_data"];
      if (
        [sourceA, sourceB].some(
          (source) => source.status !== "READY" && limits.includes(source.issue.code),
        )
      )
        return { result: "ERROR", reason: "limit" };
      return invalid("table");
    }
    // The same one-based sides specify both column positions and amount formats.
    const prepared = prepareTables(sourceA.table, sourceB.table, doc, {
      a: doc.a,
      b: doc.b,
      scale: doc.scale,
    });
    if (prepared.status !== "READY") return invalid("number");
    const failure = recount(doc, prepared.a, prepared.b);
    if (failure) return invalid(failure);
    return expected === undefined
      ? { result: "CONSISTENT", reason: "no_anchor" }
      : { result: "VERIFIED", reason: "ok" };
  } catch {
    return { result: "ERROR", reason: "io" };
  }
}
