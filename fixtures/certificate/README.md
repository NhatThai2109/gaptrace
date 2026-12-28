# Certificate v1 examples

These exact bytes are design inputs. Engine version `0.0.0` denotes a hand-authored specimen. The digests are reproducible test anchors and have no independent authority. No implementation has verified these files yet.

- [Offset](v1/offset/) uses the [first approved case](../../docs/01-understand.md#1-a-duplicate-and-an-omission-cancel). Its four entries are sorted by row reference for transport. The earlier hand ledger lists them in explanation order. Delta strings here are in hundredths.
- [Equal](v1/equal/) has two equal measures. `reassigned.json` swaps the B positions and updates the reverse map. Both versions balance. Only the original matches the test anchor.
- Use the [specification](../../docs/certificate-spec.md), [certificate schema](../../schemas/certificate-v1.schema.json) and [contract schema](../../schemas/contract-v1.schema.json). The independent checker needs only the certificate schema. Copy the contents of `v1` unchanged.

The sample contract has no allowances. Its event discrepancies would fail a strict business gate even if the accounting certificate verifies.
