import assert from "node:assert/strict";
import { compare } from "./compare.js";
import { corpus, csv, sides, splits, type Case, type Split } from "./corpus.js";
import manifest from "./manifest.json";
import { score, type Observation } from "./score.js";

const methods = ["baseline", "gaptrace"] as const;
const families = ["clean", "single", "mixed", "negative"] as const;
export function frozen() {
  const generated = corpus({
    development: manifest.development.seeds,
    holdout: manifest.holdout.seeds,
  });
  assert.deepEqual(generated.manifest, manifest, "frozen corpus changed");
  return generated.partitions;
}

export function inspect({ seed, scenario }: Case) {
  const { name, family, windows } = scenario;
  const files = { a: csv(scenario.a), b: csv(scenario.b) };
  const { parsed, predictions, ledger } = compare(files, windows);
  const rows = [];
  let gap = 0n;
  for (const side of sides) {
    const source = scenario[side];
    assert.deepEqual(
      parsed[side],
      source.map(({ id, cents, date, category }) => ({ id, cents, date, category })),
    );
    const sum = source.reduce((n, row) => n + row.cents, 0n);
    assert.equal(sum, ledger[side].sum);
    gap += side === "a" ? -sum : sum;
    for (const [index, { truth, cents }] of source.entries()) {
      const baseline = predictions.baseline[side][index];
      const gaptrace = predictions.gaptrace[side][index];
      assert(baseline && gaptrace);
      rows.push({ seed, name, family, side, row: index + 1, truth, cents, baseline, gaptrace });
    }
  }
  assert.equal(ledger.gap, gap);
  return { files, windows, ledger, rows };
}

type Judgement = ReturnType<typeof inspect>["rows"][number];

export function observations(cases: Case[]) {
  return cases.flatMap((item) => {
    try {
      return inspect(item).rows;
    } catch (error) {
      throw new Error(`seed ${item.seed}, ${item.scenario.name}`, { cause: error });
    }
  });
}

function summarize(split: Split, rows: Judgement[]) {
  function evaluate(method: (typeof methods)[number]) {
    const select = ({ truth, cents, [method]: prediction }: Judgement): Observation => ({
      truth,
      cents,
      prediction,
    });
    const overall = score(rows.map(select));
    const byFamily = families.map((family) => {
      const group = rows.filter((row) => row.family === family);
      const { total, patterns, review, falseExplanations, missedPatterns, abstentions } = score(
        group.map(select),
      );
      return {
        family,
        cases: new Set(group.map((r) => `${r.seed}/${r.name}`)).size,
        total,
        patterns,
        review,
        falseExplanations,
        missedPatterns,
        abstentions,
      };
    });
    assert.equal(
      byFamily.reduce((n, g) => n + g.total.rows, 0),
      manifest[split].rows,
    );
    assert.equal(overall.total.zeros, manifest[split].zeros);
    return { ...overall, byFamily };
  }
  return {
    cases: manifest[split].cases,
    sha256: manifest[split].sha256,
    baseline: evaluate(methods[0]),
    gaptrace: evaluate(methods[1]),
  };
}

export function evaluate() {
  const data = frozen();
  const run = (split: Split) => summarize(split, observations(data[split]));
  return { development: run("development"), holdout: run("holdout") };
}

export function replay(seed: number, name: string) {
  const data = frozen();
  for (const split of splits) {
    const found = data[split].find((item) => item.seed === seed && item.scenario.name === name);
    if (found) return { split, ...inspect(found) };
  }
  throw new Error("Use a published seed and exact scenario name.");
}
