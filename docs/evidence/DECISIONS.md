# Decision log

## 27 December 2026 · Evidence for the problem

The owner asked for difficult public examples when personal cases were unavailable. We replaced the planned interview anecdotes with [source-linked failure modes and synthetic cases](../01-understand.md). Personal investigation time, savings and the owner's usual spreadsheet workflow remain unknown. An actual timed trial requires fresh cases.

## 27 December 2026 · Codex in Orca

The owner confirmed Codex in Orca and requested Codex only. The exact integration type is unknown. The owner's screenshot shows GPT-6.3-Astra selected with Ultra. A picker selection is evidence of an option, with no guarantee about a particular execution.

| Work | Requested setting | Reason or open point |
|---|---|---|
| Stage 2 planning | GPT-6.3-Astra · Ultra | The owner requested extra effort when choosing scope and evaluating competing designs. |
| Architecture, algorithms, review and programming | GPT-6.3-Astra · High | The owner raised effort for decisions that affect correctness and chose the same model for implementation. Use High for dedicated sessions. |
| Test runs | GPT-6.1-Sol · High | The owner chose the model. We retained the QA role's prior High effort as a working assumption. |
| Read-only research and evidence | GPT-6.2-Sol · Medium and GPT-6-Luna · High, respectively | Keep the original roles for bounded lookups and clerical work. |

The [original defaults](../CHALLENGE_BRIEF.md) remain in the preserved brief. The new choices govern routine work. Revisit the comparison pair and independent verifier model before Build so the experiments stay meaningful and within budget. The lead cannot change the owner's selection.

## 27 December 2026 · Subagent count

The [official reference](https://learn.chatgpt.com/docs/agent-configuration/subagents.md#global-settings) counts spawned threads separately from the primary. The [project setting](../../.codex/config.toml) is therefore 2 to enforce the intended limit of a lead and two concurrent helpers. The brief's example used 3. The [model reference](https://learn.chatgpt.com/docs/models.md) and available session model list were checked before delegating. Automatic loading by Orca remains unverified.

## Initial finding · Product name

An unrelated [PyPI project](https://pypi.org/project/gaptrace/) uses the same command. [Naming notes](../research/alternatives.md#working-name) propose TallyWitness for consideration. The later publication decision retains GapTrace.

## 27 December 2026 · Owner approval and publication

The owner accepted the three Understand outcomes and chose the public name `gaptrace`. The owner also authorized the first push and GitHub issues. The [repository](https://github.com/NhatThai2109/gaptrace), [research PR](https://github.com/NhatThai2109/gaptrace/pull/28), [planning PR](https://github.com/NhatThai2109/gaptrace/pull/29) and 27 issues are public. Retain the CLI name collision as a distribution risk. Neither merge nor further integrations follow automatically from publication.

## 27 December 2026 · Proposed safeguards

The [algorithm challenge](../adversarial-cases.md) showed that equal amounts can exchange row references while every sum still agrees. Reserve VERIFIED for comparisons with a separately trusted digest. Identify collisions before consuming any row. Block overlapping repairs and withhold a cutoff explanation until comparable windows exist. Owner approval is pending.

Use the owner's programming choice of Astra High for the future verifier in its own isolated session. The original model comparison remains a proposed exception for one measured task. Confirm the pair before running it.

## 27 December 2026 · Build starts with CI only

The owner approved Stage 2 and the start of Stage 3 using Astra High. Permission covers the [read-only CI workflow](../../.github/workflows/ci.yml) for pull requests and pushes to main. Website deployment is still withheld. Keep the worksheet, React components and browser checks for the interactive milestone. B01 builds the browser worker and CLI from one strict engine package without adding a placeholder site.

## 27 December 2026 · Decimal ambiguity

B02 considers two formats equivalent only if every amount and the final shared scale agree. Equal totals by themselves cannot resolve ambiguity. A fixed scale cannot silently convert excess fractional precision into a thousands separator. The [parser decision](../adr/002-exact-arithmetic.md) and [regression record](B02.md) explain why a zero can be resolved when the other column independently requires enough precision.

## 27 December 2026 · TradePulse walkthrough

The owner approved [P02](https://github.com/NhatThai2109/gaptrace/issues/32) during Build. Retain GapTrace and use the [promotion claim case](../promotion-claims.md) to show why a reviewer would hold a batch with equal totals. An import comparison uses the existing two-file contract. A stock transfer would require batch inventory, expiry, demand, authorization and an external write. Defer that separate application until after the challenge.

Keep the same source bytes, general engine, milestones and freeze. Sample labels belong in the walkthrough and worksheet sample only. When time is short, drop the business framing before cutting the generic offset example. No deployment, external integration, payment approval or implementation work follows from this decision.

## 27 December 2026 · B03 input boundary

The [shared host adapter](../../apps/shared/input.ts) accepts bytes or a string with an explicit comma or tab delimiter. Copy file bytes and encode pasted text exactly once. Reject unpaired surrogates before encoding. Keep the original BOM and line endings in the byte snapshot for future hashing. Only the [engine scanner](../../packages/engine/src/table.ts) consumes a leading BOM. Its host-supplied UTF-8 decoder must be fatal and preserve embedded BOMs. This keeps platform APIs out of the engine.

The scanner counts unescaped field bytes and logical records using the [table grammar](../certificate-spec.md#4-tables-and-amounts). Header diagnostics use row 0. Data records and columns start at 1. A structural error stops that source before any partial table escapes. Quoted control characters and formula-like text stay inert data. Export escaping remains a separate task.

[Suggestions](../../packages/engine/src/suggestions.ts) are advisory. They use per-cell syntax and cannot settle a column's decimal convention. Leave equally ranked choices open. If a named ID or amount column is unusable, avoid substituting unrelated notes or quantities. Use [confirmed positions](../../packages/engine/src/mapping.ts) for every run. Keep a row with an invalid key in its original position when passing measures to B02. Return issues without totals and require correction. Key text is never trimmed for matching.

## 27 December 2026 · B04 raw-key ledger

The owner requested GPT-6.3-Astra xHigh for B04. This applies to this issue. Keep the test runner at GPT-6.1-Sol High. The [run log](MODEL_LOG.md) records which settings could be observed.

Use the [B04 assignment rules](../adr/001-assignment.md#b04--exact-raw-keys) until B06 adds evidence for individual copies. A repeated key is one unresolved group even when every amount offsets. Count every row, including credits and zeros. Expose the warning and keep the grouped gross separate from any item-level claim. Reusing the B03 mapping guard and exact parser prevents stale measure selections from silently producing a complete ledger.

## 27 December 2026 · B05 local processing and publication

The owner requested GPT-6.3-Astra xHigh for [B05](B05.md) and separately approved enabling GitHub Pages for this static comparison from the gh-pages branch, including a signed-out smoke test. This supersedes the earlier deployment hold for B05 only. Keep PR checks read-only and leave merges to the owner. Further integrations, releases, costs and secrets still require approval.

The first worksheet compares one raw key and one amount on each side. Require confirmation for user files, including number-format choices when detection is ambiguous. Only the bundled synthetic example has a predetermined mapping. A repeated key can occur in identical files. Keep the group unresolved and avoid asserting that rows differ solely because their key repeats. Preserve hidden characters for matching and escape them in key labels.

## 28 December 2026 · B06 identity

The owner requested GPT-6.3-Astra xHigh and a retry with the same model choices. The two independently scoped helpers used that setting for fixtures and ledger review. The QA role retained GPT-6.1-Sol High. Lead settings are unverified. See the [model log](MODEL_LOG.md).

Use [posting mode](../adr/001-assignment.md#b06--posting-and-aggregate-assignment) for the claim example. Aggregation is a deliberate choice for legitimate multiple lines under one key. A zero gross can still have repeated-key warnings, unresolved groups or one-sided zero records. Keep the original key text as the default. Show selected transformations, affected rows and collisions before comparison. A raw-key warning about a potential NFC merge cannot change membership.

The owner authorized publication of B05 separately. B06 is being reviewed on a feature branch. No publication, automatic update, sign rule or measured model trial was requested in this step.

## 28 December 2026 · B07 sign rule and model trial

The owner gave GO for B07 following the proposed GPT-6.3-Astra Medium and GPT-6.2-Sol High comparison. The instruction to continue with the same models arrived after both first edits were recorded. Preserve those observations. The designated QA runner remains GPT-6.1-Sol High. See the [trial results](MODEL_COMPARISON.md) and [model log](MODEL_LOG.md).

Retain the Astra edit for its compact eligibility guard. This small comparison gives no basis for changing the ordinary model choices. Use the [sign rule](../adr/001-assignment.md#b07--opposite-signs) for individual postings only. Selecting totals explicitly withholds the posting-level explanation, even for a key with one row per source. A sign pattern says nothing about which side to change. Keep the published B05 snapshot and leave merges to the owner.

## 28 December 2026 · B08 evidence thresholds

The owner gave GO for [B08](B08.md). Match a single ratio across every comparable posting before considering any tolerance. Keep weak uniform ratios as notes. A contradictory comparable pair vetoes the ratio for the run. Rounding can explain a nonzero change involving zero. A zero amount cannot support a factor. The [rule order and examples](../adr/001-assignment.md#b08--factor-support-and-rounding-tolerance) distinguish observed patterns from causes requiring outside confirmation.

Use the contract money grammar for tolerance, independent of source format. It defaults to zero. Keep posting rules off in totals mode to avoid drawing conclusions about individual records from sums. The worksheet retains the draft threshold when switching back to postings. No policy exception or repair follows.

After the B07 detector and several manual evidence updates, the lead consulted the [official index](https://learn.chatgpt.com/llms.txt) and [skill documentation](https://learn.chatgpt.com/docs/build-skills.md). Created two [repository skills](../../.agents/skills/) with the skill creator and used them manually for B08. Both passed the bundled validator using the existing planning environment after system Python lacked PyYAML. No new dependencies, installed integrations or automatic discovery claims.

## 28 December 2026 · B09 time and category signals

The owner gave GO for [issue #11](https://github.com/NhatThai2109/gaptrace/issues/11). Keep both extra mappings off on first use. Supplying two windows declares the same event basis. A start belongs to its period and an end does not. One late unmatched arrival inside the overlap blocks a global cutoff. Use exact signed nanoseconds for shifts and keep amounts on their existing primaries.

Require a unique matched control for category support. Compare all records before deciding. When a full absence pattern and a supported cutoff cover the same entry, show both notes and leave the entry located only. The [Retail example](B09.md#two-plausible-explanations) shows why changing the available evidence changes the reported explanation. The [decision details](../adr/001-assignment.md#b09--event-time-and-absent-categories) include the supported timestamp subset and remaining ambiguity. No automatic deployment or change to the B05 publication.

## 28 December 2026 · B10 worksheet

Group each primary entry once across the whole ledger before applying a view filter. Preserve the absolute contribution of each entry even when a group nets to zero. A supporting copy reference adds no extra row. The fixed order of rows in the waterfall is for reading balances. The worksheet lists [assignment precedence](../adr/001-assignment.md#evidence-rules-and-precedence) separately. Coverage uses grouped gross. Display N/A when the denominator is zero and reserve 100% for complete coverage.

Keep exact values and named controls in one table with a common graphic scale. On small screens the cells stack with their labels. Retire old page and row requests on a new selection. Move focus to the first evidence record when a page changes and restore it to the key when the dialog closes. See the [reproduced failures and fixes](B10.md#test-history). The [public site](https://nhatthai2109.github.io/gaptrace/) stays on B05.

## 29 December 2026 · B11 reports and CLI behavior

Expose the same local ledger through a [shared renderer](../../packages/reports/src/index.ts). Use the resolved number format and mapping in both hosts. The sample now uses the same automatic format selection as an ordinary import of the two unambiguous files. Retain exact integer strings for money in JSON. Keep raw keys out of that format. Require explicit downloads or new output files for Markdown and CSV because they include original keys. [Encoding and privacy limits](../adr/003-local-processing.md#b11--reports-and-local-files) apply to both hosts.

The B11 report command exits 0 when it produces a report, including a valid comparison with unresolved groups. Invalid input or arguments return 3. No policy is evaluated. The [future policy exits](../adr/005-governance.md) apply to a separate gate. Keep the executable local to the workspace pending the distribution name decision. [Test history](B11.md#test-history) includes the corrected timestamp labels and mobile focus regression. Publication remains at B05.

## 29 December 2026 · B12 publication and scope

The owner approved one update of the existing static site after successful testing. Publish only the web output of a clean checkout once the local suite and PR check pass. Keep the CI workflow read-only. Use the [same synthetic replay](../../scripts/tier1.mjs) locally and on Pages. Check the delivered files against the build before entering any data. A public run requires an explicit command so a stale deployment cannot block ordinary development.

The [observations](B12.md) establish agreement between the browser and CLI, which share an engine and renderer. Independent verification, policy and repair remain Tier 2 work. Further publication, releases and merges remain with the owner.

## 29 December 2026 · B13 issuance

Keep one accepted byte snapshot per side with the parsed table. Send only a completed comparison to the [certificate projection](../../packages/reports/src/certificate.ts). Use the local Web Crypto implementation of SHA-256 in Node and the worker. Keep the engine free of host APIs. Close the output shape by construction and use pinned Ajv only in tests to check the [schema](../../schemas/certificate-v1.schema.json).

Expose certificate export as its own CLI format with an explicit new file or through a separate section of the local download dialog. Bind optional contract bytes without reading settings from them. Keep the numeric profile actually used for the run. Do not infer policy success or trust from issuance. The [new mixed fixture](../../fixtures/certificate/v1/mixed/) stays outside the [existing handoff](PLAN_CHECKS.md#clean-room-handoff). The owner controls the next stage decision and further publication.

## 29 December 2026 · B14 verification

The [standalone Python checker](../../verifier/gaptrace_verify.py) was built from the isolated handoff. Keep its runtime free of product dependencies. A new CLI session in the same isolated directory corrected direct execution after the original launcher worked only through a shell or Python. The reviewed checker module remained byte-identical. Keep the launcher executable in Git and exercise it with argument lists and spaces in paths.

The [browser check](../../apps/web/src/verify.ts) reuses strict table and amount readers and checks the proposed partition directly. Do not invoke the matcher or imply independence from the TypeScript parser. A trusted digest is a reviewer input. Never extract it from neighboring files. An unanchored success is CONSISTENT, even if the bytes happen to match a known public specimen. An internally valid assignment can change gross movement while preserving net.

The [specification](../certificate-spec.md#2-invocation-and-outcome) reserves ERROR for resource limits and invocation errors. Apply it to actual table bounds, JSON depth and malformed expected digests. Incorrect declared values and well-formed digest mismatches are INVALID. The web and Python paths reject altered evidence even when failure reason precedence differs. See [B14](B14.md) for measured coverage and limits.

## 29 December 2026 · B15 policy

The owner approved issue #17 and requested GPT-6.3-Astra xHigh. [Model records](MODEL_LOG.md#build-b15--29-december-2026) distinguish helper settings and unknown lead execution metadata.

Keep the [schema](../../schemas/contract-v1.schema.json) fixed and compile it in the CLI with Ajv 8.21.0. Lock YAML 2.9.1 for document parsing. Check stream characters before parsing, retain errors for multiple documents and normalize line endings in the parser view. Only original bytes feed hashes. The engine receives typed rules, confirmed inputs and a supplied decision date. Rebuild the ledger and evaluate gross and count limits on unapproved differences. Keep every difference in the certificate. [The replay](B15.md) shows the same batch failing policy and verifying independently.

Use [ADR 005](../adr/005-governance.md) for inclusive expiry, one-entry approvals and outcome precedence. Preserve `run --contract` as a byte binding. Use `check` for decisions. Require explicit caller permission to accept `PASS_WITH_EXCEPTIONS` through the prepared Action. The [Git review procedure](../policy.md#review-through-git) treats actor identity, approval and the UTC date as external controls. The existing PR checks include local Action tests. GitHub reported the base branch as unprotected. B15 enabled no integration, publication or enforcement setting.

## 30 December 2026 · B16 repair simulation

The owner approved [issue #18](https://github.com/NhatThai2109/gaptrace/issues/18) on December 29 and requested GPT-6.3-Astra xHigh. [Model settings](MODEL_LOG.md#build-b16--30-december-2026) identify the scoped helpers. The implementation and checks continued after midnight.

Use [one copy direction per plan](../adr/001-assignment.md#repairs-and-invariants). B opens first for the TradePulse staging example. The reviewer can switch to A. No edit is preselected. A proposal references its original side, logical row and ledger entry. A retained matched posting always remains available for each surplus removal. Convert using the supported reduced ratio in the required direction and reject a fractional minor unit. No correction can rely on an absent row.

Separate prediction from replay. [The engine](../../packages/engine/src/repairs.ts) snapshots the effective comparison settings, totals the signed changes and exposes a rerun bound to that selection. Require the fresh gap and both side totals to agree. Report measured gross and remaining differences from the rerun. A correct prediction gives no authority to change a source. [The worksheet](../repairs.md) presents read-only SQL examples, retires stale plans and continues to issue the original evidence. The CLI retains its existing commands. The owner has authorized no new publication for B16.

## 30 December 2026 · B17 disclosure controls

The owner approved [B17](https://github.com/NhatThai2109/gaptrace/issues/19), requested GPT-6.3-Astra xHigh and authorized a GitHub Pages update after testing. [The publication record](B17.md#published-revision) identifies the source, CI run and static build. The owner retains the Build decision, PR merges and release authority.

The lead chose [linked masks](../adr/003-local-processing.md#b17--output-masking). Hide both mapped counterparts and any matching column names. Keep the original arithmetic and verification inputs. A hidden measure leaves only counts in the worksheet and stops the CLI financial outputs, including the policy report. Suppress downloads of source text whenever masking is active. Preserve the selection when returning to files. The independent review prompted a dedicated preview reply channel and a stale-request test.

Retain all Tier 1 and Tier 2 commitments in the [plan](../02-plan.md#tier-2--implement-in-order). Keep [Tier 3 deferred](../adr/006-scope.md) to protect the review period. Do not infer the remaining allowance or permission to begin Stage 4 from passing tests.

## 30 December 2026 · T01 validation

The owner's GO for [T01](https://github.com/NhatThai2109/gaptrace/issues/20) accepted the Build gate and requested GPT-6.3-Astra xHigh for this task. Retain the standing QA choice. [Dispatch record](MODEL_LOG.md#test-t01--30-december-2026). The owner retains merge authority. T01 has no publication step.

Keep the [cross-check](../../tests/crosscheck.test.ts) deterministic in PR CI. Validate each implementation against explicit outcomes. Include balanced per-entry edits to catch checkers that verify totals alone. Preserve the independent Python implementation. The harness calls its existing function with paths and arguments. CLI process coverage is separate.

Keep [timing](../04-test.md#browser-timings) opt-in on the owner's laptop. Include file reads, the automatic key preview, worker transfers and the first result page. Count locally created worker scripts separately from network requests. Record machine, raw samples, limitations and [instrumentation failures](T01.md#test-history). Reserve holdout seeds, external data and user timing for [T02](https://github.com/NhatThai2109/gaptrace/issues/21).

## 30 December 2026 · T02 GapBench and owner trial

The owner approved [T02](https://github.com/NhatThai2109/gaptrace/issues/21) and requested GPT-6.3-Astra xHigh. The existing QA role uses GPT-6.1-Sol High. The owner explicitly chose to run the [human exercise](../../bench/trial/README.md) later. Keep both timed tasks and a voluntary script available. Record no participant results until they exist and the participant consents.

Freeze labels and partitions [before comparison](https://github.com/NhatThai2109/gaptrace/commit/605bbf9a860f557cc5d92975621515d879e81137). Separate a correct review flag from an exact explanation. Credit the raw key screen on both discrepancies in the demo outside the holdout. Give zero amounts row weight and display undefined ratios as unavailable. Publish the complete first result, including the [negative family](../../bench/gapbench/README.md#holdout-results). The audit exposed serial-order information. Preserve the original corpus and record an [additional ID replacement test](../../tests/gapbench.test.ts) separately. Use new holdout instances for later tuning claims. After an automated walkthrough, document the [wider warning filter](../../bench/gapbench/README.md#what-the-worksheet-shows) separately. This is a supplemental analysis of the existing data.

Use two vintage columns published together by [ONS](../../bench/ons/README.md) for a separate replay. Keep percentages in their original units and exclude the example from cause scoring. No remote data download in CI. The standing read-only CI runs the frozen synthetic results and the offline trial test. Nightly automation, external review requests and deployments were outside T02.

## 30 December 2026 · R01 review

The owner accepted Test with GO for [Review](../05-review.md) and requested GPT-6.3-Astra xHigh. The lead retained context and assigned fresh Codex contexts with no inherited chat to the engineering and controller passes, the invariant challenge and the separate PR comparisons. The owner confirmed an existing connection and approved three hosted requests. Keep evidence of requests separate from returned findings. No setup change, automatic trigger, publication or merge was authorized.

Correct false policy passes before reviewing the controller labels. The period rule must consider non-unique one-sided rows even after earlier assignment. Keep warned matches visible, including after a repair. Preserve the distinction between a supported pattern and the source owner's decision. Keep the original T02 scores and deferred trial intact. The owner requested sample answers to the five questions. No independent answers were assessed.

## 30 December 2026 · D01 documentation

The owner accepted Review with GO for [D01](D01.md) and requested GPT-6.3-Astra xHigh. The owner separately authorized private vulnerability reporting for this repository. The lead enabled it and checked the setting and the signed-out redirect. Keep reports synthetic and private. No publication or merge approval followed from that setting.

Use [a short walkthrough](../../README.md#the-60-second-walkthrough) for the decision and keep the [command reference](../reference.md) accessible separately. Preserve the frozen verifier specification and put operating instructions in a [companion guide](../certificate-guide.md). Time setup and scripted interaction separately. The presentation slots are targets. The owner deferred the human trial. Leave the valid second-sale counterexample visible alongside a separate corrected cutoff error.

## 30 December 2026 · S01 release

The owner accepted D01 with GO for [S01](S01.md) and requested GPT-6.3-Astra xHigh. The owner separately approved a v1.0.0 tag, GitHub Release and Pages update from the tested S01 revision after CI and recovery checks. Approval covers the default free CodeQL setup and signing in GitHub Actions with a public transparency record. The owner retains merge decisions. Nightly jobs, automatic deployment, automatic publication and dependency updates remain separate tasks.

Retain GapTrace as the product name. Avoid the [existing executable collision](../research/alternatives.md#working-name) by distributing `gaptrace.mjs` for explicit local invocation with Node. Keep the independently built verifier separate. Preserve the original engine version inside the frozen certificate examples. Use the product version, source commit and attested asset digests for release identity. Test rollback without disrupting the live site.

## 30 December 2026 · A01 automation

The owner accepted Ship with GO for [A01](A01.md), requested GPT-6.3-Astra xHigh and approved free nightly comparisons, a separate issue writer, one labelled synthetic drill and its closure after recovery. Use an exact reviewed snapshot for both GapBench splits and the T01 per-host oracle. Keep execution errors visible as failed runs. Only changed measurements or a named verdict mismatch produce a drift signal. Deduplicate open alerts by bot and title. Retain human review of baseline changes and issue closure.

The owner approved a read-only dependency report, automated packaging and rebuilding only the existing v1.0.0 Pages source. Choose 02:17 daily and Monday 02:43 Vietnam time for the two [schedules](../automation.md). Pin the checksum manifest, web ZIP and deployment source. The Pages build request uses the configured branch. Check the branch before and after and avoid concurrent source changes. Production pushes can package without deploying. No permission to publish a new release, change dependency pins or merge PRs was granted.

## 30 December 2026 · A02 policy demonstration

The owner approved A02 and separately authorized a retained, free [required check](https://github.com/NhatThai2109/gaptrace/rules/30872011) for `automate/a02-demo-base` alone. Require the GitHub Actions app and the exact job name. Keep both [DEMO PRs](A02.md) open and unmerged. Do not change the default branch or enable bypasses. Use the public Action at the existing v1.0.0 commit. No new release or Marketplace listing is needed to consume it by SHA.

Hold A, the contract, amounts and workflow constant. Change a single event ID between the two candidates so that a zero net conceals a duplicate pattern and a missing reference. Verify the exact file diff and check outcomes as well as GitHub's merge decision. The controlled demonstration cannot establish independent reviewer approval or prevent every possible change to a PR's workflow.

The owner creates any [weekly task](../weekly-maintenance.md). Suggest Monday at 09:00 Vietnam time after the proposed dependency report. Use a manual read-only rehearsal and keep reports private. An unavailable alert source remains unknown. No new security integration, schedule, secret or cost was authorized.

## 30 December 2026 · F01 submission freeze

The owner accepted Automate with GO for [F01](https://github.com/NhatThai2109/gaptrace/issues/27) and requested GPT-6.3-Astra Ultra. Freeze the product now. Keep the public [v1.0.0 release](S01.md#published-release) distinct from the [later automation](A02.md). The default branch still lacks the implementation. Link the full source by commit alongside the repository root. Keep the two demonstration PRs separate from the owner's merge sequence.

Use the workshop rule of one calendar month for planning. Aim to submit by 26 January and keep 27 January for contingencies. The form's closing time and remaining questions are unknown. The owner enters personal fields and submits. The deferred [human trial](../../bench/trial/README.md) remains unmeasured.
