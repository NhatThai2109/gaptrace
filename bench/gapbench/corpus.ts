import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { scenarios, type Scenario, type Row } from "./scenarios.js";

export const labels = [
  "matched",
  "duplicate",
  "key_format",
  "category_filter",
  "date_cutoff",
  "factor",
  "sign",
  "rounding",
  "changed",
  "only_a",
  "only_b",
  "unexplained",
] as const;
export const sides = ["a", "b"] as const;
export const splits = ["development", "holdout"] as const;
export type Split = (typeof splits)[number];
export type Case = { seed: number; scenario: Scenario };
export const encode = (value: unknown, space?: number) =>
  JSON.stringify(value, (_, v) => (typeof v === "bigint" ? String(v) : v), space);

export function csv(rows: Row[]) {
  const quote = (s: string) => `"${s.replaceAll('"', '""')}"`;
  const lines = rows.map(({ id, cents, date, category }) => {
    const digits = (cents < 0n ? -cents : cents).toString().padStart(3, "0");
    const amount = `${cents < 0n ? "-" : ""}${digits.slice(0, -2)}.${digits.slice(-2)}`;
    return [quote(id), amount, quote(date), quote(category)].join(",");
  });
  return `id,amount,date,category\n${lines.join("\n")}\n`;
}

// No product imports. Verify the complete input and answer set before emitting a prediction.
export function corpus(seeds: Record<Split, number[]>) {
  const seen = new Set<string>();
  const usedSeeds = new Set<number>();
  const partitions: Record<Split, Case[]> = { development: [], holdout: [] };
  function generate(split: Split) {
    const hash = createHash("sha256");
    const list = seeds[split];
    assert.equal(list.length, split === "development" ? 8 : 48);
    let rows = 0;
    let zeros = 0;
    for (const [index, seed] of list.entries()) {
      assert(!usedSeeds.has(seed));
      usedSeeds.add(seed);
      assert(split === "development" ? seed === 710001 + index : seed > 10_000_000);
      const batch = scenarios(seed);
      assert.equal(batch.length, 33);
      assert.equal(new Set(batch.map((s) => s.name)).size, batch.length);
      const present = new Set<string>();
      for (const scenario of batch) {
        const pair = createHash("sha256");
        for (const side of sides) {
          assert(scenario[side].length > 0);
          pair.update(csv(scenario[side])).update("\0");
          for (const row of scenario[side]) {
            assert(labels.includes(row.truth));
            assert(row.id && row.category && Number.isFinite(Date.parse(row.date)));
            if (scenario.windows) {
              const window = scenario.windows[side];
              assert(
                Date.parse(row.date) >= Date.parse(window.start) &&
                  Date.parse(row.date) < Date.parse(window.end),
              );
            }
            assert(!row.truth.startsWith("only_") || row.truth === `only_${side}`);
            present.add(row.truth);
            rows++;
            if (row.cents === 0n) zeros++;
          }
        }
        const id = pair.digest("hex");
        assert(!seen.has(id), "Repeated input pair");
        seen.add(id);
        hash.update(`${encode([seed, scenario])}\n`);
        partitions[split].push({ seed, scenario });
      }
      assert.equal(present.size, labels.length);
    }
    return {
      seeds: list,
      cases: partitions[split].length,
      rows,
      zeros,
      sha256: hash.digest("hex"),
    };
  }
  const manifest = { development: generate("development"), holdout: generate("holdout") };
  return { partitions, manifest };
}
