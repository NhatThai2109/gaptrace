# Should this promotion claim batch move forward?

**GapTrace × TradePulse · [P02](https://github.com/NhatThai2109/gaptrace/issues/32) · Approved scenario, 27 December 2026**

A QA reviewer has one decision to make before passing a distributor's batch to the next team. Did the import preserve every submitted line? **Hold this batch for investigation.** Both reports contain three rows totaling 230, but one ID appears twice in staging and another never appears there.

This is a fictional use of the [original payment example](01-understand.md#1-a-duplicate-and-an-omission-cancel). The checks below are targets for the [delivery plan](02-plan.md). The [B10 worksheet walkthrough](evidence/B10.md) reproduces all six references. [B11](evidence/B11.md) documents the CLI. The [B12 replay](evidence/B12.md) compares files from the [public worksheet](https://nhatthai2109.github.io/gaptrace/) with the CLI and checks that the sample labels disappear after starting over. The [local B13 example](evidence/B13.md) binds the same files and sample contract to an unsigned certificate. The [B14 replay](evidence/B14.md) independently checks that certificate, changes one amount and tests an equal-value swap. The [B15 policy replay](evidence/B15.md) blocks this verified batch because the contract allows neither difference. The [B16 replay](evidence/B16.md) predicts and measures the remaining gap on an in-memory copy. See [status](evidence/STATUS.md) for the remaining steps.

## What the two files represent

- [A](../fixtures/understand/offset/a.csv) is a distributor's submitted promotion claim batch. [B](../fixtures/understand/offset/b.csv) is a staging export of that same batch before eligibility checks, adjustments or settlement.
- Assume a common reporting window and sign convention. One raw text `event_id` represents one posting. Read `amount` at scale 2, with a decimal point and no grouping. For this example, one unit represents 1,000 VND. A negative line reduces the claim.
- The two columns cannot establish batch identity, timing, currency or workflow state. Confirm those facts with the source owner. If an order can have several valid lines, obtain a line key before treating a repeat as surplus. Do not compare sell-in with sell-out or submitted claims with approved payouts.

[Oracle's promotion workflow](https://docs.oracle.com/en/cloud/saas/supply-chain-and-manufacturing/26b/facri/how-customer-promotion-works.html) and [claim research guide](https://docs.oracle.com/cd/E18727-01/doc.121/e13590/T327028T327038.htm) describe investigation and duplicate checks before settlement. These sources provide business context only. The two files, process assumptions and amounts are synthetic.

## Expected ledger

Count logical data records from 1 after the header. Use posting grain and the original IDs. Each of the six references appears once in the [expected partition](../fixtures/understand/offset/expected.csv).

| Event | Submission A | Staging B | B minus A | Finding |
|---|---|---|---:|---|
| E01 | A1 · 125 | B1 · 125 | 0 | Matched |
| E01 | — | B2 · 125 | +125 | Identical surplus copy |
| E02 | A2 · 125 | — | −125 | Only in A. Ask for the import log or a fresh export. |
| R03 | A3 · −20 | B3 · −20 | 0 | Matched credit |

**Net 0 · gross 250 · located 250 · explained 125 · unresolved groups 0.** E02 has a known position and an unknown cause. The E01 copies are interchangeable. Row order cannot identify which arrived first. Gross measures absolute entry differences. It says nothing about money paid or lost.

Row counts, totals and even the list of amounts agree. A spreadsheet or SQL query grouping by ID and comparing counts and sums also finds both discrepancies. Demonstrate the separate value of a complete row accounting, a check by a second program and a prediction tested on a copy.

## Delivery checks

| Existing task | What a reviewer should be able to reproduce |
|---|---|
| [B06](https://github.com/NhatThai2109/gaptrace/issues/8) · identity | Run the original offset and collision tests. Shuffling must preserve findings. Swapping A and B must reverse contributions and exchange side labels. Keep every row in both tests. Two legitimate postings with distinct IDs and equal amounts must remain distinct. |
| [B10](https://github.com/NhatThai2109/gaptrace/issues/12) to [B12](https://github.com/NhatThai2109/gaptrace/issues/14) · worksheet and CLI | Open the labeled synthetic sample in one click. Reach both differences and all source rows by keyboard. Compare the same bytes and settings in the CLI. The generic file workflow must work without the story or any network call during processing. |
| [B13](https://github.com/NhatThai2109/gaptrace/issues/15) and [B14](https://github.com/NhatThai2109/gaptrace/issues/16) · certificate | Check a newly issued certificate with the independent Python program. Expect CONSISTENT without an external digest, VERIFIED with a matching independently trusted certificate digest and INVALID after changing one input amount against the unchanged certificate. Public test digests serve only as vectors. |
| [B15](https://github.com/NhatThai2109/gaptrace/issues/17) · policy | The [sample contract](../fixtures/certificate/v1/offset/gaptrace.yml) has no exceptions and defaults to zero limits. The [local check](policy.md#verify-a-blocked-batch) returned FAIL (1) with net zero and gross 250. Excepting the surplus alone would leave E02 failing. Missing required configuration gives INCONCLUSIVE (3). No result authorizes payment. |
| [B16](https://github.com/NhatThai2109/gaptrace/issues/18) · repair | The [prediction](evidence/b16/prediction.png) gives B = 105 and net −125 before removing one E01 copy in memory. The [rerun](evidence/b16/rerun.png) confirms both and shows 125 gross. Original downloads are unchanged. Only a source-confirmed replacement with E02 restored and one E01 can support the illustrated return to zero gross. |
| [B17](https://github.com/NhatThai2109/gaptrace/issues/19) · masking | Use a separate synthetic canary in the key field. Check that sample descriptions cannot leak a masked ID into previews, reports or errors. Suppress incompatible exports. |
| [T02](https://github.com/NhatThai2109/gaptrace/issues/21) · evaluation | Keep public examples and their combinations out of holdout and timed tasks. Publish the exact-key baseline, missed causes, false explanations and abstentions. Collect actual timings on distinct unseen cases. |

## Five-minute walkthrough

The [D01 rehearsal](evidence/D01.md#timed-rehearsal) covered each segment from a clean clone of [1efd25a](https://github.com/NhatThai2109/gaptrace/commit/1efd25a433271d1e0c1b0bd7ef51685122b02a0b). The automated run took 4.055 seconds after setup. The table gives presentation targets. No presenter or user was timed. Use the [README](../README.md#five-minute-judge-walkthrough) for the commands.

| Target time | Action |
|---|---|
| 0:00–0:35 | Show the two totals and row counts. Ask whether to advance the batch. |
| 0:35–1:25 | Open the sample. Trace E01 and E02. Explain why only half of gross has a supported pattern. |
| 1:25–2:15 | Predict −125, rerun the simulated removal and explain why E02 requires source evidence. |
| 2:15–3:20 | Return to the originals. Show the independent check and strict policy failure side by side. Alter a copy of one input and repeat the check. |
| 3:20–4:20 | Switch to the [collision control](../fixtures/understand/collision/). With leading-zero removal enabled, `0017` and `017` collapse to `17`. Grouped gross is 5. Possible item-level gross values of 15 and 55 show why the reviewer needs a second key. |
| 4:20–5:00 | Show the measured baseline, one reproducible failure and its correction, then the run instructions and evidence links. |

For questions about dates, use the separate [November example](../fixtures/understand/cutoff/). Its −30 net and 130 gross support a cutoff explanation only after checking the UTC+07 and UTC windows. Filtering the existing B leaves −80. Re-exporting from the source on A's window gives 0.

In the [mixed example](01-understand.md#the-combined-challenge-to-try-next), keep each case in its own group. The two eight-row totals are 510 and 485. Net is −25 and grouped gross is 385. Removing the surplus alone gives −150. After the source also restores E02 and aligns the calendar, +5 remains unresolved.

## After the challenge

A separate TradePulse project could run a pinned GapTrace CLI on synthetic batch exports, then test regional approval and retries against a mock ERP. Inventory transfers and a read-only investigation assistant would need their own evaluations. These ideas have no release commitment here. Keep the competition build local and deterministic, with no ERP access, writes, accounts, AI service or industry-specific engine rules.
