# Stage 5 · Independent review

**30 December 2026 · [R01](https://github.com/NhatThai2109/gaptrace/issues/22)**

Two valid-looking policy passes were wrong. A reporting-period explanation also survived evidence that should have ruled it out. All three high-severity findings are corrected on the [review branch](https://github.com/NhatThai2109/gaptrace/compare/6d7a8c1353817d5cc9ab21572fb269af88c65298...review/r01-independent). At review time, [B17](evidence/B17.md#published-revision) still required manual mask checks after leaving the sample. [The subsequent v1.0.0 publication](evidence/S01.md#published-release) includes these fixes.

## Scope and independence

The owner accepted [Test](04-test.md) with GO for R01. The lead retained the project conversation. A new Codex reviewer with no inherited conversation took the engineering and controller passes against [the T02 revision](https://github.com/NhatThai2109/gaptrace/commit/6d7a8c1353817d5cc9ab21572fb269af88c65298). A second fresh reviewer challenged ledger invariants. The lead reproduced findings, wrote regressions and made corrections. Another fresh local review isolated the three stacked PR changes. These were Codex contexts on the same repository, with access to its documentation. No outside auditor or human approval is implied. [Assignment record](evidence/MODEL_LOG.md#review-r01--30-december-2026)

High means an incorrect clearance or unsupported attribution that could drive a financial decision. Medium means a misleading review surface or unintended exposure in a local workflow. Low means an important qualification was missing from otherwise correct arithmetic. The locations below refer to the original revision unless stated. Each linked correction includes the regression or is covered by the replay below.

## Findings and outcomes

| Severity | Reproducer and observed behavior | Correction and evidence |
|---|---|---|
| High · required category | [check.ts L58](https://github.com/NhatThai2109/gaptrace/blob/6d7a8c1353817d5cc9ab21572fb269af88c65298/apps/cli/src/check.ts#L58). Declare a category on both sides of a one-row comparison. A quoted line feed in both cells passed. A nonbreaking space also passed. Only spaces and tabs were considered empty. | [0d7b794](https://github.com/NhatThai2109/gaptrace/commit/0d7b7940084b154bfa22734e3facda937572dc53) checks the same whitespace boundary as the category detector. Either side can now stop the run with `INCONCLUSIVE / missing_category` and no certificate. Nonblank values retain exact spacing. |
| High · wrong inputs | [check.ts L89](https://github.com/NhatThai2109/gaptrace/blob/6d7a8c1353817d5cc9ab21572fb269af88c65298/apps/cli/src/check.ts#L89). With `link` pointing to `actual/sub`, open `link/../gate.yml`. The OS opened the real contract under `actual` but lexical path joining read the surrounding directory’s equal files. The identical contract returned PASS via that path and FAIL via its physical path. | [5a30823](https://github.com/NhatThai2109/gaptrace/commit/5a3082348e0b0034f95d28ee1a86d89b75abc095) resolves the actual parent before joining basenames. Both paths return the same failure. Final-component links are still rejected. Directories must remain stable and trusted. |
| High · global cutoff | [dates.ts L83](https://github.com/NhatThai2109/gaptrace/blob/6d7a8c1353817d5cc9ab21572fb269af88c65298/packages/engine/src/dates.ts#L83). Use January 2026 midnight UTC windows A [1,3) and B [2,4). A has x on day 2 for 1 and 2. B has y on day 3 for 3. The unresolved x group vanished from the eligibility test. The ledger attributed 3 to cutoff with zero net and gross 6. Swapping sides reproduced it. | [80b9dba](https://github.com/NhatThai2109/gaptrace/commit/80b9dba61afcb5a685b10ed0158f1947d4b64002) checks one-sided groups and surplus copies against the unique-key requirement. The x group stays unresolved. The y entry gets a hint only. Explained drops to 0, located remains 3 and gross remains 6. |
| Medium · warning omitted | [dates.ts L78](https://github.com/NhatThai2109/gaptrace/blob/6d7a8c1353817d5cc9ab21572fb269af88c65298/packages/engine/src/dates.ts#L78). In both files place X, 10 exactly at the excluded end of the declared period. The worksheet said “Windows confirmed” with zero review entries. | [3a0cfad](https://github.com/NhatThai2109/gaptrace/commit/3a0cfad27aaa947852f328b6ae45bb208b168e85) preserves the match, adds a review warning to the affected pair and labels windows as user declarations. The strict gate already rejects invalid or out-of-period times. |
| Medium · lost mask | [main.tsx L435](https://github.com/NhatThai2109/gaptrace/blob/6d7a8c1353817d5cc9ab21572fb269af88c65298/apps/web/src/main.tsx#L435). Mask `event_id` in the sample, go back, load two files with that header. The sample reset silently cleared the mask and the new ID appeared. | [2a404ec](https://github.com/NhatThai2109/gaptrace/commit/2a404ec0049f88d33a88edd17556c0e338c1f579) retains the selection across Back even when both input slots clear. At 375 px the replacement key stayed hidden in the DOM, accessible text and observed worker replies. Start over clears it. |
| Medium · indistinguishable masks | [Masking.tsx L66](https://github.com/NhatThai2109/gaptrace/blob/6d7a8c1353817d5cc9ab21572fb269af88c65298/apps/web/src/Masking.tsx#L66). Two headers differing by one versus two internal spaces rendered the same checkbox name. Selecting the first still exposed the other field. | [2a404ec](https://github.com/NhatThai2109/gaptrace/commit/2a404ec0049f88d33a88edd17556c0e338c1f579) displays one-based positions and includes them in accessible names. With reversed columns a keyboard user can pick A4 + B3 separately from A3 + B4. |
| Low · gross wording | [common.tsx L66](https://github.com/NhatThai2109/gaptrace/blob/6d7a8c1353817d5cc9ab21572fb269af88c65298/apps/web/src/common.tsx#L66). Under totals by key, A has X for +1 and −1, B has X for 0. The guide implied both sides would remain visible in gross. | [3a0cfad](https://github.com/NhatThai2109/gaptrace/commit/3a0cfad27aaa947852f328b6ae45bb208b168e85) distinguishes separate entries from internal cancellation. A Chrome replay confirmed the guide, grouped gross 0, one unresolved group and unknown item-level gross. |
| Low · repair summary | [repairs.ts L157 at 2a404ec](https://github.com/NhatThai2109/gaptrace/blob/2a404ec0049f88d33a88edd17556c0e338c1f579/packages/engine/src/repairs.ts#L157). Flip −1 in B to match +1 in A. Both events are from 2025 in a declared 2026 window. The new period warning survived a fresh comparison but the simulation only reported zero differences. | [525f477](https://github.com/NhatThai2109/gaptrace/commit/525f4775fb82d3d29c89338f7d7652ad17d0f515) reports warned matches separately. A row with several notes counts once per ledger entry. In Chrome, zero remaining differences now appears alongside one warned match. |

## Reproduce the review

Use the [locked install and Node version](../README.md#check-the-workspace) from the repository root. The focused tests cover both orientations, the gate, replacement files and the rerun. The independent sweep uses a fresh compilation in a temporary directory because the existing engine output may be stale.

```sh
npm run build
npm test -- tests/dates.test.ts tests/repairs.test.ts tests/gapbench.test.ts
node --test --test-name-pattern=R01 scripts/smoke.test.mjs scripts/browser.test.mjs
out=$(mktemp -d)
cp docs/evidence/r01/audit.mjs "$out/"
./node_modules/.bin/tsc -p packages/engine --noEmit false --rootDir packages/engine/src --outDir "$out/dist"
node "$out/audit.mjs"
```

The [sweep](evidence/r01/audit.mjs) exercised 24,672 comparison cases in three orientations. It reversed the files and windows and separately reversed A and rotated B. Across 74,016 comparisons it checked signed sums, absolute entry deltas, single membership, reverse references, cause evidence, symmetry, and the ordering of explained, located and gross. It checked 2,661 zero-net offset alerts and 9,159 zero-gross alerts with nonmatching entries. It rejected 35 malformed or ambiguous amount cases and retained one minor unit at scale 12 above the safe integer range.

The reviewer and lead saw the same totals before and after the corrections. The sweep exercised 5,131 nonempty selections across 3,907 plans. It recomputed edited totals with integers and checked original snapshots, reversed selections and overlap rejection. Rerun gross was checked against another call to the same matcher. These counts are separate from the [workspace suite](evidence/R01.md). The cutoff failure is a useful limit on symmetry tests. An incorrect label can survive swapping the files.

## Controller decision

Hold the [sample batch](promotion-claims.md). An independent [policy and certificate replay](policy.md#verify-a-blocked-batch) returned FAIL and VERIFIED for the same inputs. Manual removal of B row 2 in a temporary copy gave totals 230 and 105, net −125 and gross 125. No original changed. A second legitimate sale can still look like an extra posting. [GapBench](../bench/gapbench/README.md#where-the-methods-fail) deliberately exposes this limitation. Retain the descriptive copy pattern and require a source check before any correction. No detector tuning or improved accuracy claim follows from this review.

The [review record](evidence/R01.md) separates local findings, hosted requests and the five-question exercise. No high-severity finding from this review remains open on the corrected branch. The owner decides the gate and all merges. A future publication needs separate approval.
