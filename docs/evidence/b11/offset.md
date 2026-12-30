# GapTrace reconciliation

Net **0.00** · Grouped gross **250.00** · Unresolved groups **0**

Located 250.00 (100%) · Explained 125.00 (50%)

Item-level gross 250.00.

Engine 0.0.0 · Scale 2 · posting · raw keys · Tolerance 0.00

- A · 3 rows · total 230.00 · comma · key 1, amount 2 · decimal dot, grouping none
- B · 3 rows · total 230.00 · comma · key 1, amount 2 · decimal dot, grouping none

**Offsetting entries. Net alone hides differences.**

## Entries

Each reference starts at 1 after the header. Change is B minus A. Notes and supporting copies add no amount.

| Entry | A rows and keys | B rows and keys | Change | Finding and evidence |
|---:|---|---|---:|---|
| 1 | A1 `"E01"` | B1 `"E01"` | 0.00 | matched · notes · repeated_key |
| 2 | A2 `"E02"` | — | -125.00 | only_a · reason unknown |
| 3 | A3 `"R03"` | B3 `"R03"` | 0.00 | matched |
| 4 | — | B2 `"E01"` | 125.00 | duplicate · copy of B1 · notes · repeated_key |
