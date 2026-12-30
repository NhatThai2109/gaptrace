# Stage 4 · Testing GapTrace

**30 December 2026 · T01.** On the owner's laptop, the worksheet displayed the correct summary for 100,000 rows per file in **565.0 ms** on the first run. The median of five more runs was **534.9 ms**. The two certificate checkers returned the expected verdict on **24,000 submissions** from 2,000 distinct source pairs. [Run record and CI](evidence/T01.md) · [Raw browser measurements](evidence/t01-browser.json) · [Test plan](02-plan.md#6-verification-and-measurement)

## Test decision

**The technical evidence is ready for owner review.** The [T02 checks](evidence/T02.md) cover synthetic accuracy and a public example. The [T01 checks](evidence/T01.md) below cover the six properties, two verifiers, privacy and laptop measurements. The owner deferred the timed trial. User observations and time savings remain unmeasured. Keep [Review](https://github.com/NhatThai2109/gaptrace/issues/22) for a fresh session after approval.

## GapBench

**Use the flagged rows to investigate. Ask for source evidence before acting on a cause.** On 1,584 held-out comparisons the configured ledger marked all 6,041 affected rows with a non-matched primary label. The broader worksheet filter includes 672 additional matched rows with warnings. The engine correctly named the planted pattern on **2,672 of 3,704 pattern predictions**. The high flag score and much lower explanation score answer different questions.

| Holdout assessment | Row precision | Row recall | Amount precision | Amount recall |
|---|---:|---:|---:|---:|
| Raw key counts and sums · needs review | 93.21% | 87.29% | 99.53% | 98.60% |
| GapTrace · primary label only | 100.00% | 100.00% | 100.00% | 100.00% |
| GapTrace · worksheet filter with warnings | **89.99%** | **100.00%** | 99.12% | 100.00% |
| Raw key counts and sums · exact pattern | — | 0.00% | — | 0.00% |
| Configured GapTrace · exact pattern | **72.14%** | **71.96%** | **97.93%** | **42.02%** |

The worksheet filter row is a [separate post-score check](../bench/gapbench/README.md#what-the-worksheet-shows). It applies the worker's warning rule to all scored entries and counts their source rows. On this measure, the baseline has higher precision and lower recall. The original [primary-label metric](../bench/gapbench/protocol.md#scoring) excludes notes.

The baseline flags both discrepancies in the separate public TradePulse example. It makes no pattern predictions, so pattern precision is undefined. GapTrace uses extra context, normalization and one-cent tolerance. The [full tables](../bench/gapbench/README.md#holdout-results) give both methods and splits for all twelve labels. The [frozen protocol](../bench/gapbench/protocol.md) gives every physical source row one vote, then separately weights it by absolute source cents. Of 16,829 holdout rows, 672 have zero amount. Their votes remain in row metrics.

![GapBench holdout precision and recall for the seven patterns. Factor recall is 44.17% by row and 40.50% by amount.](evidence/t02/patterns.svg)

**Weakest results.** All 1,032 false explanations came from the 576 deliberately misleading cases. The engine missed all 505 actual pattern rows in that family. In mixed cases it recovered just 2.10% of planted pattern weight. Factors dominate that denominator. Across holdout it missed 1,041 pattern rows and abstained on 336 ambiguous rows. The [second-sale example](../bench/gapbench/README.md) shows how a legitimate new sale is mistaken for a duplicate. These are repeated synthetic templates with new seeds. Their frequencies do not represent a customer population.

The [development and holdout lists](../bench/gapbench/manifest.json), generator and targets were [frozen before scoring](https://github.com/NhatThai2109/gaptrace/commit/605bbf9a860f557cc5d92975621515d879e81137). There was no detector adjustment after seeing results. All T01 examples, public examples, the three worked cases and their combinations stay outside the holdout and timed tasks. The published seeds are now visible and cannot support a second blind claim after tuning.

## Evidence outside GapBench

- **Published revisions.** The [ONS replay](../bench/ons/README.md) uses two published estimates for each of twelve months. Ten changed. July 2025 moved up by 0.8 percentage points and August moved down by 0.6. The signed and absolute sums of the revisions are +1.5 and 2.9 percentage points. Treat them as checksums of monthly differences. The bulletin supplies revision context. The ledger only locates changed numbers.
- **Human trial deferred.** Run `npm run trial` after installation to prepare an offline comparison. The spreadsheet comes first and GapTrace second with different records. See the [first-attempt protocol and five-minute volunteer script](../bench/trial/README.md). The owner chose to test later. No human timings, consented feedback or claimed savings. Machine runtimes below are separate.

## An example that should stay unresolved

The [combined case](01-understand.md#the-combined-challenge-to-try-next) uses a composite key so promotion claims, reporting periods and product codes stay separate. The [regression](../tests/identity.test.ts) reads the published CSV files and rebuilds a fresh ledger after each change. The two changes after deduplication are explicit source corrections in this synthetic scenario. They require source evidence in a real investigation.

| State of B | A | B | Net B − A | Grouped gross |
|---|---:|---:|---:|---:|
| Eight rows per file | 510 | 485 | −25 | 385 |
| Remove the surplus E01 | 510 | 360 | −150 | 260 |
| Restore E02 | 510 | 485 | −25 | 135 |
| Re-extract C01–C03 from the source on A's boundaries | 510 | 515 | +5 | 5 |

The final +5 belongs to a collision between two spellings in A and a repeated key in B. All four references survive. Located and explained amounts are both zero. Item-level gross remains unknown. Matching the overall totals by force would hide this open question.

## Six properties

Each seed below is for a reproducible test. A trial can run several comparisons and assertions.

| Property | Test and data | What would fail |
|---|---|---|
| Conservation | [Ledger](../tests/ledger.property.test.ts) · 61004, 200 planned ledgers and 61005, 500 generated trials | A sum of signed entries different from B minus A or an incorrect sum of absolute entry deltas |
| Coverage | [Ledger](../tests/ledger.property.test.ts) · 61005, same 500 trials | Missing, repeated or misassigned source positions, even when their value is zero |
| Antisymmetry | [Ledger](../tests/ledger.property.test.ts) · 61007, 500 trials and [monetary](../tests/monetary.property.test.ts) · 61010, 120 cases | A changed gross, a gap or side-specific cause that fails to mirror, or a factor that fails to invert |
| Order independence | [Ledger](../tests/ledger.property.test.ts) · 61006, 500 trials and [identity](../tests/identity.property.test.ts) · 61009, 750 trials | A permutation changes semantic membership, deltas, warnings or causes. Interchangeable copies can change physical position. |
| No silent zeros | [Ledger](../tests/ledger.property.test.ts) · 200020, 500 trials and [amounts](../tests/amount.property.test.ts) · 42001–42004, 500 each | A balanced zero control stops working, a damaged measure produces a ledger, or its side, row, column or reason goes missing |
| Repair prediction | [Repairs](../tests/repairs.test.ts) · 160018, 200 trials | Predicted totals or gap disagree with a freshly materialized CSV comparison, the replay gross differs, selection order matters or source records change |

The [context cases](../tests/context.property.test.ts) also run 56 scenarios from seed 61011 forward and reversed, with and without a side swap. Each side has its own column positions. The mappings and declared windows follow the files. Positions and raw byte hashes can legitimately change.

## Certificate cross-check

[Generate](../tests/certificate-cases.ts) seeds **200001–202000** in order. The [test](../tests/crosscheck.test.ts) checks distinct input hash pairs and all scales 0–12. It compares parsed integer units against the generator before issuance. The corpus includes 994 posting and 1,006 aggregate runs. Of the same 2,000 pairs, 709 use composite keys and 988 mix CSV and TSV. Inputs vary signs, copies, Unicode, 38-digit integers, grouping, decimal separators, column positions, BOMs, quoting and line endings.

| Per pair | Submissions across seeds | Required verdict |
|---|---:|---|
| Original with its retained digest | 2,000 | VERIFIED |
| Original without digest, ad hoc without digest, appended certificate whitespace without digest | 6,000 | CONSISTENT |
| Appended whitespace with the old digest, one changed input byte, one changed contract value | 6,000 | INVALID for anchor, input or contract respectively |
| Move a zero row in the reverse assignment, increase gross by one unit, change a single amount and refresh its input hash | 6,000 | INVALID for coverage, total, or entry/total respectively |
| Exchange two unequal entry deltas, or transfer the corresponding amount between two source rows and refresh the input hash | 4,000 | INVALID for entry in both cases, despite unchanged side totals, net and gross |

Every alteration starts from the original. Only the whitespace anchor check supplies a digest among the negative cases. A single changed amount breaks two checks, so either applicable failure reason is valid under the [specification](certificate-spec.md#5-verification-procedure). The final two controls isolate per-entry arithmetic. The [equal-value reassignment](../fixtures/certificate/v1/equal/) is a different case. It remains consistent without an independent digest because the new references still balance.

The harness calls the [browser checker](../apps/web/src/verify.ts) on Blobs in Node and the original [Python checker](../verifier/) on temporary files in batches of 100 seeds. Python receives paths and arguments only. Each implementation is checked against the expected outcome. The test also pins the ordered corpus digest. [CLI smoke tests](../scripts/smoke.test.mjs) separately exercise real processes and exit codes. The 24,000 comparisons are function-level submissions, including 16,000 expected rejections. Contracts here are opaque byte bindings. Policy meaning is checked separately. A digest calculated from the test original models a known anchor. It cannot establish provenance or the business cause of a discrepancy.

## Browser timings

| Rows per file | First run (ms) | Warm 1 | Warm 2 | Warm 3 | Warm 4 | Warm 5 | Warm median (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| 10,000 | 183.0 | 162.5 | 179.6 | 177.4 | 178.6 | 178.5 | **178.5** |
| 100,000 | 565.0 | 534.9 | 545.1 | 536.3 | 534.2 | 530.3 | **534.9** |

All 12 measured runs completed. Every 100k run met the [five-second target](02-plan.md#6-verification-and-measurement). No page error, socket or network request was observed after startup. [Raw JSON](evidence/t01-browser.json) records the phase times, CSV sizes and hashes, expected screen values and locally loaded worker scripts. [Early instrumentation failure](evidence/T01.md#test-history).

- **Machine.** Apple M4, 10 logical CPUs, 16 GiB RAM, macOS 15.6.1 (24G90), arm64. Node 22.17.1, Playwright 1.64.1 and headless Chrome 159.0.8154.113 at 1280 × 870.
- **Inputs.** [Deterministic generator](../scripts/measure.mjs) with unique A identifiers, signed two-decimal amounts and a quoted UTF-8 note. For each block of 100 rows in B, replace the second row with a copy of the first, add 17 cents to the third and reverse the fourth sign. Reverse B's order. No worked example is reused. At 100k the two files total 8,431,064 bytes.
- **Clock.** Serve the production build on loopback. Start a fresh Chrome process for each size. Load the worksheet and fonts, take the context offline and select disk files. Start `performance.now()` just before **Review columns** triggers the file reads. Include parsing, the 80 ms preview delay, profiling, grouping and worker transfers. Click **Compare files** as soon as enabled. Wait for five metrics, the first 20 rows and two animation frame callbacks before stopping. This allows a render opportunity.
- **Checks.** Assert both displayed totals, all five metrics and the first page range using independently computed integer expectations on each run. At 100k this means 101,000 entries, net −26,514,897.26 and grouped gross 74,328,760.00. Located equals gross. Explained is 55,746,720.00. No group is unresolved. Reset via **Start over** for each warm run. The tab stays open and the app creates a fresh worker.
- **Limits.** The first run has a new browser process. OS disk caches were left intact. The measurement excludes application startup, file generation and selection, human decisions, full-table scrolling, optional exports and verification. It measures one workload on one laptop. Wide tables, extreme duplication, other browsers, contention and lower-memory devices can change the result. No peak RAM or time saved by an analyst is inferred.

To repeat with the [workspace prerequisites](../README.md#check-the-workspace), run from the repository root. The timing command writes progress to stderr and JSON to stdout. It stops on a failed assertion. CI runs correctness checks independently of laptop speed.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run --silent measure > /tmp/gaptrace-measure.json
```

### Separate row limit probe

The same three-column workload also completed at the [parser limit](../packages/engine/src/table.ts) of **200,000 rows per side**. The [six extra runs](evidence/t01-limit.json) gave 1,032.0 ms on the first run, then 976.8, 980.4, 964.4, 976.6 and 967.1 ms. The warm median was **976.6 ms**. Both files together occupied 17,142,702 bytes. The worksheet reported 202,000 entries and gross 296,657,520.00. This probe exercises row pressure with modest file sizes. The 200,001-row rejection and injected failure below cover different paths.

To repeat the extra series after building on macOS or Linux, change only the size list in the script stream. The checked-in command keeps the two planned sizes.

```sh
sed 's/\[10000, 100000\]/[200000]/' scripts/measure.mjs | node --input-type=module
```

## Data flow and threat model

The user controls the local computer, selects the files and decides which results to share. Inputs, pasted text, contracts and certificates are untrusted. A source row, amount, key, exception or downloaded report can contain sensitive information. [Local processing design](adr/003-local-processing.md) · [Masking limits](../README.md#mask-columns)

```mermaid
flowchart TD
  Host[Static host] -->|App assets at startup| UI[Browser worksheet]
  Files[Selected files or paste] --> UI
  UI -->|Local worker message| Work[Read and validate]
  Work -->|Confirmed mapping| Ledger[Exact ledger in worker]
  Ledger -->|Summary and requested pages| UI
  UI -->|Explicit action| Out[Clipboard or local downloads]
  Disk[Local files and contract] --> CLI[CLI and same ledger engine]
  CLI --> Policy[Policy outcome and exit code]
  CLI -->|Requested files| Out
  Originals[Source bytes and certificate] --> Verify[Browser verifier or Python verifier]
  Anchor[Optional independently held digest] --> Verify
  Verify --> Verdict[Verification verdict]
```

| Threat | Controls exercised | Residual risk |
|---|---|---|
| Input disclosure during import, reset or error handling | [Chrome checks](../scripts/browser.test.mjs) monitor requests in page and worker contexts, sockets, masked canaries and fixed error messages. Selected flows run offline. The [document](../apps/web/index.html) restricts connections. | The host sees startup requests. A compromised build, browser extension or device could read the data. Reset retires the worker without promising secure erasure. |
| Oversize or malformed input, memory pressure | [Parser limits](../tests/input.test.ts), [control characters](../tests/input.controls.test.ts), 64 MiB + 1 byte and 200,001-row browser cases, cancellation during a 190,000-row import and a simulated worker transfer allocation failure. The oversized and fault cases produce no summary and permit a fresh run. | Limits apply per file. Real tab eviction and OS exhaustion may prevent recovery. The injected failure exercises error handling. No forced machine-wide exhaustion was attempted. |
| Spreadsheet formula or markup execution, accidental disclosure | [Report cases](../tests/reports.test.ts), [linked masking](../tests/masking.test.ts), synthetic browser and CLI exports. A masked measure suppresses financial results. | Visible columns, row positions, totals and hashes permit inference. Clipboard contents and earlier downloads persist. Review the destination and import settings. |
| False pass, stale waiver or wrong reporting window | [Strict contracts](../tests/contract.test.ts), [policy tests](../tests/policy.test.ts) and [CLI checks](../scripts/smoke.test.mjs) exercise expired and over-cap exceptions, changed input digests, missing columns, unreadable values, empty sources, mixed timestamps and malformed delimiters. | A valid rule can encode the wrong business policy. A user must confirm the export scope, scale and keys. Optional date metadata in an exploratory comparison has weaker requirements than a declared policy window. |
| Balanced tampering or misinterpreted verification | [Independent agreement](#certificate-cross-check), reverse assignments, anchored and unanchored controls. A failing policy can still produce a verifiable certificate. | Obtain the expected digest independently. An attacker controlling both the certificate and the purported anchor can replace both. Correct arithmetic alone cannot establish correct grouping. |

[Playwright](../scripts/browser.test.mjs) also exercises keyboard focus, narrow screens and cancellation. [Selected axe rules](../scripts/worksheet.mjs) cover WCAG 2.0 A/AA and 2.1 AA tags on tested states, including the simulated transfer failure. Automated checks leave manual review, assistive technology coverage and incomplete rules open. See the [published accessibility observations](evidence/B17.md#published-revision).
