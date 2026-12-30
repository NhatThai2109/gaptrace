import { realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import {
  ENGINE_VERSION,
  evaluatePolicy,
  parseInstant,
  prepareTables,
  type ColumnMapping,
  type Table,
} from "@gaptrace/engine";
import { renderCertificate, resolveMask, UnknownMask } from "@gaptrace/reports";
import { readInput, sha256 } from "../../shared/input.js";
import { ledgerOptions, parseContract, type Contract } from "./contract.js";
import { save, snapshot } from "./files.js";
import { Rejection } from "./flags.js";

function request(args: string[]) {
  const options = {
    mask: { type: "string", multiple: true },
    "as-of": { type: "string" },
    certificate: { type: "string" },
  } as const;
  const { positionals, values, tokens } = parseArgs({
    args,
    options,
    allowPositionals: true,
    strict: true,
    tokens: true,
  });
  const [path] = positionals;
  const seen = new Set<string>();
  for (const token of tokens) {
    if (token.kind !== "option") continue;
    if (!token.value || (token.name !== "mask" && seen.has(token.name))) return;
    seen.add(token.name);
  }
  if (path && positionals.length === 1)
    return {
      path,
      hidden: values.mask ?? [],
      asOf: values["as-of"],
      certificate: values.certificate,
    };
  return;
}

function mapping(table: Table, source: Contract["sources"]["a"]): ColumnMapping {
  function position(header: string) {
    const n = table.headers.indexOf(header) + 1;
    if (!n) throw new Rejection("missing_column");
    return n;
  }
  const date = source.date && position(source.date);
  const category = source.category && position(source.category);
  const start = parseInstant(source.windowStart),
    end = parseInstant(source.windowEnd);
  for (const { cells } of table.rows) {
    if (category && !cells[category - 1]?.trim())
      throw new Rejection("missing_category");
    if (date) {
      const value = parseInstant(cells[date - 1]);
      if (value === undefined) throw new Rejection("invalid_date");
      if (start !== undefined && end !== undefined && (value < start || value >= end))
        throw new Rejection("outside_window");
    }
  }
  return {
    keys: source.keys.map(position),
    measure: position(source.measure),
    ...(date && { date }),
    ...(category && { category }),
  };
}

function incomplete(reason: string) {
  return { status: "INCONCLUSIVE" as const, reason };
}

export async function check(args: string[]) {
  let query: ReturnType<typeof request>;
  try {
    query = request(args);
  } catch {
    return incomplete("invalid_arguments");
  }
  if (!query) return incomplete("invalid_arguments");
  const { path, asOf, certificate } = query;
  try {
    const bytes = snapshot(path, "contract").data;
    const contract = parseContract(bytes);
    if (!contract) return incomplete("invalid_contract");
    const { a, b } = contract.sources;
    // Resolve the parent through the OS before join can collapse "link/..".
    // Leave each final component to snapshot's regular-file and no-follow checks.
    const directory = realpathSync.native(dirname(path));
    const left = snapshot(join(directory, a.file), "a");
    const right = snapshot(join(directory, b.file), "b");
    if (left.dev === right.dev && left.ino === right.ino) return incomplete("same_source");
    const first = readInput(left.data, a.delimiter),
      second = readInput(right.data, b.delimiter);
    if (first.status !== "READY") return incomplete(first.issue.code);
    if (second.status !== "READY") return incomplete(second.issue.code);
    const columns = { a: mapping(first.table, a), b: mapping(second.table, b) };
    const mask = resolveMask({ a: first.table, b: second.table }, columns, query.hidden);
    if (mask.measure) return incomplete("masked_measure");
    const input = prepareTables(first.table, second.table, columns, {
      a,
      b,
      scale: contract.scale,
    });
    if (input.status !== "READY") return incomplete(input.issues[0]?.code ?? "invalid_input");

    // Use the same original byte snapshots for exception binding and issuance.
    const [hashA, hashB, contractHash] = await Promise.all([
      first.digest(),
      second.digest(),
      sha256(bytes),
    ]);
    const decision = evaluatePolicy(input, ledgerOptions(contract), contract, {
      hashA,
      hashB,
      ...(asOf !== undefined && { asOf }),
    });
    if (decision.status === "INCONCLUSIVE") return decision;
    const { status, ledger, applied, remaining, violations } = decision;
    if (certificate)
      save(
        certificate,
        renderCertificate(
          input,
          ledger,
          {
            a: hashA,
            b: hashB,
            contract: contractHash,
            mode: "file",
          },
          mask,
        ),
      );
    return {
      status,
      engine: ENGINE_VERSION,
      version: contract.version,
      contractHash,
      ...(asOf && { asOf }),
      scale: ledger.scale,
      entries: ledger.entries.length,
      gap: String(ledger.gap),
      gross: String(ledger.gross),
      unresolved: ledger.unresolvedCount,
      applied,
      remaining: remaining.map((group) => ({ ...group, gross: String(group.gross) })),
      violations,
    };
  } catch (error) {
    if (error instanceof UnknownMask) return incomplete("missing_mask");
    // Rejection messages in the CLI have a fixed code before any guidance.
    if (error instanceof Rejection)
      return incomplete(error.message.split(/[ .]/)[0] ?? "invalid_input");
    return incomplete("check_failed");
  }
}
