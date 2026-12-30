# GapBench v1

**A second sale looked exactly like a duplicate.** On holdout seed `3306004023`, the table below shows every line for `lot-d125-119`. The rest of this case matches.

| Position | Amount | Timestamp | Category | Planted operation | GapTrace primary |
|---|---:|---|---|---|---|
| A2 | 286.59 | 2031-04-12 04:00 UTC | counter | Matched | Matched |
| B2 | 286.59 | 2031-04-12 04:00 UTC | counter | Matched | Matched |
| B3 | 286.59 | 2031-04-12 04:00 UTC | counter | New sale | Duplicate |

The raw key screen flagged the entire group because counts differ. GapTrace isolated the surplus row and detected an exact copy. The generator knows that a separate sale occurred. The exported columns cannot establish that fact. Deleting the copy would make the sums agree and erase a valid sale. **Ask for an independent transaction or line identifier before accepting a repair.**

[Holdout tables](#holdout-results) · [Development tables](#development-results) · [All predictions and denominators in aggregate](results.json) · [Scenarios](scenarios.md) · [Scoring protocol](protocol.md) · [Frozen seeds](manifest.json)

## Reproduce

Use [the workspace prerequisites](../../README.md#check-the-workspace) at [the scored revision](https://github.com/NhatThai2109/gaptrace/commit/9fe53d3ebb29cf0cc60b6f2a81a314843c54872b). The generator and scorer need neither an external service nor any exported customer data. Run these commands at the repository root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
work=$(mktemp -d)
npm run --silent gapbench > "$work/results.json"
cmp bench/gapbench/results.json "$work/results.json"
npm run --silent gapbench -- --rows > "$work/rows.jsonl"
npm run --silent gapbench -- --case 3306004023 second-sale
npm test -- tests/gapbench.test.ts
```

The case command returns both input CSV strings, any declared windows, the ledger and each source row's truth and two predictions. Replace `second-sale` with any [template name](scenarios.md). The row stream contains one record per source position for both partitions. It reproduces SHA-256 `30942d745f52866f0c2505317a53a07ce3589b17d4ee898bf191dde2b576faa3`. The [test suite](../../tests/gapbench.test.ts) checks both input hashes, all recorded score cells and a known false explanation.

## Reading the tables

The [first commit](https://github.com/NhatThai2109/gaptrace/commit/605bbf9a860f557cc5d92975621515d879e81137) fixed the generator, planted labels, seed lists, thresholds and scoring rules before any predictions. The two methods receive identical source records. The baseline uses only raw key counts and sums. GapTrace uses the confirmed primary key, normalization, a one-cent tolerance, categories, event times and any declared reporting windows. This is a comparison of two workflows with different information. The latter settings are explicit and differ from the worksheet defaults.

**P** is precision, the share of predictions that hit. **R** is recall, the share of planted positives found. Each measure uses source-row membership. Row columns count records. Amount columns weight each record by its absolute integer cents, including both sides of a pair. A zero carries a row vote and no amount weight. The tables give weighted support in cents. All numerators, denominators, zero counts and confusion cells are in [the JSON](results.json). Percentages round to two places after pooling.

- **Review flag** asks whether a row needs investigation. Any primary label other than `matched` counts as a flag, including `unexplained`. A wrong label can still flag a row correctly. A case with an unchanged sum can have many positive rows.
- **Exact pattern** credits only the planted one of duplicate, formatting, category filter, time, factor, sign and rounding. The baseline makes no pattern claims, so its pattern precision is undefined. Its location labels are scored in full. A wrong pattern is a false explanation. Missing a planted pattern is a miss, even when the row is correctly flagged.
- **Primary labels** include generic changes, one-sided locations, abstentions and clean rows. All 336 GapTrace holdout abstentions correspond to planted ambiguity. The review result cannot establish correct pairings or justified explanations on its own.

## What the worksheet shows

**The worksheet includes matched entries with warnings.** The [worker](../../apps/web/src/worker.ts) includes an entry under **Needs review only** if its primary label differs from `matched` **or** it has an entry-specific note. A repeated-key warning can therefore expand the list even when the amounts match. The predeclared review flag above deliberately scored primary labels only. The following additional assessment was performed after scoring. The original results are unchanged.

| Filter projection onto source rows | Affected rows found | Matched rows also shown | Total shown | Row precision | Row recall | Amount precision | Amount recall |
|---|---:|---:|---:|---:|---:|---:|---:|
| Development | 1,038 | 112 | 1,150 | 90.26% | 100.00% | 98.87% | 100.00% |
| Holdout | 6,041 | 672 | 6,713 | **89.99%** | **100.00%** | **99.12%** | **100.00%** |

On holdout the screen by raw key has higher row precision (93.21%) than this broader list, while finding fewer affected rows (87.29% recall). The 672 additional rows came from recurring lines (288), replayed postings (192), credit and replay (96) and second sales (96). These rows are economically matched, although inspecting a repeated ID may still be reasonable. The number 672 also happens to equal the count of zero-value holdout rows. The two sets differ.

The screen counts entries. The table projects those entries onto individual source positions to make the denominators comparable. It applies the worker predicate to the same configured ledgers. It does not claim 1,584 browser sessions. Run the following separate check after installation at the repository root.

```sh
node --input-type=module <<'JS'
import { runnerImport } from "vite";
const { module: { frozen, inspect } } = await runnerImport("./bench/gapbench/evaluate.ts");
const { module: { percentage } } = await runnerImport("./bench/gapbench/score.ts");
for (const [split, cases] of Object.entries(frozen())) {
  let shown = 0, hits = 0, needed = 0;
  let shownWeight = 0n, hitWeight = 0n, neededWeight = 0n;
  const extras = {};
  for (const item of cases) {
    const { ledger, rows } = inspect(item);
    const notes = new Set(ledger.warnings.filter(w => "entry" in w).map(w => w.entry));
    for (const r of rows) {
      const affected = r.truth !== "matched";
      const weight = r.cents < 0n ? -r.cents : r.cents;
      if (affected) {
        needed++;
        neededWeight += weight;
      }
      const entry = ledger[r.side].assignment[r.row - 1];
      if (r.gaptrace === "matched" && !notes.has(entry)) continue;
      shown++;
      shownWeight += weight;
      if (affected) {
        hits++;
        hitWeight += weight;
      } else extras[r.name] = (extras[r.name] ?? 0) + 1;
    }
  }
  console.log(split, { shown, hits, needed, extras },
    percentage(hits, shown), percentage(hits, needed),
    percentage(hitWeight, shownWeight), percentage(hitWeight, neededWeight));
}
JS
```

## Where the methods fail

- **A useful baseline.** Counts and sums found 5,273 of 6,041 positive holdout rows. They missed 768 and flagged 384 clean rows. On the [separate TradePulse sample](../../docs/promotion-claims.md), the [sanity test](../../tests/gapbench.test.ts) confirms the screen flags both E01 and E02. A shared E01 is also flagged. The sample contributes no benchmark rows.
- **Overconfident explanations.** Of 3,704 GapTrace pattern predictions on holdout, 1,032 were wrong. All came from deliberately misleading scenarios. The false claims were 460 factor rows from equal relative order increases, 236 category rows from lost batches, 96 case-sensitive code rows treated as formatting, 96 full-refund rows treated as sign errors, 96 one-cent fee rows treated as rounding and 48 legitimate sales treated as duplicates.
- **Missed causes.** Of 3,713 planted pattern rows, 1,041 received a different primary. A conversion mixed with repricing accounts for 440 missed factor rows. Two-key conversions add 192. Mixed reporting periods and unrelated omissions account for 96 missed date rows. Sparse timing and category evidence accounts for 237 more date rows and 76 filter rows. The [rules](../../docs/adr/001-assignment.md) intentionally require consistent support. A low recall score can reflect a conservative decision.
- **Weight concentration.** Unit conversions account for 96.32% of planted pattern cents. Missed conversions account for 98.84% of missed pattern cents. This drives 42.02% amount recall overall and 2.10% on mixed cases. The apparent 97.93% amount precision depends on this same scale imbalance.
- **Limits.** Both partitions use the same 33 templates. The four families were designed to stress rules and do not approximate the prevalence of errors in production. The clean family is small, and the hard family includes extremely sparse evidence and observationally indistinguishable records. No out-of-family accuracy or business savings can be inferred.
- **ID order.** The ordinary lot IDs contain no explicit answer, but their serial suffix reveals generation order. All 384 holdout rows ending in serials 1 through 4 were matched. An [additional check](../../tests/gapbench.test.ts) replaced ordinary lot codes with opaque tokens while preserving case and equality. Both predictors returned exactly the same labels at every position in both splits. Do not train a model on these identifiers or treat this sensitivity check as a fresh holdout.

![GapBench holdout precision and recall for the seven patterns. Factor recall is 44.17% by row and 40.50% by amount.](../../docs/evidence/t02/patterns.svg)

## Holdout results

1,584 comparisons, 16,829 source rows and 672 zero values. The underlying source weights sum to 3,283,424,319 absolute cents.

| Question and method | Hits | Predicted | Planted | Row P | Row R | Amount P | Amount R |
|---|---:|---:|---:|---:|---:|---:|---:|
| Review flag · Raw key | 5,273 | 5,657 | 6,041 | 93.21% | 87.29% | 99.53% | 98.60% |
| Review flag · GapTrace | 6,041 | 6,041 | 6,041 | 100.00% | 100.00% | 100.00% | 100.00% |
| Exact pattern · Raw key | 0 | 0 | 3,713 | — | 0.00% | — | 0.00% |
| Exact pattern · GapTrace | 2,672 | 3,704 | 3,713 | 72.14% | 71.96% | 97.93% | 42.02% |

| GapTrace patterns by family | Cases | Exact hits | Predicted | Planted | Row P | Row R | Amount P | Amount R |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| clean | 144 | 0 | 0 | 0 | — | — | — | — |
| single | 624 | 2,091 | 2,091 | 2,091 | 100.00% | 100.00% | 100.00% | 100.00% |
| mixed | 240 | 581 | 581 | 1,117 | 100.00% | 52.01% | 100.00% | 2.10% |
| negative | 576 | 0 | 1,032 | 505 | 0.00% | 0.00% | 0.00% | 0.00% |

### GapTrace · holdout

1,032 false explanations, 1,041 missed pattern rows and 336 abstentions. A dash indicates an empty denominator.

| Primary label | Planted | Of which zero | Predicted | Hits | Planted cents | Row P | Row R | Amount P | Amount R |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `matched` | 10,788 | 384 | 10,788 | 10,788 | 474,897,110 | 100.00% | 100.00% | 100.00% | 100.00% |
| `duplicate` | 144 | 48 | 192 | 144 | 4,555,108 | 75.00% | 100.00% | 69.61% | 100.00% |
| `key_format` | 384 | 96 | 480 | 384 | 13,463,518 | 80.00% | 100.00% | 76.77% | 100.00% |
| `category_filter` | 568 | 0 | 728 | 492 | 25,580,188 | 67.58% | 86.62% | 66.92% | 85.50% |
| `date_cutoff` | 909 | 0 | 576 | 576 | 40,605,961 | 100.00% | 63.37% | 100.00% | 64.11% |
| `factor` | 1,132 | 0 | 960 | 500 | 2,624,748,004 | 52.08% | 44.17% | 99.81% | 40.50% |
| `sign` | 288 | 0 | 384 | 288 | 12,304,864 | 75.00% | 100.00% | 96.39% | 100.00% |
| `rounding` | 288 | 96 | 384 | 288 | 3,823,612 | 75.00% | 100.00% | 44.10% | 100.00% |
| `changed` | 1,132 | 0 | 1,112 | 480 | 28,554,653 | 43.17% | 42.40% | 1.34% | 74.47% |
| `only_a` | 524 | 0 | 364 | 240 | 23,549,506 | 65.93% | 45.80% | 64.50% | 45.45% |
| `only_b` | 336 | 48 | 525 | 240 | 11,839,689 | 45.71% | 71.43% | 38.68% | 66.01% |
| `unexplained` | 336 | 0 | 336 | 336 | 19,502,106 | 100.00% | 100.00% | 100.00% | 100.00% |

### Raw key · holdout

0 false explanations, 3,713 missed pattern rows and 576 abstentions. A dash indicates an empty denominator.

| Primary label | Planted | Of which zero | Predicted | Hits | Planted cents | Row P | Row R | Amount P | Amount R |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `matched` | 10,788 | 384 | 11,172 | 10,404 | 474,897,110 | 93.13% | 96.44% | 92.15% | 97.24% |
| `duplicate` | 144 | 48 | 0 | 0 | 4,555,108 | — | 0.00% | — | 0.00% |
| `key_format` | 384 | 96 | 0 | 0 | 13,463,518 | — | 0.00% | — | 0.00% |
| `category_filter` | 568 | 0 | 0 | 0 | 25,580,188 | — | 0.00% | — | 0.00% |
| `date_cutoff` | 909 | 0 | 0 | 0 | 40,605,961 | — | 0.00% | — | 0.00% |
| `factor` | 1,132 | 0 | 0 | 0 | 2,624,748,004 | — | 0.00% | — | 0.00% |
| `sign` | 288 | 0 | 0 | 0 | 12,304,864 | — | 0.00% | — | 0.00% |
| `rounding` | 288 | 96 | 0 | 0 | 3,823,612 | — | 0.00% | — | 0.00% |
| `changed` | 1,132 | 0 | 2,744 | 1,036 | 28,554,653 | 37.76% | 91.52% | 0.92% | 85.71% |
| `only_a` | 524 | 0 | 1,476 | 524 | 23,549,506 | 35.50% | 100.00% | 36.69% | 100.00% |
| `only_b` | 336 | 48 | 861 | 288 | 11,839,689 | 33.45% | 85.71% | 29.74% | 83.21% |
| `unexplained` | 336 | 0 | 576 | 0 | 19,502,106 | 0.00% | 0.00% | 0.00% | 0.00% |

## Development results

264 comparisons, 2,796 source rows and 112 zero values. The underlying source weights sum to 476,055,089 absolute cents.

| Question and method | Hits | Predicted | Planted | Row P | Row R | Amount P | Amount R |
|---|---:|---:|---:|---:|---:|---:|---:|
| Review flag · Raw key | 914 | 978 | 1,038 | 93.46% | 88.05% | 99.48% | 98.28% |
| Review flag · GapTrace | 1,038 | 1,038 | 1,038 | 100.00% | 100.00% | 100.00% | 100.00% |
| Exact pattern · Raw key | 0 | 0 | 625 | — | 0.00% | — | 0.00% |
| Exact pattern · GapTrace | 450 | 647 | 625 | 69.55% | 72.00% | 96.96% | 38.42% |

| GapTrace patterns by family | Cases | Exact hits | Predicted | Planted | Row P | Row R | Amount P | Amount R |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| clean | 24 | 0 | 0 | 0 | — | — | — | — |
| single | 104 | 347 | 347 | 347 | 100.00% | 100.00% | 100.00% | 100.00% |
| mixed | 40 | 103 | 103 | 199 | 100.00% | 51.76% | 100.00% | 2.13% |
| negative | 96 | 0 | 197 | 79 | 0.00% | 0.00% | 0.00% | 0.00% |

### GapTrace · development

197 false explanations, 175 missed pattern rows and 56 abstentions. A dash indicates an empty denominator.

| Primary label | Planted | Of which zero | Predicted | Hits | Planted cents | Row P | Row R | Amount P | Amount R |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `matched` | 1,758 | 64 | 1,758 | 1,758 | 75,764,590 | 100.00% | 100.00% | 100.00% | 100.00% |
| `duplicate` | 24 | 8 | 32 | 24 | 700,270 | 75.00% | 100.00% | 68.25% | 100.00% |
| `key_format` | 64 | 16 | 80 | 64 | 2,527,880 | 80.00% | 100.00% | 78.95% | 100.00% |
| `category_filter` | 100 | 0 | 135 | 88 | 3,895,009 | 65.19% | 88.00% | 60.40% | 84.61% |
| `date_cutoff` | 143 | 0 | 92 | 92 | 7,370,334 | 100.00% | 64.34% | 100.00% | 65.51% |
| `factor` | 198 | 0 | 180 | 86 | 367,477,087 | 47.78% | 43.43% | 99.70% | 36.32% |
| `sign` | 48 | 0 | 64 | 48 | 2,474,856 | 75.00% | 100.00% | 97.76% | 100.00% |
| `rounding` | 48 | 16 | 64 | 48 | 694,318 | 75.00% | 100.00% | 40.65% | 100.00% |
| `changed` | 206 | 0 | 192 | 80 | 5,540,221 | 41.67% | 38.83% | 1.71% | 73.39% |
| `only_a` | 95 | 0 | 60 | 40 | 4,331,466 | 66.67% | 42.11% | 64.89% | 42.33% |
| `only_b` | 56 | 8 | 83 | 40 | 2,112,864 | 48.19% | 71.43% | 40.29% | 68.63% |
| `unexplained` | 56 | 0 | 56 | 56 | 3,166,194 | 100.00% | 100.00% | 100.00% | 100.00% |

### Raw key · development

0 false explanations, 625 missed pattern rows and 96 abstentions. A dash indicates an empty denominator.

| Primary label | Planted | Of which zero | Predicted | Hits | Planted cents | Row P | Row R | Amount P | Amount R |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `matched` | 1,758 | 64 | 1,818 | 1,694 | 75,764,590 | 93.18% | 96.36% | 91.48% | 97.29% |
| `duplicate` | 24 | 8 | 0 | 0 | 700,270 | — | 0.00% | — | 0.00% |
| `key_format` | 64 | 16 | 0 | 0 | 2,527,880 | — | 0.00% | — | 0.00% |
| `category_filter` | 100 | 0 | 0 | 0 | 3,895,009 | — | 0.00% | — | 0.00% |
| `date_cutoff` | 143 | 0 | 0 | 0 | 7,370,334 | — | 0.00% | — | 0.00% |
| `factor` | 198 | 0 | 0 | 0 | 367,477,087 | — | 0.00% | — | 0.00% |
| `sign` | 48 | 0 | 0 | 0 | 2,474,856 | — | 0.00% | — | 0.00% |
| `rounding` | 48 | 16 | 0 | 0 | 694,318 | — | 0.00% | — | 0.00% |
| `changed` | 206 | 0 | 484 | 190 | 5,540,221 | 39.26% | 92.23% | 1.28% | 86.60% |
| `only_a` | 95 | 0 | 259 | 95 | 4,331,466 | 36.68% | 100.00% | 39.30% | 100.00% |
| `only_b` | 56 | 8 | 139 | 48 | 2,112,864 | 34.53% | 85.71% | 30.13% | 84.58% |
| `unexplained` | 56 | 0 | 96 | 0 | 3,166,194 | 0.00% | 0.00% | 0.00% | 0.00% |
