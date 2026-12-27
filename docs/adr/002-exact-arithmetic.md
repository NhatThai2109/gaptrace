# ADR 002 · Count decimal units exactly

**Proposed for v1.** A displayed zero can hide a binary rounding error. The engine will keep a shared scale from 0 to 12 and signed BigInt units. Both inputs must express the same measure and unit. Reject mixed currencies without an explicit upstream conversion. The [wire grammar](../certificate-spec.md#4-tables-and-amounts) limits integer digits and never rounds input.

Try the supported separator pairs across each whole column. Collapse candidates that produce the same exact values and effective scale for the observed data. If multiple different interpretations survive, require a user choice. If none survives, report bad cells. Explicit formats override suggestions. Resolve scale as the greater declared or observed fractional precision across both sides when no fixed scale is supplied. Store money as canonical integer strings at every JSON boundary. Use reduced integer fractions for ratios and exact comparisons.

Keep a row's signed contribution separate from its printable amount. Record A with a negative sign and B with a positive sign when totaling the ledger. A negative refund on A therefore contributes positively. Do not clamp small values, parse exponents, coerce empty cells or round to fit a chosen precision.

**Cost.** Parsing and formatting require more work. Check 10k and 100k rows on the owner's machine before claiming speed. A format outside the grammar requires an explicit conversion outside the tool.
