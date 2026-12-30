# Contributing to GapTrace

This is a solo challenge project. During the challenge, feedback and reproducible bug reports are welcome. Implementation and merge decisions stay with the owner. For security concerns, use [private reporting](SECURITY.md).

## Report a discrepancy

Give the source revision, browser or CLI version, two minimal **synthetic** tables, the mapping and options, and expected versus observed entries. Include the signed net, grouped gross and any warning that matters. Explain which independent evidence supports a particular label. Never paste a customer export, credential, private path or account screenshot.

## Reproduce locally

Follow the [README setup](README.md#check-the-workspace). Work from a clean checkout, using the Node version in `.nvmrc`. The [command reference](docs/reference.md#check-the-workspace) covers targeted tests. For a ledger change, reproduce the failure in a test before editing the implementation.

```sh
npm test -- tests/ledger.test.ts
npm run check
git diff --check
```

Keep one issue, branch and pull request per coherent change. Use conventional commits. Include the failing example, focused rerun, full check result and remaining uncertainty. Update the relevant guide and [evidence](docs/evidence/README.md). The owner reviews and merges.

- Account for each record once, including zeros. Preserve exact units, symmetric assignment and visible unresolved groups. Check net and grouped gross separately.
- Keep IO, rendering and network calls outside the shared TypeScript engine. Protect the independent verification boundary and [frozen handoff](docs/evidence/b14-handoff.sha256).
- Keep generated inputs reproducible. Use synthetic fixtures in CI. Do not tune the rules on held-out labels or publish unmeasured benefits.
- Check keyboard use, narrow screens, masking, text exports and offline operation when changing the worksheet. See the [working agreement](AGENTS.md).

Project code uses the [MIT license](LICENSE). Retain third-party notices and [ONS attribution](bench/ons/README.md).
