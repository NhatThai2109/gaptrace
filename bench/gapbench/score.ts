import { labels } from "./corpus.js";
import type { Label } from "./scenarios.js";

export type Observation = { truth: Label; prediction: Label; cents: bigint };
export const patterns = new Set<Label>([
  "duplicate",
  "key_format",
  "category_filter",
  "date_cutoff",
  "factor",
  "sign",
  "rounding",
]);
const zero = () => ({ rows: 0, cents: 0n, zeros: 0 });
type Weight = ReturnType<typeof zero>;
type Cell = Weight & Pick<Observation, "truth" | "prediction">;
type Select = (cell: Cell) => boolean;

export function percentage(hits: bigint | number, total: bigint | number) {
  if (!total) return null;
  const n = BigInt(total);
  const scaled = (10000n * BigInt(hits) + n / 2n) / n;
  return `${scaled / 100n}.${String(scaled % 100n).padStart(2, "0")}%`;
}

function counts<T extends number | bigint>(hits: T, predicted: T, planted: T) {
  return {
    hits,
    predicted,
    planted,
    precision: percentage(hits, predicted),
    recall: percentage(hits, planted),
  };
}

export function score(rows: Observation[]) {
  const matrix = new Map<string, Cell>();
  for (const { truth, prediction, cents } of rows) {
    const key = `${truth}/${prediction}`;
    const cell = matrix.get(key) ?? { truth, prediction, ...zero() };
    cell.rows++;
    cell.cents += cents < 0n ? -cents : cents;
    if (!cents) cell.zeros++;
    matrix.set(key, cell);
  }
  const confusion = [...matrix.values()];
  function sum(include: Select) {
    const result = zero();
    for (const cell of confusion)
      if (include(cell)) {
        result.rows += cell.rows;
        result.cents += cell.cents;
        result.zeros += cell.zeros;
      }
    return result;
  }
  function metric(include: (label: Label) => boolean, exact = true) {
    const planted = sum((c) => include(c.truth));
    const predicted = sum((c) => include(c.prediction));
    const hits = sum(
      (c) => include(c.truth) && include(c.prediction) && (!exact || c.truth === c.prediction),
    );
    return {
      rows: counts(hits.rows, predicted.rows, planted.rows),
      cents: counts(hits.cents, predicted.cents, planted.cents),
    };
  }
  const perLabel = {} as Record<Label, ReturnType<typeof metric>>;
  for (const label of labels) perLabel[label] = metric((l) => label === l);
  return {
    total: sum(() => true),
    review: metric((l) => l !== "matched", false),
    patterns: metric((l) => patterns.has(l)),
    falseExplanations: sum((c) => patterns.has(c.prediction) && c.truth !== c.prediction),
    missedPatterns: sum((c) => patterns.has(c.truth) && c.truth !== c.prediction),
    abstentions: sum((c) => c.prediction === "unexplained"),
    perLabel,
    confusion,
  };
}
