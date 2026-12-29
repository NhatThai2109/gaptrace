# Capability inventory

## Evidence from Understand

| Capability | Problem and fit | Evidence and status |
|---|---|---|
| Web research in Codex | No personal examples available. Public reports supplied reproducible failure modes. | Used · [sources and examples](../01-understand.md) |
| Parallel read-only scouts | Review multiple repositories and current configuration guidance without mixing long source extracts. The second lookup partly duplicated work. | Used · [run notes](MODEL_LOG.md), [comparison](../research/alternatives.md) and [settings rationale](DECISIONS.md) |
| Scoped QA | Run a fixed calculation on ten files with no edits. Useful first check, cheap to repeat directly. | Used · [observed results](CASE_CHECKS.md) and [run notes](MODEL_LOG.md) |
| Evidence clerk | Assemble four linked records. Lead review corrected omissions. | Used · [run notes](MODEL_LOG.md) and [index](README.md) |
| Custom roles | The first runs read role files manually. B02 used the registered ledger-auditor and qa-runner roles to review the implementation and run the clean suite. | Used · [run log](MODEL_LOG.md) and [review findings](B02.md). No claim about other clients or roles. |

## Evidence from Plan

| Capability | Problem and fit | Evidence and status |
|---|---|---|
| Planning before coding | Owner requested a detailed Stage 2 plan after accepting Stage 1. | Used · [plan](../02-plan.md). [Model log](MODEL_LOG.md) distinguishes the Ultra helper request from the unverified lead settings. |
| Independent read-only ledger challenge | The brief calls for an independent attack on the written design. The challenge reproduced balanced row swaps and other counterexamples, which were recorded as adversarial cases. | Used for design review only · [adversarial cases](../adversarial-cases.md). No verifier implementation was delegated or created. |
| ADRs and certificate design | Make decisions and verifier expectations reviewable before implementation. | Written · [six proposed ADRs](../adr/), [certificate specification](../certificate-spec.md), [schema](../../schemas/certificate-v1.schema.json) and [examples](../../fixtures/certificate/) |

## Implementation and planned work

| Capability | Intended use | Status |
|---|---|---|
| AGENTS.md | Share engine invariants and review rules across sessions. | Used for B01 · [updated commands](../../AGENTS.md) and [PR #30](https://github.com/NhatThai2109/gaptrace/pull/30) |
| Plan before implementation | Get owner agreement on the scope, architecture and trade-offs. | Approved · [stage record](STAGES.md) |
| Independent fixture generation | Construct expected entries before inspecting actual output. | Used · [B06 cases](../../fixtures/identity/cases.ts) and [property tests](../../tests/identity.property.test.ts) B15 added a hand-calculated [offsetting pair](../../fixtures/policy/v1/README.md) with three example contracts. |
| Repository skills | After the manual B07 comparison, reuse [add-cause-detector](../../.agents/skills/add-cause-detector/SKILL.md) for factors and rounding and [record-evidence](../../.agents/skills/record-evidence/SKILL.md) for this pack. | Applied manually in B08 · [workflow commit](https://github.com/NhatThai2109/gaptrace/commit/23c9930f5891323d014d3bb3dcb2a226be7364f1), [test history](B08.md#evidence-and-limits) and [model log](MODEL_LOG.md). Both skills were listed in the B09 session and explicitly applied to the [new rules and evidence](B09.md#test-history). B10 explicitly reused record-evidence for the [worksheet checks](B10.md#workspace-verification). B11 explicitly reused record-evidence for the [report replay](B11.md#workspace-verification). B12 explicitly reused it for the [publication record](B12.md). B13 used record-evidence explicitly for the [test and audit record](B13.md#test-history). B14 explicitly used record-evidence for the [handoff and replay](B14.md). B15 explicitly used it for the [policy record](B15.md). Automatic invocation is unverified. |
| Independent ledger audit | Challenge ratios, calendar handling and conflicting observations with independently derived checks. | Used · [replayable three-pair sweep](B08.md#recheck-the-detectors), [seeded examples](../../fixtures/monetary/cases.ts), [B09 calendar and ledger replay](B09.md#replay-the-checks) and [B11 report regressions](B11.md#test-history). The [B13 audit](B13.md#test-history) challenged the issuer with 45 synthetic CLI runs. B15 reproduced and corrected [two YAML acceptance faults](B15.md#test-history) found in a detached review. |
| Worktrees | Isolate the import guard, decimal implementation, seeded table generator and clean installs. Run two detector builders from one frozen commit in separate checkouts. | Used · [B01](B01.md), [B02](B02.md), [B03](B03.md), [B04](B04.md), [B05](B05.md), [B06](B06.md), the [B07 trials](MODEL_COMPARISON.md) and [separate QA and publication checkouts](B12.md#publication) |
| Explicit model and effort selection | Isolate one rule using fresh contexts with the same detector-builder scope, prompt and failing tests. | Used · [first outputs and patches](MODEL_COMPARISON.md) and [retained detector](../../packages/engine/src/sign.ts) |
| Standalone Codex CLI sessions | Keep the independent checker separate from the issuer. | Used for [B14](B14.md#independent-python-implementation). The first session received twelve files. A second fixed direct invocation in the same directory with the isolated outputs. The CLI reported Astra High for both. |
| Hooks | Guard against committing private exports. | Planned |
| Browser checks | Exercise the built worksheet, inspect synthetic results and verify local processing. | Used · [Playwright cases](../../scripts/browser.test.mjs) with [B05 publication](B05.md), [B06 local coverage](B06.md), [B07 sign evidence](B07.md), [B08 tolerance controls](B08.md), [B09 context controls](B09.md), [B10 state and focus tests](B10.md#browser-coverage), [B11 download checks](B11.md#failure-and-privacy-checks) and the [B12 signed-out replay](B12.md#replay). [B13](B13.md) adds offline certificate downloads, exact copies of pasted data, focus and cancellation checks. [B14](B14.md#browser-checks) covers drag and drop, keyboard file selection and stale verification results. |
| Frontend design skill | Plan the two-source layout and inspect desktop and mobile screenshots. | Used for [B05](images/b05-claims.png). Explicitly reapplied for the B10 [desktop](images/b10-waterfall.png) and [375 px](images/b10-mobile.png) layouts and the [B11 export dialog](images/b11-mobile.png). Reused explicitly for the [B13 certificate controls](images/b13-mobile.png) and the [B14 verification dialog](images/b14-swap.png). |
| `@codex review` | Obtain separate findings on behavior changes. | Planned |
| Scheduled task | Review CI and dependency maintenance each week. | Planned |
| GitHub Actions | Run checks on pull requests and main. Deployment and benchmark automation remain planned. | Used for PR checks · [CI run](https://github.com/NhatThai2109/gaptrace/actions/runs/52078213556). Main trigger pending. [B15 CI](https://github.com/NhatThai2109/gaptrace/actions/runs/52568071758) includes tests of the prepared [composite Action](../../action.yml). The [two-step replay](B15.md#action-and-review) was local. Hosted policy enforcement is pending. |
