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

**B16 implementation.** The [repair plan](../../packages/engine/src/repairs.ts) snapshots confirmed mappings, formats, rows and matching options. A plan is specific to one side. Changing direction creates a new plan and drops the existing selection. Select only immutable proposals issued by that plan. Omit an identified surplus, negate a confirmed opposite or convert using the supported ratio in the direction of the other file. Division must be exact at the confirmed scale. A hint, cutoff or absent category supplies no editable target. See the [repair guide](../repairs.md) for examples.

Capture the prediction before applying edits. Build the temporary rows in logical order with fresh row numbers. Reparse their amounts and rerun assignment with the same scale and settings. Refuse to confirm if either sum or the gap differs. Report gross from that fresh grouping. Preserve original run state for all exports. A rerun uses the same engine and provides no independent assurance about business intent.

Assert conservation, coverage, mirror symmetry, permutation invariance, explicit rejection and exact repair prediction. The mirror test also swaps maps and windows, exchanges only-in labels, inverts ratios and reverses offsets. Compare multisets of semantic entries after a shuffle. Row numbers and file hashes necessarily follow the current bytes. Byte equality is required only for identical files, version and settings.

**Consequence.** Conservative rules will leave more entries unexplained. Publish abstention and false explanations. Review thresholds on development seeds only.

## B04 · Exact raw keys

The [first ledger](../../packages/engine/src/ledger.ts) implements a conservative subset of the v1 rules above. It uses prepared rows and the confirmed maps from B03. Recheck both maps, logical record numbers, raw key cells, each amount under its resolved format and scale, the two sums and the net. This extra pass catches stale selections even when both column totals agree. These checks assume a B03 result in memory. They cannot authenticate source bytes or establish that a user chose comparable measures.

- Restore ascending logical record order without mutating the sources. Index the ordered string components as a JSON array in a Map. Quotes, pipes, spaces, leading zeros and Unicode sequences stay distinct. The index is transient. The output retains row references and no key text.
- Visit A first, then B. Each row adds one signed contribution, one membership and one reverse entry number. The first visit creates the group. This gives first-A order followed by B-only groups in first-B order, independent of the runtime locale. Expected work is linear in the row count and total input size with ordinary Map access. No Cartesian join is materialized.
- With exactly one row on each side, compare amounts and the mapped date and category text. A differing amount is changed. A metadata mismatch, including a field mapped on just one side, adds a warning. With equal amounts that mismatch remains unexplained. Unmapped notes do not affect pairing. A single row on only one side stays one-sided, including a zero.
- Any key repeated on either side keeps all members together in one unexplained group with a warning. This deliberately defers common-copy matching, surplus classification, normalization and aggregation to [B06](https://github.com/NhatThai2109/gaptrace/issues/8). The grouping can conceal within-key offsets.
- Gross sums absolute entry deltas. Warn about offsetting entries if gross exceeds the absolute net. When gross is zero, any non-matched entry still produces a warning. Located amount includes changed and one-sided entries. Explained amount stays zero until evidence rules are implemented.

See the [B04 checks](../evidence/B04.md) for the current raw-ID and claim outcomes.

## B06 · Posting and aggregate assignment

The [B06 ledger](../../packages/engine/src/ledger.ts) supersedes the B04 rule that held every repeated key together. The default is individual postings with raw keys. [Key grouping](../../packages/engine/src/identity.ts) operates on each tuple component. Only a collapse of different raw tuples **within** a source is a collision. If the two sources each supply a single distinct spelling, an explicitly enabled rule may align them. Compare one posting on each side in that case. A monetary change still has priority over a formatting note.

[Posting assignment](../../packages/engine/src/postings.ts) consumes equal raw signatures by multiplicity. Sort each side by the full tuple of parsed source cells in Unicode scalar order, then by logical row. The earliest reference among identical records is a reproducible representative. It cannot identify arrival order. When a surplus shares multiple possible full tuples on its side, retain it as unresolved even if one possible tuple repeats. For an unambiguous extra copy, `copyOf` names a same-side paired row. The reference contributes neither membership nor a second amount. The comparison relies on B03 tables in memory. It cannot authenticate origin, distinguish equally valid repeated postings or justify deletion.

In totals mode each effective key contributes one entry. An equal sum with different signed amount multisets stays unresolved. This includes a cancelling set of credits and postings opposite an absent key. The item-level gross is unavailable for totals mode and when unresolved postings remain. All modes preserve the original strings, ascending references and canonical first-A then B-only entry order. This differs from the narrative ordering of the [sample rows](../../fixtures/understand/offset/expected.csv). Rebuild reverse assignments after ordering and reject missing or repeated references.

Indexing and evidence storage scale with the rows and input text. Sorting records within signatures and sorting the final entries take at most O(n log n) comparisons, with string comparison cost dependent on shared prefixes. The single-column worksheet preview returns counts and up to six examples. The full group stays available through the evidence pages. See the [checks and limits](../evidence/B06.md).

## B07 · Opposite signs

In posting mode apply the [sign rule](../../packages/engine/src/sign.ts) after confirming a single unambiguous row on each side. Compare shared-scale units. Both amounts must be nonzero and sum to zero. Preserve the original B minus A calculation, which here equals twice B. Count its magnitude once in gross, located and explained. Keep any key-format or mapped metadata differences as notes. Two opposite deltas can cancel in net and still require review.

A collision, a repeated group, an absent side or an opted-in aggregate cannot earn this posting-level label. This remains true when a group has just one residual on each side or a totals comparison happens to have singleton groups. Unequal magnitudes remain changed. Signed zero follows the ordinary equality rules. The [worked example](../evidence/B07.md) illustrates the distinction. A sign pattern cannot establish which source is correct or justify reversing a posting.

## B08 · Factor support and rounding tolerance

Only unambiguous individual postings receive these two labels. Compare the single signed delta already assigned to each entry. Membership, net, grouped gross and located amount are independent of the tolerance. In totals mode the posting detectors stay off, even for keys with just one row per side.

1. **Sign** takes priority on exact nonzero opposites. Existing key and metadata notes survive.
2. **Constant factor** requires the same positive B/A ratio across *all* changed posting pairs where both amounts are nonzero and have the same sign. Include small changes even if they fit the tolerance. Omit equal pairs, one-sided entries, zero amounts, opposite signs and repeated or quarantined keys. Each remaining pair represents one distinct effective key.
3. **Possible rounding** requires an explicit positive tolerance and an absolute difference greater than zero and at most that tolerance. A posting can round to zero. A stronger sign or factor observation keeps its label and gets a `within_tolerance` note. Neither the note nor a key spelling change contributes a second amount.
4. **Value changed** locates the remaining changes. It contributes zero to explained gross. A ratio hint can accompany this finding or possible rounding.

The [factor detector](../../packages/engine/src/factor.ts) compares exact integer cross products to the first eligible pair before changing any entry. A conflict vetoes the whole factor, including any subset sharing a popular ratio. On agreement reduce the positive magnitudes by their greatest common divisor. Reversal exchanges numerator and denominator. With at least three keys and at least two distinct magnitudes on both sides, assign `factor`. With at least two keys but insufficient support or variation, retain the evidence only as `factor_hint`. One pair alone earns no hint. The pass stores at most one candidate reference per eligible key. It adds linear work plus one fraction reduction.

The [tolerance reader](../../packages/engine/src/rounding.ts) accepts an optional ungrouped decimal string in display units, using the [contract money grammar](../../schemas/contract-v1.schema.json). A missing option or zero disables the rule. Use a decimal point independent of source locale. Reject noncanonical values or precision beyond the shared scale, including extra trailing zeros. Never round the threshold to fit. Invalid options are inconclusive. A valid threshold has an effective value of zero for totals. The worksheet keeps an inactive draft separate from the submitted setting.

**False positives and missed patterns.** A shared ratio can reflect coordinated edits or coincidence. It cannot identify tax, currency or intent. One genuine exception can suppress a real factor elsewhere. A generous tolerance can label an actual error as possible rounding, including an amount crossing zero. It never authorizes a correction or forgives the difference. Inspect source rows and verify the unit, scale and business rule. See the [six-row example](../evidence/B08.md).

## B09 · Event time and absent categories

Apply [context rules](../../packages/engine/src/context.ts) to individual postings after monetary rules. Neither additional pass changes membership, amounts, duplicate references or the chosen grain. Mapping an extra field can change identity because common copies must agree on every mapped field. The worksheet starts both optional fields off. It requires a distinct position for each active field and a mapping on both sides. In totals mode mapped metadata still participates in equality. Posting explanations stay off.

### Reporting periods

Passing `windows: { a: { start, end }, b: { start, end } }` to the ledger declares that both mapped timestamps refer to the same event and that the boundaries describe the two exports. The worksheet asks the reviewer to confirm this and clears the declaration on an event column change. This is an assertion by the reviewer. Neither matching headers nor file extrema establish it.

The [timestamp parser](../../packages/engine/src/instant.ts) accepts Gregorian years 0001–9999 and full dates with uppercase T, hours, minutes, seconds, optional 1–9 fractional digits and Z or an explicit ±HH:MM up to 14:00. It excludes leap seconds and unknown offset −00:00. It computes an integer day and exact nanoseconds, independently of the host timezone. No DST or location is inferred. Require a strictly increasing interval for each file. Missing mappings, partial windows or invalid boundaries return `invalid_windows`. Invalid optional event cells leave amounts in the ledger and block a cutoff.

- Compare instants in [start, end). Every event must be valid and within its own window. Every one-sided posting must have a unique key and fall outside the opposite window. One such posting inside both periods vetoes the cutoff for **all** edges. This also rules out a global cutoff when a one-sided remainder is grouped or classified as a surplus copy. An otherwise matched entry with a missing, invalid or out-of-period timestamp under declared windows retains its match with a review warning. A late arrival could look exactly like a boundary difference.
- Without declarations, only a time earlier or later than the opposite file’s observed range earns a cutoff hint. This observation alone has no monetary effect.
- The [paired rule](../../packages/engine/src/dates.ts) compares nonzero signed B minus A time changes on unique keys. All comparable changes must agree exactly across at least three keys. Dates with different text but the same instant supply no shift. Inconsistent or sparse changes remain notes. A supported shift can label equal amounts with matching categories. Key formatting takes precedence, and category disagreement stays unresolved. Preserve monetary causes on changed amounts. A shift can never explain their delta.
- Both signals use the existing `date_cutoff` schema label. A paired entry includes `shift.offsetNs` and the count of comparable changes. The worksheet distinguishes **Time shift** from **Reporting cutoff**. Zero-gross changes remain visible.

### Category support and conflicts

Count literal category values across every record, including copies, ambiguous groups and collisions. Empty or whitespace-only cells anywhere disable attribution. For a category absent on the other side, count only unique one-sided keys as support. Require at least three, require them to cover every occurrence and require a unique matched key in another category. In the absence of declared periods, this describes a dataset pattern only. Declared periods must cover the data and agree by instant for a category explanation.

Freeze the support counts before applying labels. A fully supported exclusive edge that also has the complete structural absence pattern gets **neither** attribution. Keep the one-sided primary and both hints with `context_conflict`. A sparse category hint can accompany a supported cutoff. Other categories remain independently eligible. This resolves the overlap even though unequal periods alone prevent promotion to `category_filter`. Mapping only one signal can conceal the competing interpretation, as the [claim example](../evidence/B09.md#two-plausible-explanations) shows.

Date and category work adds linear scans and storage proportional to rows and distinct values, with ordinary Map access. A uniform shift could reflect a business delay. A missing category could reflect selection bias. These observations cannot prove a timezone conversion, establish a filter setting or authorize a repair.
