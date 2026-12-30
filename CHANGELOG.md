# Change log

## Unreleased

The CLI identifies this development build as `0.0.0`. The [live worksheet](docs/evidence/B17.md#published-revision) runs B17 and predates the review fixes below.

### Added

- Local CSV and TSV reconciliation in a worksheet and CLI, with exact decimals, row assignments, grouped gross, evidence links, collision warnings and [attribution rules](docs/how-attribution-works.md).
- [Reports, masking](docs/reference.md#mask-columns) and [repair simulations](docs/repairs.md) on copies.
- [Unsigned certificates](docs/certificate-guide.md), a separate Python verifier, browser checks and [policy decisions](docs/policy.md) with scoped exceptions.
- [GapBench](bench/gapbench/README.md), [public revision example](bench/ons/README.md) and a [reproducible TradePulse walkthrough](README.md#five-minute-judge-walkthrough).
- [Internal adoption guide](docs/enterprise-adoption.md), [threat model](docs/security.md) and [private reporting instructions](SECURITY.md).

### Fixed in source

- Blocked two false policy passes involving whitespace-only categories and contract directory resolution.
- Stopped unsupported reporting cutoffs and flagged matched events outside declared windows.
- Preserved masks when returning from the sample and distinguished visually similar headers.
- Clarified grouped cancellation and counted matched entries with warnings after simulated repairs.

[Eight findings, reproductions and fixes](docs/05-review.md#findings-and-outcomes)

### Known limits

An identical surplus can be a legitimate second sale. Verification does not establish the underlying cause. [Human comparison results](bench/trial/README.md) remain unavailable.
