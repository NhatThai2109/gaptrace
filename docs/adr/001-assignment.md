# ADR 001 · Decide identity before attributing money

**Proposed for v1.** Review with the [three examples](../01-understand.md) and [adversarial inputs](../adversarial-cases.md).

## Problem

A greedy join can pair two distinct customers, multiply rows or let a formatting observation hide an amount change. Even perfectly conserved totals can be misleading.

## Decision

Freeze each run's column maps, key transformations, grain, tolerance and time windows. Use typed tuples of strings for keys, never a delimiter-joined string. Order by Unicode scalar value and exact integer values without a machine locale. Compare parsed amounts and all mapped fields for matching. A duplicate claim additionally requires the same complete source record as a paired same-side record, field by field, including unmapped columns.

1. **Check input.** Stop on malformed structure. Show rejected records separately for invalid amounts or missing required keys. No complete gap, policy success or certificate is available until all required records parse.
2. **Check identity before matching.** Raw keys are the default. Offer trim (outer ASCII spaces and tabs), NFC, ASCII case folding and leading-zero removal in that fixed order when enabled. Strip zeros only on entirely ASCII digit components, retaining one zero for an all-zero value. Display a preview and collisions. No implicit folding of other alphabets. If an enabled key transformation collapses distinct raw tuples on either side, reserve that entire normalized group as one `unexplained` entry, including any raw exact match in that group. Never use amounts to guess identity. With the option off a preview may warn but cannot change the raw ledger. The third approved fixture uses an explicit normalization preview with the option enabled for the grouped view.
3. **Choose grain.** In aggregate mode use one entry per unambiguous effective key with all its source references. If the signed multisets of measures differ despite equal sums, show an offset warning and unresolved group. Do not suggest deduplication or publish an item-level gross in aggregate mode. In posting mode warn on every repeated key and proceed below.
4. **Consume common copies.** Inside a group match equal mapped signatures as multisets. A signature includes the raw key, amount and any mapped category and timestamp. Sort by complete source tuple before using logical row number to break ties among byte-equivalent copies. Reserve these pairs first. Isolate a surplus as `duplicate` only if it copies a paired record on that side and the posting grain applies. In a group with several different full records for the same mapped signature, keep the ambiguous surplus unresolved. Multiple legitimate lines require a line key or an aggregate comparison.
5. **Handle remainders symmetrically.** With no prior pairs or duplicates in the group, exactly one on each side makes a pair. Exactly one remaining row on a single side becomes a one-sided entry. Multiple unresolved rows or a residual two-sided pairing in a previously consumed group stay together as `unexplained`. Never use row order to match different amounts. Aggregate mode uses the two group totals as one comparison, with no per-item claims.
6. **Apply the evidence rules below** to a frozen set of pairs and residuals. Each entry gets one primary label and any number of notes. Notes never contribute money. Render the same order and supporting row counts in the worksheet. Publish stable row references separately from the semantic grouping.

Each entry consumes at least one input row. Include matched rows and zero-value observations. Require a bijection between input row references and ledger memberships. For duplicates, a pair can support a note but its references remain solely in its original entry.

## Evidence rules and precedence

| Eligible entry | First applicable primary | Limits on the explanation |
|---|---|---|
| Quarantined or unresolved group | Unexplained | Warn even when the delta is zero. No inferred match. |
| Reserved surplus copy | Duplicate | Consistent with an extra posting. No automatic deletion. |
| Pair with differing amounts | Sign, then constant factor, then rounding, otherwise value changed | Preserve any date or key change as a note. A key mismatch cannot explain a monetary change. |
| Equal-amount pair | Key formatting, then supported time shift, otherwise matched if mapped evidence agrees | Unsupported metadata changes remain unresolved and visible. |
| One-sided residual | Confirmed reporting cutoff, then supported missing category, otherwise only in A or B | Tentative evidence remains a note. Conflicting supported signals force a located-only label with both notes. |

- A sign observation requires nonzero exact opposites. A factor requires a positive reduced ratio other than 1, identical across all comparable nonzero, same-sign changed posting pairs, at least three distinct keys and at least two distinct absolute values on each side. One pair per key. Compare integer cross products. Exclude zero denominators and numerators. Reversing the files inverts the ratio. Two matching ratios are a hint only. Do not infer tax, currency or business intent.
- Rounding needs a positive explicit tolerance and a nonzero absolute difference no greater than it. Zero tolerance disables the rule. Near-equality cannot erase the entry or authorize an exception.
- A reporting cutoff needs two declared windows on the same event-time field, comparable explicit UTC offsets, complete dates and every candidate in its own window and outside the other. Use inclusive start and exclusive end. A file's first and last timestamps alone are insufficient. A paired time shift needs at least three independent keys sharing the same nonzero signed offset across all changed comparable timestamps. Preserve zero-money shifts. No inferred daylight-saving rules.
- An absent-category signal requires the field on both sides, at least three distinct unmatched keys for that value, all occurrences on that side unmatched, none on the other side and at least one shared category with a matched key. Missing category values or unequal declared periods disable this inference. Even strong evidence is phrased as “consistent with”. Never delete a category on that basis.
- Render separate amounts for every primary. Define gross as the sum of absolute **entry** deltas. Located amount covers non-matched entries except unresolved ones. Explained amount is the subset with a supported pattern, excluding changed, only-in and unexplained. Divide both by gross. If gross is zero show “N/A” and counts, never 100%. Describe the denominator as grouped when applicable. Compare numerator and denominator exactly before formatting percentages.

## Repairs and invariants

A repair is a preview of edits to a copy. Each accepted operation supplies exact before and after amounts for distinct side-and-row targets. Predict the new net by adding each signed change once. Reject two operations on one target and request a fresh preview after any input change. A removed row contributes zero **after removal**. New rows require an authoritative replacement export. Filtering cannot restore an absent row. A transformation of keys alone leaves net unchanged. Rerun matching on the copy and require equality with the prediction before showing a successful simulation.

Assert conservation, coverage, mirror symmetry, permutation invariance, explicit rejection and exact repair prediction. The mirror test also swaps maps and windows, exchanges only-in labels, inverts ratios and reverses offsets. Compare multisets of semantic entries after a shuffle. Row numbers and file hashes necessarily follow the current bytes. Byte equality is required only for identical files, version and settings.

**Consequence.** Conservative rules will leave more entries unexplained. Publish abstention and false explanations. Review thresholds on development seeds only.
