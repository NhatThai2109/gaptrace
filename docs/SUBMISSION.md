# GapTrace · Build with Codex

**Project title**

GapTrace — Catch the errors that matching totals hide

**One-line pitch**

Trace a mismatched batch to the exact rows, test a repair on a copy and let an independent program check the arithmetic.

## Links to paste

| Field | Public destination |
|---|---|
| Live project | [https://nhatthai2109.github.io/gaptrace/](https://nhatthai2109.github.io/gaptrace/) |
| GitHub repository | [https://github.com/NhatThai2109/gaptrace](https://github.com/NhatThai2109/gaptrace) |
| Full source and tests | [https://github.com/NhatThai2109/gaptrace/tree/3e6a5811d5208b33fe66b0f33cda15204d3623b2](https://github.com/NhatThai2109/gaptrace/tree/3e6a5811d5208b33fe66b0f33cda15204d3623b2) |
| Codex evidence PDF | [https://raw.githubusercontent.com/NhatThai2109/gaptrace/3e6a5811d5208b33fe66b0f33cda15204d3623b2/docs/evidence/evidence-pack.pdf](https://raw.githubusercontent.com/NhatThai2109/gaptrace/3e6a5811d5208b33fe66b0f33cda15204d3623b2/docs/evidence/evidence-pack.pdf) |
| Runnable release | [https://github.com/NhatThai2109/gaptrace/releases/tag/v1.0.0](https://github.com/NhatThai2109/gaptrace/releases/tag/v1.0.0) |

**Repository note to include while the PRs are open**

The default branch is awaiting merge. Please use the full source snapshot above for the implementation, tests, AGENTS.md and evidence. The live app runs v1.0.0. The later automation uses that release.

[Setup](https://github.com/NhatThai2109/gaptrace/blob/3e6a5811d5208b33fe66b0f33cda15204d3623b2/README.md#check-the-workspace) · [History](https://github.com/NhatThai2109/gaptrace/commits/3e6a5811d5208b33fe66b0f33cda15204d3623b2/) · [AGENTS.md](https://github.com/NhatThai2109/gaptrace/blob/3e6a5811d5208b33fe66b0f33cda15204d3623b2/AGENTS.md) · [Tests](https://github.com/NhatThai2109/gaptrace/tree/3e6a5811d5208b33fe66b0f33cda15204d3623b2/tests) · [Evidence index](https://github.com/NhatThai2109/gaptrace/blob/3e6a5811d5208b33fe66b0f33cda15204d3623b2/docs/evidence/README.md) · [Two-minute script](https://github.com/NhatThai2109/gaptrace/blob/3e6a5811d5208b33fe66b0f33cda15204d3623b2/docs/demo-2min.md)

## Summary · 50 words

GapTrace catches errors that matching totals hide. In a synthetic promotion claim batch, a duplicate cancels a missing claim. Analysts can trace both affected rows, test a correction on a copy and verify the arithmetic independently. A GitHub check can block the batch even when the net difference is zero.

## Description · 150 words

Two promotion claim files each contain three rows and total 230. One repeats a claim and omits another. A totals check passes. Should the batch advance?

GapTrace compares CSV and TSV files locally. It assigns every row to one ledger entry and shows how opposing changes cancel. In this example, the net difference is zero while absolute movements total 250. The duplicate pattern explains 125. The reason for the missing claim remains unknown. Removing the extra copy in a simulation leaves a shortfall of 125.

I used Codex to design the ledger, build a browser worksheet and command line tool, and test misleading cases. An isolated Codex session built a Python verifier. A certificate can verify even when the batch fails policy. Two public pull requests show opposite policy outcomes at zero net. On synthetic holdout data, pattern precision was 72.14% and recall was 71.96%. Analysts retain the final decision.

## What problem does it solve?

A data analyst or QA reviewer has two exports and a decision to make. Matching row counts and totals can hide a duplicate and an omission. A basic key check can flag the rows. The reviewer still needs to explain the amount, test a possible correction and justify holding the batch. GapTrace keeps the comparison local and preserves the original files.

## What makes it different?

The same row evidence drives a worksheet, a repair simulation and a versioned policy. Every row has one place in the ledger. A separate Python verifier checks the recorded arithmetic against the original files. A trusted digest can also identify the expected certificate. The business rule can still reject that batch. The [passing](https://github.com/NhatThai2109/gaptrace/pull/56) and [blocked](https://github.com/NhatThai2109/gaptrace/pull/57) demonstrations both have zero net difference.

## How I used Codex

I directed the project in Codex, chose the promotion claim example and approved the stage boundaries, publication and automation. Scoped Codex helpers worked on implementation, tests and independent checks. The lead integrated the changes. I kept merge and submission decisions.

1. **Understand** — I asked Codex to research hard reconciliation failures. We turned three cases into synthetic examples with hand-checked results.
2. **Plan** — Codex proposed ledger rules, trust boundaries and a certificate specification. A separate review challenged the design with balanced reassignments.
3. **Build** — Codex implemented an exact TypeScript engine, a browser worker and a CLI. Isolated Codex CLI sessions built and corrected a Python verifier from the specification, schema and samples.
4. **Test** — Codex generated paired inputs, compared both checkers and measured pattern accuracy against planted labels and a simple baseline.
5. **Review** — Fresh Codex contexts found false policy passes and unsupported explanations. The lead reproduced the findings, added regression tests and corrected eight issues.
6. **Document** — Codex followed the setup instructions in a clean checkout and captured the real worksheet, a repair rerun and an altered certificate.
7. **Ship** — Codex rehearsed recovery and verified public downloads, build attestations and the deployed worksheet after I approved the release.
8. **Automate** — Codex exercised a regression alert and recovery, then showed a required GitHub check passing one sample PR and blocking another on a dedicated branch.

[Stage-by-stage evidence](evidence/STAGES.md) · [Capabilities](evidence/CAPABILITIES.md) · [Decisions](evidence/DECISIONS.md) · [Prompts](evidence/PROMPTS.md)

## How I chose models and effort

I requested GPT-6.3-Astra Ultra for planning and High or xHigh for implementation and review. I used GPT-6.1-Sol High assignments for clean test runs. In a fixed sign detector task, GPT-6.3-Astra Medium and GPT-6.2-Sol High both moved from 18 to 23 passing tests out of 23 on their first edits. The shorter guard was retained. One run per setting cannot rank the models. The [task log](evidence/MODEL_LOG.md) separates requested settings, accepted helper assignments and CLI observations. Effective lead settings are unknown. [Comparison and raw runs](evidence/MODEL_COMPARISON.md)

## What did testing show?

On 1,584 synthetic holdout cases, exact pattern precision was 72.14% and recall was 71.96% by row. Amount-weighted recall was 42.02%. A second sale can look like a duplicate. A separate [public example](../bench/ons/README.md) located ten monthly revisions in two releases of a retail series. No human trial, time saving or adoption figure is available. [Benchmark and limits](evidence/T02.md)

## Owner checklist

- The [organizer page](https://www.geeksforgeeks.org/build-with-codex-access-code) gives one month from the workshop. Aim for 26 January 2027 or earlier. Reserve 27 January for contingencies. Confirm the form's closing time before relying on that date.
- Only the opening questions were visible. The owner enters name, account emails and workshop date in the [signed-in form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform). Later field wording, required declarations, character limits, allowed file types and size limits remain unconfirmed. These answers cover the known requirements. The script is ready for recording if a video is requested.
- Review the [audit](evidence/F01.md) and [merge sequence](evidence/STATUS.md). Keep the two DEMO pull requests separate. Once the default branch carries the code, recheck public access, remove the temporary repository note and use the repository URL. Until then, put the pinned link near the top of any free-text answer.
- Attach the [ten-page PDF](evidence/evidence-pack.pdf) if requested. Open the project, PDF and release in a signed-out window before sending. Only the owner submits the form.
