# GapBench synthetic source rows

Call `scenarios(seed)` with a recorded unsigned 32-bit seed. Each call generates the same
33 templates in the order below. A local 32-bit linear congruential generator starts
at the seed and takes each successive state modulo 2³² after multiplying by 1664525
and adding 1013904223. A draw for a range of size n takes the floor of state × n / 2³².
Draws control key fragments, amounts, signs, timestamps, support, background rows
and independent Fisher–Yates permutations of the two files. The serial suffix keeps
ordinary posting IDs unique. None of the IDs encode labels.

Each template includes one to five unchanged `counter` postings on both sides.
The tables describe all additional rows. Amounts are signed integer cents. Each
pair carries the indicated truth on **both** source rows. For a single posting,
only the side containing it receives a label. Repeated identical extras follow
the original in a shuffled block. This fixes a representative for scoring without
claiming to recover arrival order. The `truth` field is for scoring only.

The target is the planted operation. The generator knows things the exported
columns cannot establish. A correct observation about the data may therefore
score poorly against its underlying cause. Where the generator deliberately
withholds identity, the target is abstention. In particular, exact agreement
of some values cannot resolve an ambiguous group.

## Clean and single-cause ledgers

| Template | Planted ledger |
| --- | --- |
| shuffled-balances | Three matched pairs with opposite amounts and a zero. |
| recurring-lines | Two identical recurring pairs and a credit under the same ID, all matched. |
| similar-identifiers | Two matched zero pairs. A zero following a letter distinguishes the IDs. |
| replayed-postings | A zero on A and a nonzero on B are each replayed once. Only each surplus is duplicate. Both original pairs stay matched. |
| spelling | Three key_format pairs from space and case changes, numeric padding on zero money, and canonical accent spelling. |
| channel-excluded | B excludes the entire mail channel. All three to seven A postings are category_filter. |
| period-edges | A includes April 5 and B includes April 18, each at midnight UTC. Both singles are date_cutoff. |
| clock-offset | B advances three to seven timestamps by the same one to five hours. Each pair is date_cutoff with zero delta, using the shared time-shift label. |
| unit-conversion | B reports three to seven postings in hundredths of A's unit. Each pair is factor, with varied magnitudes. |
| reversed-credits | B reverses two opposite amounts. Both pairs are sign. Their deltas cancel. |
| half-cent-ties | A truncates half-cent ties toward zero and B rounds away from zero. Both pairs are rounding, including a zero in A. |
| rate-revision | A rate edit adds two to 81 cents on B. The pair is changed. |
| withdrawn | One withdrawn posting is only_a. |
| arrivals | A new charge or credit and a zero posting are only_b. |
| spelling-collision | Two spellings on A collapse to one ID. All three rows are unexplained, including the apparent exact pair. |
| missing-line-identities | Each side has offsetting postings under one ID. Magnitudes differ across files and no line key exists. All four rows are unexplained. |

All declared periods use April 2031 UTC. A covers [5, 18) and B covers [8, 21)
in days of the month. Ordinary postings fall in their intersection.

## Mixed ledgers

| Template | Planted ledger |
| --- | --- |
| conversion-and-repricing | The converted pairs remain factor. A separate 21-cent increase is changed even if it obscures the global ratio. |
| credit-and-replay | One sign pair, one matched pair with a duplicate on B, and an unrelated only_a posting. |
| filter-and-arrival | Mail exclusions remain category_filter. One new counter posting is only_b. |
| periods-and-dropout | Both edge events remain date_cutoff. A dropped event inside the overlap is only_a. Its presence can defeat a global cutoff rule. |
| rekeyed-edits | A 32-cent reduction is changed despite recasing. A separate spacing edit is key_format. A half-cent tie from zero is rounding. |

## Hard negatives and limits of the labels

These templates challenge both over-attribution and abstention on weak evidence.
Some contain a genuine operation with sparse or conflicting evidence. Their
family describes the challenge, not a requirement that all rows lack a cause.

| Template | Planted ledger and ambiguity |
| --- | --- |
| second-sale | A second valid sale has identical exported fields. The first pair is matched and the extra sale is only_b. A replay would look identical. |
| reused-code | Case distinguishes two products whose postings happen to agree. One is only_a and one only_b. A case correction would look identical. |
| lost-batch | A failed batch removes all locker orders from B. Each is only_a. A category filter produces the same absence pattern. |
| small-filter | B genuinely excludes mail. The one or two omitted postings are category_filter despite sparse evidence. |
| late-files | One old and one recent independent omission are only_a and only_b respectively. Event extrema supply no declared windows. |
| sparse-period | All kiosk events occur on April 19. Each is date_cutoff on B. The channel disappears on A solely due to the period, so the simultaneous category signal is misleading. |
| coincidental-ratio | Buyers independently add a second item of the same price. Every order is changed. The totals mimic a common conversion. |
| small-conversion | Two genuine factor pairs supply limited evidence. |
| replacement-refund | A sale is replaced by a full refund. The pair is changed. A sign recording error would produce the same numbers. |
| penny-fee | An intentional one-cent addition is changed even though it lies inside tolerance. |
| balanced-adjustments | Two replacements cross zero with a five-cent magnitude change each. Both are changed. Their deltas cancel without exact sign reversals. |
| different-codes | Two independent postings of equal amount are only_a and only_b. Equal totals supply no link. |
