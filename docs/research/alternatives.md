# What a reviewer can already check

**Desk review · 27 December 2026.** This review compares documentation and selected public source files. No competitor was installed or benchmarked. Scope is limited to the cited material. GapTrace is still a proposal.

## Research question

Does one published workflow show all three of the following?

1. A second implementation reads the original exports, verifies every row's single assignment and independently recomputes the exact signed gap.
2. Public labeled tests measure how often the proposed **causes** are right and how often they are missed, including when evidence is ambiguous.
3. A proposed repair has a numeric remaining-gap prediction recorded **before** rerunning the changed data, with the observed result checked against it.

**Finding.** I could not establish the full combination in this sample. Several tools already cover important parts. The narrow opportunity is to demonstrate all three on the same examples, including one where correcting a duplicate increases the absolute gap. This search cannot establish worldwide novelty.

## Closest comparisons

| Source | What it already does well | Question to keep open |
|---|---|---|
| [Reconix](https://github.com/Thanajeyan23/reconix/blob/b27a8b4697663fb243bc80b1833a9b049883321e/README.md#L9-L34) | Browser spreadsheet comparison, key normalization, multiple measures, diagnosis and formatted Excel exports. Broader workbook support than our proposed CSV scope. | Can a second program reconstruct the row contributions from the originals? |
| [Settler verifier](https://github.com/Hardonian/Settler/blob/5c2e93e269cd47845092ecbfca7b0cad78066476/docs/verify/QUICKSTART.md), [replay](https://www.settler.dev/changelog/2025-10-01-evidence-replay-v2), [policy simulation test](https://github.com/Hardonian/Settler/blob/5c2e93e269cd47845092ecbfca7b0cad78066476/packages/reconciliation-core/src/counterfactual-policy-sandbox.test.ts#L61-L111) and [test data](https://github.com/Hardonian/Settler/blob/5c2e93e269cd47845092ecbfca7b0cad78066476/docs/TEST_DATA_FOUNDRY.md#L33-L42) | Local evidence checks, replay, proposed-rule simulation and labeled synthetic transactions. The closest overlap on verification and simulation. | Does an independent parser recompute coverage and amounts from both originals? Where is accuracy per cause published? |
| [Reconciliation Lens](https://github.com/ash388235/reconciliation-lens/blob/ee6c74e3f150acf78c4edf171e425052f55f184a/README.md) | Follows portfolio changes to underlying trades, supports review and sign-off, and surfaces truncation in its CI decisions. | Are predicted fixes tested against the resulting exact balance? |
| [Reconify evaluations](https://github.com/reconifyhq/reconify/blob/e90f83d23e600e773840cc30d537d94b8f602304/evals/README.md#L88-L126) and [verification command](https://github.com/reconifyhq/reconify/blob/e90f83d23e600e773840cc30d537d94b8f602304/internal/cli/verify.go#L44-L65) | Checks event classifications against answer keys, including wrong outcomes with correct totals. Exercises repair of broken configuration. Verification reruns the engine and compares summary counters. | Can a separate implementation check every original row and a predicted monetary change? |
| [Reconciliation Evidence Workbench](https://github.com/Hadezu/reconciliation-evidence-workbench) | Isolates ambiguous matches, preserves source provenance and produces Excel, HTML and DuckDB review artifacts with control totals. | Does one workflow connect independent verification, accuracy measurement and predicted repairs? |

## Other ways a reviewer can solve part of the problem

| Tool or reference | Where it has an advantage |
|---|---|
| [Datafold migration validation](https://docs.datafold.com/migrations/working-together) | Validates migrated database objects and inspects differences down to individual rows and columns. Its [older open-source diff repository](https://github.com/datafold/data-diff) is archived. |
| [Microsoft Spreadsheet Compare](https://support.microsoft.com/en-us/excel/compare-two-versions-of-a-workbook-by-using-spreadsheet-compare) | Compares workbook structure, including hidden sheets and VBA. A pair of exported CSVs cannot preserve those details. |
| [Oracle Account Reconciliation](https://docs.oracle.com/en/cloud/saas/account-reconcile-cloud/suarc/admin_trans_match_about.html) | Integrates rule-driven matching and exception handling into an ongoing period-close process. |
| [Great Expectations Checkpoints](https://docs.greatexpectations.io/docs/core/trigger_actions_based_on_results/create_a_checkpoint_with_actions/) | Orchestrates validation definitions and follow-up actions such as notifications across data pipelines. |
| [FinRCA-Bench](https://github.com/PratikGhawate/FinRCA-AI-Bench) | Plants causes with known lineage across multiple financial tables and misleading evidence. Public cause benchmarks already exist. |
| [RecBench](https://huggingface.co/datasets/end-close/recbench/blob/main/README.md) | Evaluates transaction matching and settlement cases with labeled data and separate difficulty levels. Pairing quality deserves distinct metrics from cause quality. |

## Implication for the project

Prioritize the [zero-gap demonstration](../01-understand.md#1-a-duplicate-and-an-omission-cancel). A correct answer must identify the positive and negative entries. The predicted gap after removing the extra posting is −125. A second program should later be able to verify the accounting while remaining silent about the business explanation. Include the ambiguous-ID case in the score so that guessing has a visible cost. Revisit the positioning if new evidence establishes the full combination elsewhere.

## Working name

An existing [PyPI package](https://pypi.org/project/gaptrace/) already installs a command called `gaptrace` for an unrelated observability tool. [gaptrace.com](https://gaptrace.com/) is also in use. Sharing the executable name risks running the wrong command.

Keep the local codename until the owner decides. **TallyWitness** is one candidate. A lookup on the review date returned HTTP 404 for the exact names at `registry.npmjs.org/tallywitness` and `pypi.org/pypi/tallywitness/json`. Those responses are time-sensitive and do not establish rights or guarantee availability. No name has been reserved. Another option is to keep the working title and give the CLI a distinct command.
