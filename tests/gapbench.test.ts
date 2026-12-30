import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import { readInput } from "../apps/shared/input.js";
import { baseline, compare, validatePredictions } from "../bench/gapbench/compare.js";
import { score, type Observation } from "../bench/gapbench/score.js";
import { corpus, csv } from "../bench/gapbench/corpus.js";
import { scenarios } from "../bench/gapbench/scenarios.js";
import manifest from "../bench/gapbench/manifest.json";

test("the published seed split regenerates the frozen input and label digests", () => {
  const seeds = { development: manifest.development.seeds, holdout: manifest.holdout.seeds };
  assert.deepEqual(corpus(seeds).manifest, manifest);
  assert.throws(() =>
    corpus({ ...seeds, holdout: seeds.holdout.map(() => seeds.holdout[0] ?? 0) }),
  );
});

test("a wrong pattern is a false explanation and a miss, zero weights have separate support", () => {
  const rows: Observation[] = [
    { truth: "sign", prediction: "sign", cents: -10n },
    { truth: "sign", prediction: "rounding", cents: 90n },
    { truth: "changed", prediction: "sign", cents: 0n },
    { truth: "unexplained", prediction: "unexplained", cents: 5n },
    { truth: "matched", prediction: "unexplained", cents: -5n },
    { truth: "matched", prediction: "matched", cents: 900719925474099301n },
    { truth: "key_format", prediction: "matched", cents: 0n },
  ];
  const stats = score(rows);
  const sign = stats.perLabel.sign;
  assert.deepEqual(sign.rows, {
    hits: 1,
    predicted: 2,
    planted: 2,
    precision: "50.00%",
    recall: "50.00%",
  });
  assert.deepEqual(sign.cents, {
    hits: 10n,
    predicted: 10n,
    planted: 100n,
    precision: "100.00%",
    recall: "10.00%",
  });
  assert.deepEqual(stats.patterns.rows, {
    hits: 1,
    predicted: 3,
    planted: 3,
    precision: "33.33%",
    recall: "33.33%",
  });
  assert.equal(stats.review.rows.hits, 4);
  assert.equal(stats.review.rows.predicted, 5);
  assert.equal(stats.review.rows.planted, 5);
  assert.deepEqual(stats.falseExplanations, { rows: 2, cents: 90n, zeros: 1 });
  assert.deepEqual(stats.missedPatterns, { rows: 2, cents: 90n, zeros: 1 });
  assert.deepEqual(stats.abstentions, { rows: 2, cents: 10n, zeros: 0 });
  assert.equal(stats.perLabel.key_format.rows.recall, "0.00%");
  assert.equal(stats.perLabel.key_format.cents.recall, null);
  assert.equal(stats.perLabel.key_format.rows.precision, null);
  assert.equal(stats.perLabel.matched.cents.planted, 900719925474099306n);
  assert.equal(stats.total.zeros, 2);
});

test("key counts and sums flag both TradePulse discrepancies without claiming why", () => {
  function rows(side: string) {
    const parsed = readInput(readFileSync(`fixtures/understand/offset/${side}.csv`), "comma");
    assert.equal(parsed.status, "READY");
    return parsed.table.rows.map(({ cells }) => {
      const [id, value] = cells;
      assert(id && value);
      return { id, cents: BigInt(value.replace(".", "")) };
    });
  }
  assert.deepEqual(baseline({ a: rows("a"), b: rows("b") }), {
    a: ["unexplained", "only_a", "matched"],
    b: ["unexplained", "unexplained", "matched"],
  });
});

test("count differences are visible at zero and offsetting changes can escape an exact-key screen", () => {
  const row = (cents: bigint) => ({ id: "one", cents });
  assert.deepEqual(baseline({ a: [row(0n)], b: [row(0n), row(0n)] }), {
    a: ["unexplained"],
    b: ["unexplained", "unexplained"],
  });
  assert.deepEqual(baseline({ a: [row(-3n), row(3n)], b: [row(5n), row(-5n)] }), {
    a: ["matched", "matched"],
    b: ["matched", "matched"],
  });
});

test("answers stay outside the predictors and a dropped or duplicate reference fails", () => {
  const sample = scenarios(710001).find((s) => s.name === "second-sale");
  assert(sample);
  const left = csv(sample.a),
    right = csv(sample.b);
  const result = compare({ a: left, b: right });
  const relabeled = sample.b.map((r) => ({ ...r, truth: "sign" as const }));
  assert.equal(csv(relabeled), right);
  assert.deepEqual(compare({ a: left, b: csv(relabeled) }), result);
  assert.throws(() => validatePredictions(result.ledger.entries.slice(1), result.ledger));
  assert.throws(() =>
    validatePredictions([...result.ledger.entries, ...result.ledger.entries], result.ledger),
  );
});
