# Simulate a repair

Use the [local worksheet](../README.md#simulate-repairs) to ask what would happen if a specific posting changed. Treat **Prediction matched** as an arithmetic check. Only the source owner can confirm the posting rule, sign convention, unit or missing event. Policy decisions and certificate checks run separately.

## Choose a scenario

1. Compare the original exports as individual postings. Check key identity, sign conventions, reporting periods and units. Inspect a key to see its original evidence.
2. Select **Simulate repairs**. Pick the side to change. The other side stays fixed. B opens first. The scenario starts empty and covers the entire comparison, including entries outside an active filter.
3. Select rows individually or choose **Select all** across pages. A label such as B2 means the second logical B record after the header. Its ledger entry can have a different number. **Predicted** shows the chosen side's new total and the remaining B minus A gap.
4. Choose **Run on copy**. Check the **Rerun** column, including gross and any remaining differences. The review build separately counts matched entries that still have warnings, once per entry. A repaired sign can leave a period warning. Gross is measured after regrouping. Equal net totals can still hide differences. If the rerun fails, reopen the original comparison and review the selected inputs.
5. Deselect a row or clear the selection to discard its measured result. Switch sides, close the dialog or change the comparison to start a new plan. No edited file is saved. Export results and certificates always use the original data.

| Operation | Evidence required | Change on the chosen copy |
|---|---|---|
| Remove copy | An identical surplus posting with a retained, paired row in that same file. Compare every column. | Omit only the selected surplus record. Its original amount no longer contributes to that side. |
| Reverse sign | A unique nonzero pair with exactly opposite amounts. | Negate the selected amount. For example, −15 becomes 15. |
| Convert units | A supported positive B/A ratio across all eligible changes, with at least three distinct keys and two distinct magnitudes. | For B/A = 3/2, multiply B by 2/3 or A by 3/2. Reject any fractional minor unit. |

A pattern can have more than one business explanation. Work on one copy at a time so both sides of the same pair cannot be changed together. The [mixed example](../fixtures/repairs/README.md) has five B changes. Selecting all leaves B at 97 and A at 114. Choosing A instead gives four eligible edits, A at 119, B at 114, net −5 and gross 29. The surplus is on B.

## When to re-export

Only the original files can supply candidate rows. The simulator does not add a missing posting, delete a category, infer a timezone adjustment, resolve a collision or round away a difference. Hints, ambiguous copies and aggregate totals cannot authorize row edits. Review normalization and source precision in **Edit columns**.

In the [November example](../fixtures/understand/cutoff/), A's November starts at 17:00 UTC on October 31 and ends just before 17:00 UTC on November 30. B uses November in UTC. C01 is absent from B. Changing how its timestamps display cannot bring C01 back.

| Scenario | A | B | Net | Gross |
|---|---:|---:|---:|---:|
| Original windows | 180 | 150 | −30 | 130 |
| Filter existing B to the A window | 180 | 100 | −80 | 80 |
| Extract B again from [all source events](../fixtures/understand/cutoff/source.csv) on A's window | 180 | 180 | 0 | 0 |

The last two rows are [test controls](../tests/repairs.test.ts). The worksheet asks for a fresh export. Similarly, reintroduce E02 in the promotion example only after independent confirmation. Removing the E01 surplus cannot recover E02.

## Read the SQL examples

Expand **SQL templates** to inspect the [read-only projections](../packages/reports/src/repair-templates.ts) for the current side. They are illustrative queries. GapTrace never connects to a database or executes them.

Use a reviewed snapshot with unique, non-null `row_id` and exact, non-null `amount_units`. Map each reviewed target to a stable source ID and verify its original amount and evidence. Never identify a posting by a non-unique business key or by worksheet row number alone. Bind all parameters. Use a numeric type with sufficient range for every intermediate. For conversion, check that the positive reduced denominator divides the amount exactly before running the query.

```sql
-- Omit the single reviewed surplus ID and keep the original posting.
SELECT row_id, amount_units
FROM reviewed_rows
WHERE row_id <> :target_id
```

```sql
-- Reverse the sign on one confirmed posting.
SELECT row_id,
  CASE WHEN row_id = :target_id
    THEN -amount_units
    ELSE amount_units
  END AS amount_units
FROM reviewed_rows
```

```sql
-- Convert one reviewed value, dividing exactly before multiplication.
SELECT row_id,
  CASE WHEN row_id = :target_id
    THEN (amount_units / :denominator)
         * :numerator
    ELSE amount_units
  END AS amount_units
FROM reviewed_rows
```

Each example starts from the original snapshot and covers one target. For multiple changes, review the combined result in the simulator. Never combine the full outputs by appending their rows together.

## Prediction and replay

The [engine](../packages/engine/src/repairs.ts) validates the original ledger and snapshots the two tables with their confirmed settings. It accepts only proposals issued by that plan. Two selections on the same side and row, a forged edit, an empty selection or a proposal from an earlier plan cannot produce a prediction.

For each selected row, let `change = after − before` in exact integer units. A removed row contributes zero after removal. For a B copy, add the sum of changes to the original gap. For an A copy, subtract it. The engine freezes this prediction before the rerun.

The worker retains the selected proposal handles and sends only the requested page of candidate details and summary amounts to the interface. A rerun renumbers survivors, parses the edited values at the original scale, prepares both tables and builds a fresh ledger. A failed ledger, a different side total or a different net gap blocks confirmation. The result shows grouped gross and counts from that fresh ledger. Edits can change the support for patterns on other rows. The comparison and rerun share an engine. Memory use grows with the input and simultaneous copies.
