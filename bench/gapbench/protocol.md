# GapBench v1 · Protocol fixed before scoring

The question is whether a suggested label identifies the **planted reason** on a particular source row. A second question is whether that row was flagged for review at all. A plausible pattern can be wrong about business intent. Count that error even if every cent balances.

## Freeze and scope

- The engine and readers are from [the T01 parent](https://github.com/NhatThai2109/gaptrace/commit/eb3eda521eba7ccf95d40cbd9f1fce2020441355). No changes to the product or detector thresholds during this study.
- Freeze the [generator](scenarios.ts), [label definitions](scenarios.md), parameters below, seed lists and the SHA-256 of each complete ordered corpus, including answers, in a commit before any prediction. Regenerate and verify both partitions before scoring. Development seeds are 710001–710008. The 48 holdout seeds are a single draw without replacement from unsigned 32-bit integers above 10,000,000. Keep the draw, even if performance is poor. [Manifest](manifest.json).
- Per partition the hashed stream is one compact UTF-8 JSON array `[seed,scenario]` per line with LF. Retain generator property order. Integer cents are decimal strings in JSON. Seed order is the order in the manifest. Keys, amounts, timestamps and categories make the inputs. Labels, scenario names and families stay outside both predictors.
- Development and holdout share templates. The holdout tests new instances, not unknown families or production prevalence. The three Understand examples, their combinations, the TradePulse walk-through, T01 data, human tasks and public figures are excluded. A future change informed by these published results needs a new holdout for a new blind claim.

## Inputs and methods

Use the same two CSVs per case. Read the columns `id,amount,date,category`, with signed values at scale 2 and explicit dot decimal. Truth identifies each source position by seed, scenario, side and one-based logical data row. Check parser fidelity, exhaustive assignment and conservation. Stop on invalid input, lost or repeated positions, or a mismatch with the frozen corpus. Never drop failed cases from denominators.

1. **Raw key baseline.** Group by unchanged id. Compare counts and exact signed sums. Mark all members of a key found on one side as `only_a` or `only_b`. When both sides exist, flag unequal counts as `unexplained`, equal counts with unequal sums as `changed` and equal counts and sums as `matched`. This useful screening rule can flag innocent common rows of a repeated key. It has no pattern classifier. Give it full credit for every correctly flagged row and every correct label. Report the separate TradePulse sanity check outside the benchmark.
2. **GapTrace.** Use posting mode, trim, NFC, ASCII case folding and numeric leading-zero removal, a 0.01 tolerance, mapped timestamp and category and only the scenario's declared windows. Use the primary ledger entry cause of every referenced row, including both members of a pair. Notes give no extra credit. This measures a configured run with more evidence than the baseline. The defaults leave normalization and tolerance off.

## Scoring

For each label and method, add 1 per source row and separately add its absolute integer cents. Sum these weights over the entire split before dividing. Record the complete confusion counts and weight totals. Count zero-valued observations separately. They contribute to row metrics and have zero amount weight. A zero-delta pair with nonzero source values has weight on both sides. These weights measure source exposure and can far exceed grouped gross.

- Per label, true positives are rows with that truth and prediction. Precision divides by predicted support. Recall divides by planted support. An empty denominator is undefined (`null` in JSON and a dash in tables). Include `matched` and `unexplained` as controls.
- For **review flags**, positive means any label except `matched`. Count a hit when both truth and prediction call for review, regardless of the suggested cause. This includes unresolved rows and does not assert that money has been explained.
- For **explanations**, pool the seven pattern labels only. A hit requires the exact planted label. Divide hits by predicted patterns for precision and by planted patterns for recall. A wrong pattern is both a false explanation and, when the planted label was a pattern, a miss. The baseline makes no such claims. `changed`, `only_a` and `only_b` locate differences. `unexplained` is an abstention, including when warranted.
- Publish both splits, support, per-family results, wrong explanations, misses, abstentions, zero-weight counts and reproducible errors. Ratios are descriptive. Rows in a batch are correlated, and a synthetic workload supplies no population confidence interval.
