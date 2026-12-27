# When two reports agree and both checks miss the error

**Stage 1 · Understand · 27 December 2026 · Awaiting owner review**

Two reports have three rows each and both total 230. One repeats a payment and omits another. A check on totals and row counts would let them through. Can a reviewer show exactly which rows offset each other, predict what a single correction will do, and tell when the files cannot establish the cause?

This is the proposed problem for GapTrace. The owner works in data analysis and has a QA background. The owner requested research in place of personal anecdotes. The public reports below describe real failure modes. All event IDs, timestamps, amounts, combinations of errors and expected answers here are synthetic. We have no personal incident timings, measured savings or interview findings.

## Who needs an answer?

An analyst comparing a transaction export with a reporting extract needs the rows behind a difference. A QA reviewer deciding whether to release a change needs to see hidden offsets and unresolved matches. A second reviewer needs enough information to redo the arithmetic from the original files.

A manual workflow to test with the owner is to save both exports, record filters and time zones, import identifiers as text, check totals and counts, count rows by key before joining, investigate missing and repeated keys, then repeat the analysis after changing one assumption. This is a proposed baseline for the timed trial. Actual practice and duration are unknown.

## Research plan

Select cases where a reasonable shortcut gives a misleading answer. Rank by the risk of a false all-clear, whether a reviewer can reproduce the failure, and what extra evidence would resolve it. This is a design judgement about three cases, with no prevalence estimate.

| Priority | Misleading shortcut | What would disprove the proposed explanation? |
|---|---|---|
| 1. Offset | Same total and row count means the files agree | Separate line IDs would make two similar payments legitimate. |
| 2. Cutoff | A missing row near midnight proves a time-zone bug | Identical export windows with different arrival times can also produce edge rows. |
| 3. Key collision | Removing zeros makes the IDs comparable | Two valid original IDs collapse to the same value. Pairing by amount can conceal the loss. |

For each case, inspect A and B first. Write a row ledger by hand, test an alternative story, then consult the control information. The [ten CSV files](../fixtures/understand/) include three hand-written answer keys. The [arithmetic check](evidence/CASE_CHECKS.md) can be repeated before any engine exists. These are public development examples. Reserve new, previously unseen cases for measurement.

**Reading the tables.** Row 1 is the first data record after the header. The pipe in an answer key lists multiple records in a group. Read identifiers as text. All amounts use the same fictional unit. A ledger entry contributes its B total minus its A total. The net gap sums the entries. Gross difference sums their absolute values **at the stated grouping**. Unresolved groups can hide additional offsets.

## 1. A duplicate and an omission cancel

[Stripe describes repeated deliveries and event IDs](https://docs.stripe.com/webhooks#handle-duplicate-events). [WooCommerce Stripe issue 3326](https://github.com/woocommerce/woocommerce-gateway-stripe/issues/3326) reports processing an event twice with two endpoints. The equal-sized omission below is an additional planted error. The issue does not establish that anyone was charged twice.

Compare a payment register [A](../fixtures/understand/offset/a.csv) with a reporting extract [B](../fixtures/understand/offset/b.csv). For this exercise one event ID represents one posting. Refunds are negative in both files.

| A row · ID · amount | B row · ID · amount | Contribution | [Expected entry](../fixtures/understand/offset/expected.csv) |
|---|---|---:|---|
| 1 · E01 · 125 | 1 · E01 · 125 | 0 | Matched |
| — | 2 · E01 · 125 | +125 | Duplicate rows |
| 2 · E02 · 125 | — | −125 | Only in A |
| 3 · R03 · −20 | 3 · R03 · −20 | 0 | Matched |

**A = 230, B = 230, net = 0, gross = 250.** The second copy of E01 is consistent with duplicate ingestion. The missing E02 is located. Its cause remains unknown. The two E01 copies are interchangeable. Their order cannot reveal which delivery came first.

**What a repair would do.** Removing just the extra copy from a simulated B yields 105 and a gap of −125. Restoring only E02 yields 355 and a gap of +125. Both changes together yield 230 with zero gross difference. Reconstructing E02 requires source confirmation. A safe tool must show that the first correction makes the net gap look worse.

**Control.** Give the two postings distinct line IDs under one order. At line level the second item can be legitimate. Equal amounts alone never justify deletion.

## 2. Two correct November reports cover different hours

[Stripe reporting options](https://docs.stripe.com/reports/options) describe how the selected time zone changes the rows included in a report. [WooCommerce issue 44340](https://github.com/woocommerce/woocommerce/issues/44340) reports a local December sale appearing in January. The exercise uses a different calendar and a fixed UTC+07:00 offset.

Compare November 2026 in [A](../fixtures/understand/cutoff/a.csv) and [B](../fixtures/understand/cutoff/b.csv). Both export timestamps in UTC. The files alone give the following [ledger](../fixtures/understand/cutoff/expected.csv).

| ID | UTC timestamp | A row · amount | B row · amount | Contribution | Primary with only A and B |
|---|---|---|---|---:|---|
| C01 | Oct 31 17:00:00 | 1 · 80 | — | −80 | Only in A |
| C02 | Nov 15 05:00:00 | 2 · 120 | 1 · 120 | 0 | Matched |
| C03 | Nov 30 16:59:59 | 3 · −20 | 2 · −20 | 0 | Matched |
| C04 | Nov 30 17:00:00 | — | 3 · 50 | +50 | Only in B |

**A = 180, B = 150, net = −30, gross = 130.** The two unmatched rows are consistent with a calendar boundary. Keep that as a hypothesis until the reporting windows are known.

**Control information.** Re-extract the [six source events](../fixtures/understand/cutoff/source.csv) for November using a start-inclusive, end-exclusive window. A uses UTC+07:00, from Oct 31 17:00Z to Nov 30 17:00Z. B uses UTC, from Nov 1 00:00Z to Dec 1 00:00Z. C00 and C05 are outside both. These rules reproduce both exports exactly. With this additional evidence, the two edge entries can share a cutoff explanation without counting them twice.

**What a repair would do.** Re-exporting B from the source on A's calendar adds 80 and removes 50, leaving a gap of 0. Filtering B alone can only remove 50, leaving −80. Changing how timestamps are displayed cannot recover C01.

**Control.** Consider a late event in an otherwise identical window. [Google Analytics documents delayed updates](https://support.google.com/analytics/answer/7029846?hl=en). Compare extraction times before assigning a time-zone cause.

## 3. Two identities collapse into one

[Microsoft documents the loss of leading zeros](https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers). [Supabase issue 12666](https://github.com/supabase/supabase/issues/12666) reports a similar symptom during spreadsheet import. These sources show why the symptom alone cannot identify the responsible system.

Compare the original [item export A](../fixtures/understand/collision/a.csv) with [spreadsheet export B](../fixtures/understand/collision/b.csv). Both original codes are valid. There is no second identifier.

| Row | A item ID | A amount | B item ID | B amount |
|---:|---|---:|---|---:|
| 1 | `0017` | 60 | `17` | 70 |
| 2 | `017` | 40 | `17` | 35 |

| A rows | B rows | [Expected entry](../fixtures/understand/collision/expected.csv) | Contribution |
|---|---|---|---:|
| 1, 2 | 1, 2 | Unexplained · ambiguous identifiers | +5 |

**A = 100, B = 105, net = +5.** Gross at the unresolved group level is 5. Item-level gross is unknown. Under a one-to-one assumption the two possible pairings give either +10 and −5 (gross 15), or −25 and +30 (gross 55). A join using the shortened ID produces four pairs and counts the money twice. Picking the smaller difference assumes the answer.

**Safe response.** Show the collision and retain all four row references in one unresolved group. Do not infer an identity or recommend an automatic correction. Ask for an untouched text export or a stable secondary key. A formatting change alone cannot explain the extra 5. Without permission to use a normalization rule, keep raw IDs distinct and flag the possible collision for review. Grouping here is a review aid, never an assertion of equivalence.

## The combined challenge to try next

Combine the three pairs in separate source categories so their keys cannot cross-match. The eight records on each side would total 510 and 485. The net would be −25. The displayed gross at the group level would be 385, with the item ambiguity still open. Deduplication alone would move the net to −150. Restoring E02 and aligning the reporting window after that would leave **+5 unresolved**. A result that silently forces zero would fail this exercise.

This is a proposal for a later mixed test. Preserve the three individual cases for diagnosis. During testing, vary row order, reverse the sides, and add legitimate repeated lines and late events. Score false explanations as well as correct detections. Use separate unseen cases for the timed trial and accuracy report.

## What would make this worth building?

The [comparison of existing tools](research/alternatives.md) found substantial overlap. The proposed contribution is a reproducible way to challenge a reconciliation. Independently recount every row and the signed amounts from the originals, measure cause attribution against labeled cases including ambiguous ones, then compare a predicted remaining gap with an actual rerun on a copy. A verified sum can coexist with an incorrect business explanation. All three capabilities remain unbuilt.

**Review before planning.** Does the reviewer want the zero-gap alert in case 1, a tentative cutoff in case 2, and an unresolved group in case 3? Confirm or amend those outcomes. The project name also needs a decision before publication.
