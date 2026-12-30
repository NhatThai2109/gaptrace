# B17 masking checks

Both CSV files are synthetic and handwritten. No seed or random choices are involved.
Row numbers count data rows after the header. Treat every cell as inert text.

## Canary values

| Field | A1, B1 and B2 | A2 | A3 and B3 |
| --- | --- | --- | --- |
| id | A1 ` MiXeD-B17-Orbit `, B1 and B2 `mixed-b17-orbit` | `B17-MISSING-QUARTZ` | `PUBLIC-CREDIT` |
| amount | `73194628.53` | `73194628.53` | `-20.00` |
| when | `2037-06-17T13:47:51Z` | `2037-06-18T14:48:52Z` | `2037-06-19T15:49:53Z` |
| category | `B17-CAT-COBALT` | `B17-CAT-AMBER` | `B17-CAT-JADE` |
| note | `\t  =1+1` | `<b>B17-NOTE-EMBER</b>` | `B17-NOTE-FROST` |

A1's ID has one ASCII space at each end. The first note starts with one literal
tab followed by two spaces. Never execute the formula or render the markup.

## Expected ledger by construction

Use `id` as the sole key with trimming and case folding. Compare `amount` at
scale 2. We copied A1 twice into B with a normalized ID, omitted A2 of the
same amount and copied the credit unchanged. B1 and B2 are byte-identical.

| A row | B row | Role | B minus A |
| --- | --- | --- | ---: |
| 1 | 1, 2 | Unresolved repeated key | +73194628.53 |
| 2 | | Only in A | -73194628.53 |
| 3 | 3 | Matched credit | 0.00 |

Each side totals 146389237.06. The net is 0.00 and the gross is 146389257.06.
The [posting rules](../../docs/adr/001-assignment.md#b06--posting-and-aggregate-assignment) require an
equal **raw** key before assigning a paired copy. Neither B row has A1's raw
spelling. The normalized group stays together. With exact keys only the credit
matches. All four positive rows then contribute to grouped gross (292778514.12),
still with zero net. Use [the exact claim sample](../understand/offset/) to
exercise an eligible simulated repair.

## Controls

- With IDs visible, check for `PUBLIC-CREDIT` with ASCII case folding enabled.
  With IDs masked, that control must also disappear. Check the raw, trimmed
  and case-folded Orbit IDs in normalization previews, descriptions and reports.
- Mask each field in turn. Search permitted output for the corresponding
  canaries, including escaped markup and the scaled amount `7319462853`.
  Check that incompatible exports are suppressed.
- To exercise a CSV parse error, use an in-memory copy of A and remove the
  closing quote after `=1+1`. Expect a parse failure without any row excerpt
  exposing masked values. Keep both original files intact.
