import {
  buildLedger,
  prepareTables,
  type AmountFormat,
  type LedgerOptions,
} from "@gaptrace/engine";
import { renderCertificate } from "@gaptrace/reports";
import { sha256, type AcceptedSource } from "./input.js";

export interface Fields {
  key: number;
  measure: number;
  date: number;
  category: number;
  format: "auto" | "dot" | "comma";
}

function mapping(fields: Fields) {
  return {
    keys: [fields.key],
    measure: fields.measure,
    ...(fields.date && { date: fields.date }),
    ...(fields.category && { category: fields.category }),
  };
}
function format(decimal: "dot" | "comma"): AmountFormat {
  return { decimal, group: decimal === "dot" ? "comma" : "dot" };
}

export const MAX_CONTRACT_BYTES = 1024 * 1024;

export function compareSources<T extends LedgerOptions>(
  files: Record<"a" | "b", AcceptedSource>,
  { a, b }: Record<"a" | "b", Fields>,
  choices: T,
) {
  const { a: left, b: right } = files;
  const input = prepareTables(
    left.table,
    right.table,
    { a: mapping(a), b: mapping(b) },
    {
      ...(a.format !== "auto" && { a: format(a.format) }),
      ...(b.format !== "auto" && { b: format(b.format) }),
    },
  );
  if (input.status !== "READY") return { ...input, stage: "input" as const };
  const ledger = buildLedger(input, choices);
  if (ledger.status !== "READY") return { ...ledger, stage: "ledger" as const, scale: input.scale };

  // Only a complete comparison can issue. Keep the same run and source
  // snapshots across asynchronous hashing, without rereading file paths.
  return {
    status: "READY" as const,
    input,
    ledger,
    choices,
    async certificate(contract?: Uint8Array<ArrayBuffer>) {
      if (contract !== undefined && (!contract.length || contract.length > MAX_CONTRACT_BYTES))
        throw Error("Invalid contract size");
      const [aHash, bHash, contractHash] = await Promise.all([
        left.digest(),
        right.digest(),
        sha256(contract ?? new Uint8Array([0x7b, 0x7d])),
      ]);
      return renderCertificate(input, ledger, {
        a: aHash,
        b: bHash,
        contract: contractHash,
        mode: contract === undefined ? "adhoc" : "file",
      });
    },
  };
}
