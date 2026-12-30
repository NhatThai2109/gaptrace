# How GapTrace attributes a difference

Start with two questions. Which records contribute to the gap? What evidence supports a particular explanation? You can answer the first even when the second is open.

## Account for all six rows

The [TradePulse files](../fixtures/certificate/v1/offset/) contain a distributor submission A and a staging export B. Data rows start at 1 after each header. These are logical CSV records, so a quoted newline does not create another record. The [certificate](../fixtures/certificate/v1/offset/certificate.json) records the following partition in entry order.

| Entry | A rows | B rows | A amount | B amount | B minus A | Evidence |
|---|---|---|---:|---:|---:|---|
| 1 | A1 | B1 | 125 | 125 | 0 | Same E01 posting |
| 2 | A2 | — | 125 | — | −125 | E02 appears only in A |
| 3 | A3 | B3 | −20 | −20 | 0 | Same R03 credit |
| 4 | — | B2 | — | 125 | +125 | B2 repeats every cell of B1 |
| **Total** | **3** | **3** | **230** | **230** | **0** | **Gross 250** |

**Why B1 is safe to mention twice.** It belongs only to entry 1. Entry 4 cites it as supporting evidence and counts only B2. The reverse maps are A → `[1,2,3]` and B → `[1,4,3]`. Dropping a zero row or counting one twice could preserve every sum. Both would break this one-to-one assignment of records to memberships.

- **Net** sums the signed entry deltas. Each B amount appears once with its sign and each A amount once with the opposite sign. This proves the sum equals total B minus total A.
- **Grouped gross** sums the absolute entry deltas. It counts both 125 movements. It measures disagreement at the chosen grouping, with no estimate of financial loss.
- **Located** includes nonmatching entries with a definite location, excluding unresolved groups. Both movements qualify, so 250 of 250 is located.
- **Explained** requires a supported pattern. The surplus contributes 125 of 250. No row in B establishes why E02 disappeared. With zero gross both coverage percentages are N/A. Review counts and warnings even then.

## Decide identity before assigning a cause

1. **Confirm comparability.** Match units, reporting periods, measure and key meaning. Parse a whole column with one format. Align scales as [integer units](adr/002-exact-arithmetic.md). Missing required keys, invalid money and unresolved number formats block a complete result. Blank money never becomes zero.
2. **Inspect the key.** Raw text is the default. Enabled transformations run in order from trim to NFC, ASCII case folding and leading-zero removal. If distinct IDs on either side collapse to one key, reserve the entire group as unresolved. Check the preview or restore raw keys.
3. **Choose the grain.** In posting mode, pair common mapped records first. A surplus copy must equal a paired record on its own side across the full row, including unmapped fields. Keep ambiguous leftovers together. In totals-by-key mode, compare the group sums and flag hidden changes in the amount multiset. No individual removal follows from a group total.
4. **Weigh evidence once.** Pick one primary label per entry. Additional observations remain notes. Check the original rows, warnings and the [decision rules](adr/001-assignment.md) before interpreting a label.

| Eligible evidence | Decision order and limits |
|---|---|
| Different amounts on a pair | Test exact opposite signs, then a supported constant factor, then a difference within explicit tolerance. Otherwise report changed value. A factor needs at least three keys, variation in the magnitudes and agreement across comparable changes. |
| Same amount on a pair | Check key formatting and supported time shifts. An observed time shift needs at least three independent keys. Inspect metadata warnings even on matched rows. |
| One side only | Check declared reporting windows and evidence for an absent category. A single one-sided group that violates cutoff eligibility blocks a global cutoff. An absent category needs three independent keys and a shared comparison category. Competing strong signals leave the location visible with both hints. |
| Uncertain identity | Keep the group unresolved, including when its delta is zero. No guessed split contributes to explained coverage. |

## Two ways to make a wrong decision

**Trust the extra row too quickly.** In a [second sale](../bench/gapbench/README.md), two legitimate events have identical exported fields. A successful [simulation](repairs.md) proves the arithmetic of removing one. Require an independent posting ID before deciding which record, if any, should be removed upstream.

**Assume a grouped difference is the whole movement.** In [the collision case](../fixtures/understand/collision/), turning 0017 and 017 into 17 leaves 105 − 100 = 5. One pairing would move |70 − 60| + |35 − 40| = 15. Another would move |35 − 60| + |70 − 40| = 55. Neither pairing is established. Obtain a second identifier or change the approved grain.

[Run the walkthrough](../README.md#five-minute-judge-walkthrough) · [Review the regression](05-review.md#findings-and-outcomes) · [Read the test results](04-test.md)
