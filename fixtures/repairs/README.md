# B16 · Offsetting posting differences

Synthetic development example, hand-written with no random choices or seed.
Use raw `id` keys, individual postings, `amount` in whole units and zero tolerance.
Data rows start at 1 after the header.

To make B from A, multiply the first three amounts by 3/2, reverse the sign
of S, copy D once and omit M. Both totals are 114. The construction gives
the following ledger.

| ID | A row | B row | Primary | B − A |
|---|---:|---:|---|---:|
| F1 | 1 | 1 | Factor | +5 |
| F2 | 2 | 2 | Factor | +10 |
| F3 | 3 | 3 | Factor | +20 |
| S | 4 | 4 | Sign | −30 |
| D | 5 | 5 | Matched | 0 |
| M | 6 | — | Only in A | −17 |
| D | — | 6 | Duplicate of B row 5 | +12 |

The matched D supports the surplus claim and contributes once. The absolute
deltas sum to 94, of which 77 has pattern evidence. The remaining 17 is
located only. Equal totals hide six nonzero deltas.

## Independent previews on copies of B

Each row starts from the original inputs. A stays at 114. Subtract the
absolute deltas of the corrected entries from gross because each becomes
a match or disappears and the other amounts stay fixed.

| B edits | B total | Net | Gross |
|---|---:|---:|---:|
| None | 114 | 0 | 94 |
| F1, F2, F3 × 2/3 | 79 | −35 | 59 |
| S from −15 to 15 | 144 | +30 | 64 |
| Remove only D on row 6 | 102 | −12 | 82 |
| All three edits | 97 | −17 | 17 |

The residual is M alone. Its absence does not justify inserting a row.
The previews assume A for comparison. The observed patterns cannot tell
which side is correct or whether the second D was intentional.

## Negative controls

Apply each change independently to a fresh copy of B.

- Change F3 to 61. The conflicting ratio vetoes the factor for all three keys.
- Change S to −14. The magnitudes differ, so the −29 delta is a value change.
- Change row 6 to `D,13`. The pair on row 5 remains matched. Row 6 is only in B.
- Append `N,17`. M and N stay one-sided despite equal amounts. Their net is zero and their gross is 34.
- Select the same D removal twice. Reject the overlapping targets before applying any edit.
