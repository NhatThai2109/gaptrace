# Stage 2 design checks

**27 December 2026 · Scope limited to documentation, data and schemas.** The checks below cover the proposed artifacts. No browser application, matching engine or independent verifier was executed.

| Check | Observed result |
|---|---|
| [Stage 1 calculation](CASE_CHECKS.md) | Three examples passed again. |
| [Adversarial arithmetic](../adversarial-cases.md#independent-planning-challenge) | Seven assertions passed. Twenty-six inputs are specified for later tests. |
| [Architecture diagram](../02-plan.md#1-architecture-and-trust-boundaries) | Mermaid 11.12.2 parsed it as a flowchart. No rendering claim. |
| [Schemas](../../schemas/) | Both draft 2020-12 schemas passed meta-validation using jsonschema 4.25.1. PyYAML 6.0.3 loaded the supplied contract for this design check. |
| [Examples](../../fixtures/certificate/) | Three JSON documents and one file contract passed structural validation. Source, contract and certificate hashes, counts, membership, reverse assignments, entry amounts, totals and gross were checked against the hand-authored vectors. |
| Negative structure checks | Rejected 19 individual mutations. Four contract changes covered a wrong version, additional field, numeric tolerance and forbidden unresolved limit. Each of three certificate files rejected a wrong version, owner field, negative gross, scale 13 and negative-zero gap. |
| [GitHub issues](https://github.com/NhatThai2109/gaptrace/issues) | At the original Stage 2 review, the calendar linked each of 27 issues once. Each had three acceptance items. |
| Anonymous access | HTTP 200 for the repository, PRs 28 and 29, issues 2, 3 and 27, plan and certificate specification. This sample does not establish future release readiness. |

## Reassignment experiment

The two versions of the equal-amount certificate share the same accounting totals. The original equal-amount certificate starts with SHA-256 `bd9214a5023c`, the reassigned version with `203a84508d09`. Compare full digests. The prefix is just a convenient identifier.

```sh
shasum -a 256 fixtures/certificate/v1/equal/{certificate,reassigned}.json
cat fixtures/certificate/v1/equal/trusted.sha256
```

The proposed checker must reject the alternative when the original digest is independently retained. Without that trusted input the alternative remains internally consistent. Schema validation alone cannot make this decision.

## Clean-room handoff

The sibling folder `gaptrace-verifier-spec` was created outside the repository with only the files below. All twelve copies were byte-compared with the originals. No product files, chat history, instructions file, credentials or Git history were copied. Create a new context rooted only there during [B14](https://github.com/NhatThai2109/gaptrace/issues/16). Refresh this handoff from the approved version if the specification changes.

| Source | Destination |
|---|---|
| [Written specification](../certificate-spec.md) | `certificate-spec.md` |
| [Certificate schema](../../schemas/certificate-v1.schema.json) | `certificate-v1.schema.json` |
| [Ten synthetic files](../../fixtures/certificate/v1/) | `samples/equal/` and `samples/offset/` |

Use a fresh Codex session with GPT-6.3-Astra High as requested for programming. Save this opening for the verifier task only.

> Work only in this folder. Read certificate-spec.md, certificate-v1.schema.json and samples. Do not inspect any other repository, session or implementation. Using Python 3.11+ standard library only, write failing tests from the specification, then implement gaptrace-verify and its command-line wrapper. Verify every supplied example, independently test malformed input and tampering, and report ambiguous parts of the specification. Do not change the supplied files. Record the commands, failures, corrections and results. Use English in files and Vietnamese in the reply.

The lead will inspect the diff, record provenance, transfer only verifier files and rerun the tests against an engine-produced certificate. Handoff preparation is the only completed step at this gate.

## P02 amendment

**27 December 2026 · [Issue #32](https://github.com/NhatThai2109/gaptrace/issues/32) · [Walkthrough commit](https://github.com/NhatThai2109/gaptrace/commit/d5ccefb4911bb657cc901efa082086b91b42c66d) · [PR #33](https://github.com/NhatThai2109/gaptrace/pull/33)**

The independent planning review and the lead reran the [three worked examples](CASE_CHECKS.md) and [seven arithmetic assertions](../adversarial-cases.md#independent-planning-challenge). Both shell blocks exited 0. The lead also compared each offset CSV with the corresponding certificate example using `cmp`. Both byte comparisons passed.

- The sorted amounts on each side are −20, 125, 125. Counts and sums by ID already distinguish E01 (one for 125 against two for 250) and E02 (one for 125 against none). The audit prompted a correction to the CLI example. The supplied files use `event_id` and `item_id`. None has an `order_id` header.
- Adding the three sets of published groups gives 510 against 485, net −25 and gross 385. Removing 125 gives −150. Restoring 125 and aligning the window by +30 leaves +5. These checks use the expected groups and do not evaluate any detector.
- Added walkthrough notes to the [worksheet](https://github.com/NhatThai2109/gaptrace/issues/12), [Tier 1](https://github.com/NhatThai2109/gaptrace/issues/14), [evaluation](https://github.com/NhatThai2109/gaptrace/issues/21) and [documentation](https://github.com/NhatThai2109/gaptrace/issues/23) tasks. The original acceptance criteria remain in place. The amended calendar links each of the 28 tasks once. The lead checked relative file links, section targets and issue and PR references across the ten changed documents.

The clean checkout initially selected Node 26.15.0. The version guard stopped before installation. With the installed Node 22.17.1 first on PATH and npm 11.10.1, `npm ci --ignore-scripts --no-audit --no-fund` and `npm run check` exited 0. Three boundary tests, 21 Vitest cases, three smoke tests, lint, strict type checks and both builds passed. [CI on the plan commit](https://github.com/NhatThai2109/gaptrace/actions/runs/52118778774) also passed. The sample UI, five-minute duration, independent verification, policy and repair outcomes remain untested product targets.
