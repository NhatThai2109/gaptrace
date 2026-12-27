# ADR 002 · Count decimal units exactly

**Accepted for v1.** A displayed zero can hide a binary rounding error. The engine keeps a shared scale from 0 to 12 and signed BigInt units. Both inputs must express the same measure and unit. Reject mixed currencies without an explicit upstream conversion. The [wire grammar](../certificate-spec.md#4-tables-and-amounts) limits integer digits and never rounds input.

Try the supported separator pairs across each whole column. Collapse candidates that produce the same exact values and effective scale for the observed data. If multiple different interpretations survive, require a user choice. If none survives, report bad cells. Explicit formats override suggestions. Resolve scale as the greater declared or observed fractional precision across both sides when no fixed scale is supplied. Store money as canonical integer strings at every JSON boundary. Use reduced integer fractions for ratios and exact comparisons.

Keep a row's signed contribution separate from its printable amount. Record A with a negative sign and B with a positive sign when totaling the ledger. A negative refund on A therefore contributes positively. Do not clamp small values, parse exponents, coerce empty cells or round to fit a chosen precision.

**Cost.** Parsing and formatting require more work. Check 10k and 100k rows on the owner's machine before claiming speed. A format outside the grammar requires an explicit conversion outside the tool.

## B02 · Parsing decisions

Use [`parseAmount`](../../packages/engine/src/amount.ts) for a single cell with an explicit decimal mark, grouping mark and scale. [`parseAmountColumns`](../../packages/engine/src/amount-columns.ts) takes two arrays of original measure strings. Its third argument can specify `a` and `b` format overrides independently and a shared `scale`. The engine accepts the certificate grammar's 38 integer digits and up to 12 fractional digits. It trims ASCII spaces and tabs at the ends only.

- Try dot decimal with optional comma grouping and the reverse over the entire column. Plain digits fit both. Record grouping as `none` if no grouping mark was needed. Explicit format choices remain authoritative.
- Require the same amount on **each row** to merge two interpretations. Equal sums can hide offsetting differences. Require the same effective scale too. For example, `0,000` can represent zero at scale 0 or at scale 3. A scale of 4 forced by `1.2340` on the other side resolves this. Another undecided zero cannot.
- A fixed scale limits precision after format selection. It cannot turn `1,234` into 1234 by silently rejecting the fractional interpretation. Ask for a format. An explicit comma decimal at scale 2 rejects a value with three fractional digits, even when the last digit is zero.
- `READY` supplies scaled units per row, both sums and B minus A. It only confirms numeric readiness. `INCONCLUSIVE` supplies issue codes, sides and 1-based row locations or format choices, without a partial sum or raw cell text. The caller must resolve these issues before proceeding.

The inputs are already extracted columns of the same measure and unit. File structure, mapping and currency compatibility are outside the numeric parser. Keep values as BigInt inside the engine. Convert to integer strings at the JSON boundary when that adapter is implemented.
