# Certificate v1 examples

The [original offset and equal specimens](https://github.com/NhatThai2109/gaptrace/commit/334395cb1963efd1ea8e5d3798f63655d7da021a) predate the issuer. [B13](../../docs/evidence/B13.md) now reproduces both byte for byte. Engine `0.0.0` is the workspace version and by itself cannot establish provenance. These public digests are reproducible test values. The [independent verifier](../../docs/certificate-guide.md) checks both original examples.

- [Offset](v1/offset/) uses the [first approved case](../../docs/01-understand.md#1-a-duplicate-and-an-omission-cancel). Its four entries are sorted by row reference for transport. The earlier hand ledger lists them in explanation order. Delta strings here are in hundredths.
- [Equal](v1/equal/) has two equal measures. `reassigned.json` swaps the B positions and updates the reverse map. Both versions balance. Only the original matches the test anchor.
- [Mixed](v1/mixed/) was produced by the B13 CLI. A UTF-8 BOM, a quoted newline, different delimiters and reversed column positions leave a one-unit delta at scale 12. Both unmatched zeros have entries. The TSV ends without a newline. A separate `shasum -a 256` invocation produced its digest.
- Use the [specification](../../docs/certificate-spec.md), [certificate schema](../../schemas/certificate-v1.schema.json) and [contract schema](../../schemas/contract-v1.schema.json). The independent checker needs only the certificate schema. Keep the [original handoff](../../docs/evidence/PLAN_CHECKS.md#clean-room-handoff) limited to `offset` and `equal`. Reserve `mixed` for later integration checks.

The sample contract has no allowances. Its event discrepancies would fail a strict business gate even if the accounting certificate verifies.
