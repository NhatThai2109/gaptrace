# Prompts that shaped the work

These are edited English summaries of the original requests. Personal fields, access details and screenshots are omitted.

| Date | Request | Effect |
|---|---|---|
| 27 Dec 2026 | Use [the challenge brief](../CHALLENGE_BRIEF.md) to build a solo project, with one owner review per lifecycle stage. Start by collecting the workshop date, Codex settings and real cases. | Intake preceded local setup. The [status](STATUS.md) records the workshop window. |
| 27 Dec 2026 | Use Codex in Orca only. Use Astra Ultra for planning, Astra High for architecture, algorithms, review and code, and 6.1 Sol for running tests. | [Revised model choices](DECISIONS.md) and [role definitions](../../.codex/agents/). Effective lead model remains unknown. |
| 27 Dec 2026 | Plan research into especially difficult mismatches because personal examples are unavailable. | [Three synthetic cases](../01-understand.md) tied to published issues, with limits on what a reviewer can infer. |
| 27 Dec 2026 | After accepting Stage 1, prepare a detailed Stage 2 plan using GPT-6.3-Astra Ultra. Include the architecture, decisions, certificate design, adversarial cases and delivery gates. Stop before product implementation. | [Stage 2 plan](../02-plan.md), [six proposed ADRs](../adr/), [certificate specification](../certificate-spec.md) and [26 adversarial cases](../adversarial-cases.md). The owner subsequently approved the plan. |
| 27 Dec 2026 | Independently challenge the written ledger design with a read-only Codex review. | Balanced reassignment and other counterexamples were reproduced and added to the [adversarial cases](../adversarial-cases.md). The verifier is reserved for a separate session. |
| 27 Dec 2026 | Create the public gaptrace repository, make the first push and create issues. | [Repository](https://github.com/NhatThai2109/gaptrace) and [issues](https://github.com/NhatThai2109/gaptrace/issues). |
| 27 Dec 2026 | Approve the plan and start Stage 3 using GPT-6.3-Astra High. | [First workspace task](B01.md) and [PR #30](https://github.com/NhatThai2109/gaptrace/pull/30). |
| 27 Dec 2026 | Enable CI on pull requests and main without deploying a website. | [Read-only workflow](../../.github/workflows/ci.yml) with no release or deployment jobs. |
| 27 Dec 2026 | Continue Stage 3 with issue #4 using GPT-6.3-Astra High. Resume with the same model choices after the interrupted session. | [B02 tests and corrections](B02.md) and [PR #31](https://github.com/NhatThai2109/gaptrace/pull/31). |
| 27 Dec 2026 | Compare the TradePulse concept with GapTrace, then update the official plan with the approved combined example using GPT-6.3-Astra Ultra. | [Decision](DECISIONS.md#27-december-2026--tradepulse-walkthrough), [sample and scope](../promotion-claims.md) and [PR #33](https://github.com/NhatThai2109/gaptrace/pull/33). |
| 27 Dec 2026 | Continue Stage 3 with B03, issue #5, using GPT-6.3-Astra High. | [Input and mapping checks](B03.md) and [PR #34](https://github.com/NhatThai2109/gaptrace/pull/34). |
| 27 Dec 2026 | Continue Stage 3 with B04, issue #6, using GPT-6.3-Astra xHigh. | [Ledger checks and review](B04.md) and [PR #35](https://github.com/NhatThai2109/gaptrace/pull/35). |
| 27 Dec 2026 | Continue Stage 3 with B05, issue #7, using GPT-6.3-Astra xHigh. Approve publishing B05 on GitHub Pages after tests and checking it signed out. | [Browser evidence](B05.md) and [PR #36](https://github.com/NhatThai2109/gaptrace/pull/36). |
| 28 Dec 2026 | Continue Stage 3 with B06, issue #8, using GPT-6.3-Astra xHigh. Resume with the same model settings for helpers. | [Identity evidence](B06.md) and [PR #37](https://github.com/NhatThai2109/gaptrace/pull/37). |
| 28 Dec 2026 | Go B07. Resume with the same models, including the helpers. | [Frozen detector prompt](b07/prompt.md), [measured outcomes](MODEL_COMPARISON.md), [ledger checks](B07.md) and [PR #38](https://github.com/NhatThai2109/gaptrace/pull/38). |
| 28 Dec 2026 | Go B08 after the proposal to continue Stage 3 with issue #10 and retain GPT-6.1-Sol High for QA. | [Rule order](../adr/001-assignment.md#b08--factor-support-and-rounding-tolerance), [test and audit record](B08.md) and [PR #39](https://github.com/NhatThai2109/gaptrace/pull/39). |
| 28 Dec 2026 | Go B09 after the proposal to continue Stage 3 with issue #11. | [Time and category evidence](B09.md), [actual role settings](MODEL_LOG.md#build-b09--28-december-2026) and [PR #40](https://github.com/NhatThai2109/gaptrace/pull/40). |
| 28 Dec 2026 | Go B10 after the proposal to continue Stage 3 with issue #12. | [Keyboard walkthrough and failures](B10.md), [role settings](MODEL_LOG.md#build-b10--28-december-2026) and [PR #41](https://github.com/NhatThai2109/gaptrace/pull/41). |
| 29 Dec 2026 | Go B11 on issue #13. Continue with the same models after an interruption. | [CLI and export checks](B11.md), [role log](MODEL_LOG.md#build-b11--29-december-2026) and [PR #42](https://github.com/NhatThai2109/gaptrace/pull/42). |
| 29 Dec 2026 | Go B12 on issue #14. Update GitHub Pages after successful testing. | [Public replay and limits](B12.md), [role log](MODEL_LOG.md#build-b12--29-december-2026) and [PR #43](https://github.com/NhatThai2109/gaptrace/pull/43). |
| 29 Dec 2026 | Go B13 on issue #15. Resume with the same models, including helpers, after interruption. | [Issuance evidence](B13.md), [role log](MODEL_LOG.md#build-b13--29-december-2026) and [PR #44](https://github.com/NhatThai2109/gaptrace/pull/44). |
| 29 Dec 2026 | Go B14 using GPT-6.3-Astra High. Use the [isolated opening](PLAN_CHECKS.md#clean-room-handoff) from Plan. | [Handoff and failures](B14.md#independent-python-implementation), [session settings](MODEL_LOG.md#build-b14--29-december-2026) and [PR #45](https://github.com/NhatThai2109/gaptrace/pull/45). |
| 29 Dec 2026 | Go B15 using GPT-6.3-Astra xHigh. | [Policy results and corrections](B15.md), [role settings](MODEL_LOG.md#build-b15--29-december-2026) and [PR #46](https://github.com/NhatThai2109/gaptrace/pull/46). |
| 29 Dec 2026 | Go B16 using GPT-6.3-Astra xHigh. | [Predictions and measured reruns](B16.md), [role settings](MODEL_LOG.md#build-b16--30-december-2026) and [PR #47](https://github.com/NhatThai2109/gaptrace/pull/47). Work crossed midnight in Asia/Ho_Chi_Minh. |
| 30 Dec 2026 | Go B17 using GPT-6.3-Astra xHigh. Update GitHub Pages after tests pass. | [Masked output and Build gate](B17.md), [model choices](MODEL_LOG.md#build-b17--30-december-2026) and [PR #48](https://github.com/NhatThai2109/gaptrace/pull/48). The next GO accepted Build. |
| 30 Dec 2026 | Go T01 using GPT-6.3-Astra xHigh. | [Test report](../04-test.md), [roles](MODEL_LOG.md#test-t01--30-december-2026) and [PR #49](https://github.com/NhatThai2109/gaptrace/pull/49). |
| 30 Dec 2026 | Go T02 with GPT-6.3-Astra xHigh. Defer the owner trial and explicitly report that no human data exist. | [GapBench and public example](T02.md), [role settings](MODEL_LOG.md#test-t02--30-december-2026) and [PR #50](https://github.com/NhatThai2109/gaptrace/pull/50). |
| 30 Dec 2026 | GO R01 with GPT-6.3-Astra xHigh. Request reviews on #46–48 via the existing connection. Supply model answers to the five questions. | [Review and exercise](R01.md) and [roles](MODEL_LOG.md#review-r01--30-december-2026). |
| 30 Dec 2026 | GO D01 with GPT-6.3-Astra xHigh. Enable private vulnerability reporting for GapTrace. | [Rehearsal](D01.md), [reporting instructions](../../SECURITY.md) and [model log](MODEL_LOG.md#document-d01--30-december-2026). |
| 30 Dec 2026 | GO S01 with GPT-6.3-Astra xHigh. After checks, approve the tag, release and Pages update. Enable free default CodeQL and sign build provenance through GitHub. | [Shipping record](S01.md), [release procedure](../ship.md) and [model log](MODEL_LOG.md#ship-s01--30-december-2026). |
| 30 Dec 2026 | GO A01 with GPT-6.3-Astra xHigh. Approve nightly checks, a labelled regression issue and closure, a rebuild of exactly v1.0.0, trial packaging and read-only version reporting. Resume using the same models. | [Hosted proof](A01.md), [operations guide](../automation.md) and [QA recovery](MODEL_LOG.md#automate-a01--30-december-2026). |
| 30 Dec 2026 | GO A02 with GPT-6.3-Astra xHigh. Keep a required policy check only on the isolated demonstration branch. The owner schedules weekly maintenance. | [Required checks](A02.md), [weekly prompt](../weekly-maintenance.md) and [model log](MODEL_LOG.md#automate-a02--30-december-2026). |

## Scoped instructions in brief

- Compare published reconciliation products with the three proposed capabilities. Return primary references and gaps in evidence.
- Check Codex agent fields and the concurrency limit against current official guidance. Distinguish manual role reads from automatic discovery.
- Run the hand-worked [example checks](CASE_CHECKS.md), report exit code and output, and leave the files unchanged.
- Assemble the judge index, stage record, capability inventory and comparison outline from actual work. Keep unverified items explicit.

- Inventory adversarial coverage without editing files. Identify exact missing controls and distinguish balanced substitutions from inconsistent arithmetic.
- Challenge the verifier test harness against the public specification. Check for overlapping failure reasons without inspecting the independent implementation.
- Run a locked install and the full check once in a detached checkout. Report durations, counts, failures and tree state without fixes.

- Generate synthetic ledger truth before prediction, including clean, mixed and misleading inputs. Work independently from the scorer and avoid the public examples.
- Construct two distinct spreadsheet and GapTrace tasks with comparable structure. Check the answers independently by key. Use test seeds only.
- Recalculate both scored partitions directly from row observations. Challenge denominators, label leakage, zero amounts and conclusions. Keep the product unchanged.

- Review the T02 snapshot twice in a new context, first as an engineer and then as a controller. Return reproducible discrepancies without changing code.
- Challenge every ledger invariant with synthetic records in scratch storage. Report the smallest counterexample and the limits of each check.
- Inspect the individual changes behind #46, #47 and #48 in a separate fresh context. Replay findings against the proposed corrections.
- Check each distinct product revision in a clean worktree. Separate early results from the final suite.

## F01 · Final submission

Owner direction, translated and shortened. Proceed with F01 using GPT-6.3-Astra Ultra. The [submission brief](../CHALLENGE_BRIEF.md#9-final-check-before-i-submit) calls for a strict score, public checks, a short evidence pack, two summaries and a two-minute demonstration ending in rejection of an edited certificate. Leave personal fields and submission to the owner.

Two fresh Codex contexts reviewed the same [frozen product](https://github.com/NhatThai2109/gaptrace/commit/49c12568eeb0c11d6b4a185decb30f491d768ce8). One scored five criteria and identified low-cost fixes. The other compared the model and capability claims with the recorded artifacts. Neither edited the repository.
