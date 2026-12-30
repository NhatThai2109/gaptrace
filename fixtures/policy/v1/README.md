# Policy v1 · Offsetting changes

Both CSVs are hand-written synthetic data. No random choices or seed are involved.
Each key appears once per side in the same order. All amounts are positive.
Neither changed pair has an integer factor, and tolerance is zero.

| Key | A | B | B − A | Expected ledger |
| --- | ---: | ---: | ---: | --- |
| A01 | 13.00 | 18.00 | +5.00 | Entry 1, `changed` |
| A02 | 29.00 | 24.00 | −5.00 | Entry 2, `changed` |
| A03 | 37.00 | 37.00 | 0.00 | Exact match, no charge against limits |

Both sides total 79.00. The two changes cancel to net 0.00 while their
absolute deltas sum to gross 10.00. The ledger locates both changes.
The data gives no business explanation for either change.

| Contract | UTC as-of | Expected outcome | Exit | Reason |
| --- | --- | --- | ---: | --- |
| `pass.yml` | Omitted | PASS | 0 | Two changes and 10.00 gross meet both limits exactly. |
| `fail.yml` | Omitted | FAIL | 1 | Gross exceeds 9.99 by 0.01 despite zero net. |
| `exception.yml` | 2027-01-15 | PASS_WITH_EXCEPTIONS | 2 | Entry 1 meets the 5.00 cap on the last valid day. Entry 2 uses the remaining allowance of one change and 5.00 gross. |
| `exception.yml` | 2027-01-16 | FAIL | 1 | The exception has expired. |
| `exception.yml` | Omitted | INCONCLUSIVE | 3 | An exception requires an explicit date. |

The exception applies only to policy limits. The ledger retains both changes,
net 0.00 and gross 10.00. Run `shasum -a 256 a.csv b.csv` here to check the
two digests in `exception.yml`. Each CSV uses LF and ends in a newline.
