import assert from "node:assert/strict";
import {
  buildLedger,
  prepareTables,
  type Ledger,
  type LedgerEntry,
  type LedgerOptions,
} from "@gaptrace/engine";
import { readInput } from "../../apps/shared/input.js";
import { sides } from "./corpus.js";
import type { Label } from "./scenarios.js";

type Pair<T> = { a: T; b: T };
type Posting = { id: string; cents: bigint };

// The screen has no access to normalized keys, context, labels or ledger entries.
export function baseline(input: Pair<Posting[]>): Pair<Label[]> {
  const groups = new Map<string, Pair<{ count: number; sum: bigint }>>();
  for (const side of sides)
    for (const { id, cents } of input[side]) {
      const group = groups.get(id) ?? { a: { count: 0, sum: 0n }, b: { count: 0, sum: 0n } };
      group[side].count++;
      group[side].sum += cents;
      groups.set(id, group);
    }
  function predict({ id }: Posting): Label {
    const group = groups.get(id);
    assert(group);
    const { a, b } = group;
    if (!a.count) return "only_b";
    if (!b.count) return "only_a";
    if (a.count !== b.count) return "unexplained";
    return a.sum === b.sum ? "matched" : "changed";
  }
  return { a: input.a.map(predict), b: input.b.map(predict) };
}

export function validatePredictions(
  entries: readonly LedgerEntry[],
  ledger: Ledger,
): Pair<Label[]> {
  const result: Pair<Label[]> = { a: [], b: [] };
  for (const [index, entry] of entries.entries()) {
    assert(entry.a.length + entry.b.length > 0);
    for (const side of sides)
      for (const ref of entry[side]) {
        assert.equal(ledger[side].assignment[ref - 1], index + 1, "reverse membership");
        assert.equal(result[side][ref - 1], undefined, "duplicate reference");
        result[side][ref - 1] = entry.cause;
      }
  }
  for (const side of sides) {
    assert.equal(result[side].length, ledger[side].assignment.length);
    for (const label of result[side]) assert(label, "missing prediction");
  }
  return result;
}

export function compare(files: Pair<string>, windows?: LedgerOptions["windows"]) {
  const table = (source: string) => {
    const parsed = readInput(Buffer.from(source), "comma");
    assert.equal(parsed.status, "READY");
    return parsed.table;
  };
  const fields = { keys: [1], measure: 2, date: 3, category: 4 };
  const format = { decimal: "dot", group: "none" } as const;
  const input = prepareTables(
    table(files.a),
    table(files.b),
    { a: fields, b: fields },
    { a: format, b: format, scale: 2 },
  );
  assert.equal(input.status, "READY");
  const rows = (side: keyof Pair<string>) =>
    input[side].rows.map(({ cells, units }) => {
      const id = cells[0];
      assert(id);
      return { id, cents: units, date: cells[2], category: cells[3] };
    });
  const parsed = { a: rows("a"), b: rows("b") };
  const raw = baseline(parsed);
  const ledger = buildLedger(input, {
    grain: "posting",
    tolerance: "0.00",
    normalize: { trim: true, nfc: true, asciiCase: true, leadingZeros: true },
    ...(windows && { windows }),
  });
  assert.equal(ledger.status, "READY");
  assert.equal(
    ledger.gap,
    ledger.entries.reduce((sum, e) => sum + e.delta, 0n),
  );
  return {
    parsed,
    ledger,
    predictions: { baseline: raw, gaptrace: validatePredictions(ledger.entries, ledger) },
  };
}
