# Retail volume revisions in Great Britain

**Ten of twelve months changed.** The same July 2025 monthly growth rate went from +0.6% to +1.4%. August switched from +0.1% growth to a −0.5% fall. A report copied from an older release would disagree with the new release even if the copy were exact.

The Office for National Statistics (ONS) published the [November 2025 bulletin](https://www.ons.gov.uk/businessindustryandtrade/retailindustry/bulletins/retailsales/november2025) on 19 December and the [December 2025 bulletin](https://www.ons.gov.uk/businessindustryandtrade/retailindustry/bulletins/retailsales/december2025) on 23 January 2026. Section 7 of the latter publishes the two vintages together in [Table 1, CSV](https://www.ons.gov.uk/download/table?format=csv&uri=/businessindustryandtrade/retailindustry/bulletins/retailsales/december2025/c8beff7a.json). This is one retrospective table containing two release columns. We used the two monthly columns for seasonally adjusted volumes and excluded both three-month columns. Join on reference month. Keep publication dates as version identifiers.

| Month | November release (%) | December release (%) | Revision (percentage points) |
|---|---:|---:|---:|
| 2024-12 | −0.5 | −0.2 | +0.3 |
| 2025-01 | −0.3 | −0.1 | +0.2 |
| 2025-02 | 1.5 | 1.4 | −0.1 |
| 2025-03 | 0.9 | 1.1 | +0.2 |
| 2025-04 | −0.4 | −0.4 | 0.0 |
| 2025-05 | −1.5 | −1.3 | +0.2 |
| 2025-06 | 0.3 | 0.5 | +0.2 |
| 2025-07 | 0.6 | 1.4 | +0.8 |
| 2025-08 | 0.1 | −0.5 | −0.6 |
| 2025-09 | 0.8 | 1.0 | +0.2 |
| 2025-10 | −0.9 | −0.8 | +0.1 |
| 2025-11 | −0.1 | −0.1 | 0.0 |

The [CLI output](revisions.json) located ten changed values and two matches. At scale 1 the signed sum of revisions is **+1.5 percentage points** and the sum of absolute revisions is **2.9 points**. These are reconciliation checksums across printed monthly rates. Neither is an annual growth rate, an amount of money or a compound return. No statistical cause was inferred by the ledger.

**Why the releases differ.** ONS reports that updated submissions from large retailers, especially food retailers, increased the number of revisions. It also discusses re-estimated seasonal factors and replacing imputed values with later responses. The bulletin provides context for the series as a whole. It does not apportion July's +0.8 points among the mechanisms. A reviewer should retain the release date and reconcile like vintages. This example has no independent per-row cause labels and receives no GapBench score.

## Reproduce

From the repository root after [installation](../../README.md#check-the-workspace), build the CLI. Only the explicit download contacts ONS. The [script](replay.py) requires the exact saved response digest, selects the common period, writes two temporary CSVs and checks the CLI against independent Decimal arithmetic. If the upstream bytes change, review the new table separately.

```sh
npm run build -w @gaptrace/cli
work=$(mktemp -d)
curl -fLsS 'https://www.ons.gov.uk/download/table?format=csv&uri=/businessindustryandtrade/retailindustry/bulletins/retailsales/december2025/c8beff7a.json' -o "$work/table.csv"
python3 bench/ons/replay.py "$work/table.csv" > "$work/replay.json"
cmp bench/ons/revisions.json "$work/replay.json"
```

## Attribution

The source is the Office for National Statistics, Monthly Business Survey, Retail Sales Inquiry. Table 1 of the December 2025 bulletin. Dates standardized and monthly columns extracted by GapTrace. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). See the [ONS terms](https://www.ons.gov.uk/help/terms-conditions). No endorsement is implied.
