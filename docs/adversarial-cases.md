# Adversarial inputs for the first failing tests

**Stage 2 design review.** These are expected outcomes for Build. No engine has run. Amounts are in display units unless stated otherwise. Default grain is one posting per key. The [rule decision](adr/001-assignment.md) defines precedence.

| ID | Minimal input or operation | Required outcome |
|---|---|---|
| A01 | A has E1 125, E2 125, R −20. B has E1 125 twice and R −20. | Net 0, gross 250, one duplicate and one missing event. Strict policy fails. Removing only the extra B copy gives −125. |
| A02 | A x has 1,1. B x has 1,2. | Common pair 0, A duplicate −1, B residual +2. Gross 3, net +1. Warn about repeated x. A greedy residual match would hide 2 of gross. |
| A03 | A codes 01 and 1 each have 1. B code 1 has 2. Enable zero stripping. | One unresolved collision before raw pairing. Grouped net and gross 0. Keep a warning and a failing gate. With raw keys the gross is 2. |
| A04 | A codes 0017,017 have 60,40. B codes 17,17 have 70,35. Enable zero stripping. | Preserve all four references in one unresolved group. Net +5. Item gross could be 15 or 55. No automatic match. |
| A05 | Composite keys (`a|b`,`c`) and (`a`,`b|c`) on opposite sides, both 8. | Two one-sided entries, net 0, gross 16. Delimiter concatenation would produce a false match. |
| A06 | A keys are composed and decomposed forms of `é`. B contains one composed key. | With NFC enabled, quarantine both A variants. With NFC off, preserve distinct strings and surface a diagnostic. |
| A07 | A x has 2,5. B x has 1,6. | Unresolved posting group, no invented pairs. Aggregation shows equal totals with an offset warning. Item gross unknown. |
| A08 | A 0.10 and 0.20, B 0.30 for one group. Separately change 9007199254740992.01 to 9007199254740992.02. | Exact aggregate gap 0 for the first case. Exact +0.01 for the second. No floating-point conversion. |
| A09 | The only amount is `1,234` in a TSV. Another column mixes `1,234.56` and `1.234,56`. | Ask whether 1.234 or 1234 was intended in the first case. Reject a mixed-format column. Block policy and certificate until resolved. |
| A10 | Blank measure, `NaN`, `1e4`, `+2`, over-precision, missing key or header-only source. | INCONCLUSIVE, no silent zero and no complete result. Preserve the row location where possible. |
| A11 | One BOM, CRLF and a quoted LF inside a name, then a second record. Try an unterminated quote, repeated header and ragged row separately. | Two logical rows in the valid case. Reject each malformed version. The byte hash includes the BOM and original endings. |
| A12 | A x −40, y 0. B x 40, y 0. | x is sign +80. Zero pair is matched. Swap sides to get −80, same gross. |
| A13 | A 1,2,4 and B 3,6,12 on different keys. Reverse A and B. | Factor 3 forward, 1/3 in reverse. Exact net +14 then −14. Two supporting keys alone give a note only. |
| A14 | Replace every B value in A13 with zero. Also try three copies of one key. | Exclude all zero ratios and repeated-key support. No factor rule in either direction. |
| A15 | A 10.00, B 10.01, tolerance 0.01. Repeat at 10.02. | Inclusive boundary gives rounding +0.01. Second is value changed +0.02. Both contribute to gross. |
| A16 | A ` k` 10, B `k` −10 with trim enabled. Repeat with B 10. | First is sign −20 with formatting as a note. Second is formatting with delta 0. No double count. |
| A17 | November [cutoff source](../fixtures/understand/cutoff/source.csv) in UTC+07 and UTC. Remove the declared windows. | With confirmed windows the two edge deltas are −80 and +50. Without them they remain located only. Filtering B gives −80. Re-extraction on A's window yields 0. |
| A18 | Three paired timestamps differ by +7 hours and amounts agree. Change one offset to +6. | Supported zero-delta time shift for the first set. No universal shift for the second. Display unresolved metadata. |
| A19 | A-only category C has three distinct keys and another category matches on both sides. Remove two keys, then vary the reporting windows. | Eligible absence signal only with adequate independent support and comparable periods. Sparse or confounded evidence stays one-sided. |
| A20 | Permute records, then swap the files, mappings and windows. | Semantic ledger multiset survives permutation. Side swap negates deltas, mirrors labels and preserves gross. Raw hashes and numbered positions can change. |
| A21 | B-only row worth 1 selected for deletion by two repairs. | Reject overlapping operations. Deleting it once gives 0 from +1. A naive sum of predictions would give −1. |
| A22 | Both sides contain x 1, y 1. Swap B row references and update both reverse assignments. | Sums and coverage survive. [Reassigned specimen](../fixtures/certificate/v1/equal/reassigned.json) fails the original trusted digest. Without it only internal consistency can be established. |
| A23 | Reuse or drop a zero-valued row, change a delta string, add an owner field, edit an input byte or append a space to a contract. | Reject each mutation independently, even with no external anchor. Verify coverage before using totals as evidence. |
| A24 | One exception capped at 5, expires 2027-01-15. Use 5 on Jan 15, 5.01, Jan 16, another source digest and no explicit as-of in separate runs. | Valid exact-boundary case exits 2. Over-cap, expired and stale cases exit 1. Missing required date exits 3. No exception clears an unrelated failure. |
| A25 | Notes contain a tab, spaces then `=1+1`, and HTML-like text. Mask the column and export. | No formula or active markup. Masked canary appears nowhere in any permitted output. No network traffic while processing. |
| A26 | The eight-record combined case from Understand. | A 510, B 485, net −25, grouped gross 385. Deduplicating alone gives −150. After both source-confirmed changes the residual +5 is unresolved. |

## Independent planning challenge

The scoped auditor reproduced several counterexamples against the initial design. The lead retained these small checks so the arithmetic can be challenged without an implementation.

```sh
python3 - <<'PY'
from fractions import Fraction
from itertools import permutations
a = b = [1, 1]
assert [[b[j]-a[i] for i,j in enumerate(order)] for order in permutations(range(2))] == [[0,0],[0,0]]
assert abs(2-1-1) == 0 and abs(2-1)+abs(-1) == 2
assert sum([0,-1,2]) == 1 and sum(map(abs,[0,-1,2])) == 3
assert -30-50 == -80 and -30-50+80 == 0
assert 1-1-1 == -1 and 1-1 == 0
assert {Fraction(x,3*x) for x in (1,2,4)} == {Fraction(1,3)}
assert {abs(60-x)+abs(40-y) for x,y in permutations([70,35])} == {15,55}
print("Seven planning checks passed")
PY
```

The checks illustrate arithmetic and the limits of the proposed claims. Implement property tests and negative controls during Build. Label all development cases separately from the unseen benchmark.
