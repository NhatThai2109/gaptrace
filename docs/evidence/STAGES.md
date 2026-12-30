# Stage record

## 1. Understand · 27 December 2026

**Goal.** Find discrepancies where a reasonable shortcut leads a reviewer to the wrong conclusion.

**Owner direction.** The owner requested [research-based examples](PROMPTS.md) and revised the [Codex model policy](DECISIONS.md). No personal incident or time saving is claimed.

**Work.** Codex preserved the supplied brief, checked official configuration guidance and reviewed overlapping tools. The lead wrote three synthetic examples and expected ledgers. Two read-only scouts returned research and configuration findings. QA ran a reproducible arithmetic check and the lead repeated it. The evidence clerk drafted four records. See the [run log](MODEL_LOG.md).

| Commit | Artifact |
|---|---|
| [ecb240b](https://github.com/NhatThai2109/gaptrace/commit/ecb240b554fdf7dd62c1b5d772846bdba2966399) | [Unchanged brief](../CHALLENGE_BRIEF.md) and [bounded configuration](../../.codex/config.toml) |
| [bb1129a](https://github.com/NhatThai2109/gaptrace/commit/bb1129a3e2165dc2a7a4b45351b15414455dc5fa) | [Case research](../01-understand.md), [alternatives](../research/alternatives.md) and [arithmetic checks](CASE_CHECKS.md) |

**Gate passed.** On 27 December the owner accepted Stage 1 and authorized the public repository and first push. The [Understand PR](https://github.com/NhatThai2109/gaptrace/pull/28) is open and has not been merged.

## 2. Plan · 27 December 2026

**Goal.** Define a reviewable implementation scope, exact ledger rules, trust boundaries and evidence gates before product work.

**Owner direction.** After accepting Stage 1, the owner requested a detailed Stage 2 plan using GPT-6.3-Astra Ultra. The original brief calls for a separate challenge of the written algorithm.

**Work.** The plan sets the delivery order, architecture, release criteria, schedule and owner handoffs. Six proposed ADRs record assignment, arithmetic, local processing, determinism, governance and scope. The certificate specification and schema examples define consistency and trusted-digest checks. The 26 adversarial cases include balanced reassignment and other counterexamples reproduced by the independent challenge. The checks cover planning artifacts only. No verifier or product code was written.

| Commit | Artifact |
|---|---|
| [334395c](https://github.com/NhatThai2109/gaptrace/commit/334395cb1963efd1ea8e5d3798f63655d7da021a) | [Certificate specification](../certificate-spec.md), [schema](../../schemas/certificate-v1.schema.json) and [sample vectors](../../fixtures/certificate/) |
| [de9914f](https://github.com/NhatThai2109/gaptrace/commit/de9914f5830a94754b747e793649ca2f53628aa6) | [Stage 2 plan](../02-plan.md), [six proposed ADRs](../adr/) and [adversarial cases](../adversarial-cases.md) |

The [Plan PR](https://github.com/NhatThai2109/gaptrace/pull/29) is open and has not been merged. **Gate passed.** The owner approved the written scope and requested the start of Build. Automatic role loading and the effective lead model remain unverified. See [status](STATUS.md) for the current gate.

## 3. Build · Started 27 December 2026

**Goal.** Build a shared, reviewable reconciliation engine and both delivery surfaces. The owner requested GPT-6.3-Astra High and approved read-only CI for PRs and pushes to main. Website deployment is excluded.

**B01.** The [workspace commit](https://github.com/NhatThai2109/gaptrace/commit/c7698837c046f01d7c6a0e659ae9f261d480b56b) establishes the compiler profiles, shared package, two host entry points and CI. A clean worktree was used for the [recorded checks](B01.md). [PR #30](https://github.com/NhatThai2109/gaptrace/pull/30) is for the owner to merge after the planning PR.

**B02.** The owner requested exact amounts and continuation with the same model choices after an interruption. [PR #31](https://github.com/NhatThai2109/gaptrace/pull/31) adds scaled BigInt parsing and column-level format decisions. The [test record](B02.md) links the initial failures, implementation and four review regressions.

**P02 · Plan amendment during Build.** The owner approved the [promotion claim walkthrough](../promotion-claims.md). [PR #33](https://github.com/NhatThai2109/gaptrace/pull/33) maps the existing offset data to a distributor import and connects the demonstration to the worksheet, Tier 1, evaluation and documentation issues. [Checks](PLAN_CHECKS.md#p02-amendment) cover arithmetic and the current workspace. The walkthrough has yet to be built or timed.

**B03.** The owner requested the reader on issue #5. [PR #34](https://github.com/NhatThai2109/gaptrace/pull/34) preserves source bytes, raw keys and logical record numbers through column preparation. The [evidence](B03.md) includes independent seeded inputs, a read-only review, six regression cases and a clean workspace run.

**B04.** [PR #35](https://github.com/NhatThai2109/gaptrace/pull/35) adds a complete raw-key partition and warnings for repeated keys and hidden offsets. The [test record](B04.md) separates the current grouped findings from future individual copy detection, and documents the review failure and fix.

**B05.** With separate owner approval, [PR #36](https://github.com/NhatThai2109/gaptrace/pull/36) provides the [first public comparison](https://nhatthai2109.github.io/gaptrace/). A signed-out Chrome session reproduced all six source references, including a second comparison from local files while offline. See [B05 checks and limitations](B05.md).

**B06.** [PR #37](https://github.com/NhatThai2109/gaptrace/pull/37) adds individual copy evidence and explicit grouping and normalization options. [The local worksheet](B06.md) distinguishes supported surplus from ambiguous keys, including changes in grouped gross when switching back to raw keys. Pages remains at B05.

**B07.** [PR #38](https://github.com/NhatThai2109/gaptrace/pull/38) adds [exact sign observations](B07.md) and records the [controlled comparison](MODEL_COMPARISON.md). Both settings passed all 23 detector tests on the first edit. A clean checkout passed 149 tests.

**B08.** [PR #39](https://github.com/NhatThai2109/gaptrace/pull/39) adds [constant factors and possible rounding](B08.md). A controlled tolerance change preserves all posting deltas. The independent cases and the finite three-pair sweep supplement the 169 passing tests. [Repository skills](CAPABILITIES.md) capture the recurring detector and evidence workflows.

**B09.** [PR #40](https://github.com/NhatThai2109/gaptrace/pull/40) covers [confirmed windows, exact shifts and absent categories](B09.md). The second claim import keeps 22 located and zero explained when two explanations compete. A clean checkout passed 187 tests.

**B10.** [PR #41](https://github.com/NhatThai2109/gaptrace/pull/41) adds the [worksheet and text alternative](B10.md). All six synthetic references are reachable by keyboard. The clean run passed 200 tests, including 29 Chrome cases. B05 was still live at B10.

**B11.** [PR #42](https://github.com/NhatThai2109/gaptrace/pull/42) adds [local reports and CLI parity](B11.md). The final clean run passed 220 tests. A mixed CSV and TSV comparison produced identical Markdown, CSV and JSON files in both hosts. Pages still served B05 at B11.

**B12.** [PR #43](https://github.com/NhatThai2109/gaptrace/pull/43) adds the [Tier 1 replay](B12.md). The owner approved a Pages update after testing. The clean run passed 221 tests. A signed-out browser reached all six sample rows by keyboard, and 18 downloads from the published build matched the CLI byte for byte.

**B13.** [PR #44](https://github.com/NhatThai2109/gaptrace/pull/44) adds [local certificate issuance](B13.md). All 236 clean tests passed. Three generated certificates matched their fixtures in both hosts. A balanced equal-amount reassignment demonstrates the need for an independently retained digest. B12 remained live at that milestone.

**B14.** [PR #45](https://github.com/NhatThai2109/gaptrace/pull/45) adds the [independent checker and browser drop targets](B14.md). All 312 clean tests passed. The verifier accepted newly issued certificates, including a mixed CSV/TSV sample kept outside its handoff, and rejected altered files, references and amounts. A balanced reassignment required a trusted digest for detection.

**B15.** [PR #46](https://github.com/NhatThai2109/gaptrace/pull/46) adds a [closed YAML contract, four policy exits and expiring exceptions](B15.md). All 403 clean tests passed. The promotion batch failed on gross despite a verified certificate. The local Action blocked exit 2 until explicitly allowed.

**B16.** [PR #47](https://github.com/NhatThai2109/gaptrace/pull/47) adds [repair simulation](B16.md) with a predicted gap and a fresh rerun. The TradePulse duplicate removal widened net from 0 to −125 while gross fell from 250 to 125. All 422 clean tests passed. Previews leave the original ledger and certificate intact.

**B17.** The owner requested column masking and authorized the public update after tests. [PR #48](https://github.com/NhatThai2109/gaptrace/pull/48) links [the live checks](B17.md), the two corrected privacy findings and the independent verification results. The clean check passed 434 tests. The public worksheet produced 22 downloads identical to CLI output. The independent checker accepted a fresh certificate with its retained digest and rejected an altered amount and repeated assignment without a digest.

**Build accepted.** On 30 December the owner gave GO for T01. All planned Tier 1 and Tier 2 capabilities have evidence. [Tier 3 remains outside the release](../adr/006-scope.md). Merge decisions remain separate.

## 4. Test · started 30 December 2026

**T01.** The owner requested GPT-6.3-Astra xHigh for the task. [PR #49](https://github.com/NhatThai2109/gaptrace/pull/49) adds regressions and exercises the six properties. Both certificate checkers returned the expected verdicts on 2,000 original pairs and their variants. [Clean and CI checks](T01.md) passed 443 tests. The [browser measurement](../04-test.md#browser-timings) reached a warm median of 534.9 ms for 100,000 rows per file. [Agent roles](MODEL_LOG.md#test-t01--30-december-2026) and [early failures](T01.md#test-history) explain the corrections.

**T02.** The owner requested GPT-6.3-Astra xHigh and chose to run the human comparison later. [PR #50](https://github.com/NhatThai2109/gaptrace/pull/50) pins [GapBench](../../bench/gapbench/README.md), the baseline, [published retail revisions](../../bench/ons/README.md) and [the offline timing sheet](../../bench/trial/README.md). The [test record](T02.md) separates the 454 clean tests from the 1,848 synthetic comparisons. On holdout, the seven patterns achieved 72.14% row precision and 71.96% row recall. Amount recall was 42.02%. In the misleading family all 1,032 explanations were wrong. The [additional worksheet filter check](../../bench/gapbench/README.md#what-the-worksheet-shows) measured 89.99% row precision when matched entries with warnings are included.

The owner accepted [Test](../04-test.md#test-decision) with GO for R01. No user outcomes were measured.

## 5. Review

**R01.** A fresh engineering and controller review, a separate [ledger sweep](../05-review.md#reproduce-the-review) and three local PR reviews produced [eight corrections](../05-review.md#findings-and-outcomes). The owner authorized three hosted requests. The [record](R01.md) distinguishes those requests from observed reviews and model answers from owner responses. The owner accepted Review with GO for D01.

## 6. Document

**D01.** The owner asked for Stage 6 and separately authorized GitHub private vulnerability reporting. Codex wrote the [judge walkthrough](../../README.md), guides, private reporting procedure and [repeatable proof](https://github.com/NhatThai2109/gaptrace/commit/1efd25a433271d1e0c1b0bd7ef51685122b02a0b). It corrected stale version and policy claims, checked public setup in two independent clones and [timed the six demo segments](D01.md#timed-rehearsal). The full path worked locally. Human presentation time and user outcomes remain unknown. The owner accepted [Document](https://github.com/NhatThai2109/gaptrace/pull/52) with GO for S01.

## 7. Ship

**S01.** The owner approved the tested release, Pages, CodeQL and signed provenance. Codex packaged the CLI, web files and separate verifier, challenged the frozen examples and dependency inventory, and rehearsed recovery from a new deployment tree. The [evidence](S01.md) separates the rehearsal from the [publication record](https://github.com/NhatThai2109/gaptrace/issues/24). The [signing workflow](../../.github/workflows/s01-provenance.yml) cannot publish a release or write to the repository.

**Published.** [v1.0.0](https://github.com/NhatThai2109/gaptrace/releases/tag/v1.0.0) and [Pages](https://nhatthai2109.github.io/gaptrace/) passed the [signed-out checks](S01.md#published-release). The [tagged source](https://github.com/NhatThai2109/gaptrace/commit/15a8ecf8ab119527bc114a0797dee54219cbe271) excludes only the subsequent publication evidence on [PR #53](https://github.com/NhatThai2109/gaptrace/pull/53). The owner controls merges and accepted Ship with GO for A01.

## 8. Automate

**A01.** The owner accepted Ship and approved a controlled regression, nightly monitoring, trial packaging, an exact v1.0.0 rebuild and a read-only dependency report. [The drill](A01.md) lost 288 holdout rounding hits. The bot opened [DEMO #54](https://github.com/NhatThai2109/gaptrace/issues/54). The lead reverted the change and closed the issue after both checks recovered. The [hosted runs](a01/runs.json) include the live deployment and public replay. Timer activation awaits merge. The owner approved A02 and retains all merge decisions.

**A02.** The owner authorized a required status check on the demonstration base alone. The [public Action](A02.md) compared equal-total submissions under one policy. The passing and blocked PRs remain unmerged. The [maintenance prompt](../weekly-maintenance.md) was rehearsed manually. The owner creates any recurring task. **Gate passed.** The owner accepted Automate by giving GO for [F01](https://github.com/NhatThai2109/gaptrace/issues/27). [PR #58](https://github.com/NhatThai2109/gaptrace/pull/58) passed [CI](https://github.com/NhatThai2109/gaptrace/actions/runs/52703552097). The owner retains the merge decision.

## Submission handoff · 30 December 2026

The owner gave GO for [F01](https://github.com/NhatThai2109/gaptrace/issues/27) after Automate. The lead froze features, requested two read-only audits and followed the public setup with credentials disabled. [The evidence pack](evidence-pack.pdf) traces all eight stages, the model comparison and the two policy decisions. [Paste-ready answers](../SUBMISSION.md), a [two-minute demo script](../demo-2min.md) and the [audit](F01.md) cover the final check. Later form questions remain unconfirmed. Owner review and submission are pending. No merge, release or settings change was part of this handoff.
