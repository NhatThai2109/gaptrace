# Project status

**Build · Stage 3 of 8 · B06 ready for review. B05 remains live. The owner controls PR merges.**

| Milestone | Local date or status |
|---|---|
| Workshop and project start | 27 December 2026 |
| Calculated submission date | 27 January 2027, one calendar month after the workshop |
| Time remaining | 30 calendar days as of 28 December 2026 in Asia/Ho_Chi_Minh. Form closing time unknown. |
| Delivery targets | First live comparison on Dec 27, Jan 10 Tier 1, Jan 17 Tier 2, Jan 21 approved release, Jan 22 automation |
| Feature freeze | Jan 23–26 for review, evidence and submission. Target submission on Jan 26. |
| Remaining Codex allowance | Unknown. No usage estimates. |

## What changed

- The owner accepted the [plan](../02-plan.md) with GO and requested Astra High for Build. The owner approved read-only GitHub Actions checks on PRs and main, then separately approved the static B05 publication. Further integrations, releases, costs or secrets require separate approval.
- [B01](https://github.com/NhatThai2109/gaptrace/issues/3) adds a locked TypeScript workspace, isolated engine, CLI version command, browser worker and [checks](B01.md).
- [B02](https://github.com/NhatThai2109/gaptrace/issues/4) adds exact decimal parsing, independent column formats, shared-scale sums and explicit failure diagnostics. See the [B02 test record](B02.md).
- The owner approved [P02](https://github.com/NhatThai2109/gaptrace/issues/32) after B02. The [TradePulse walkthrough](../promotion-claims.md) reuses the synthetic offset files for a promotion claim import. [Planning checks](PLAN_CHECKS.md#p02-amendment) cover the example and workspace. The data is synthetic and there is no ERP connection.
- [B03](https://github.com/NhatThai2109/gaptrace/issues/5) adds strict CSV, TSV and paste parsing, original byte snapshots, suggestions, confirmed column positions and exact row amounts. The [test record](B03.md) covers both sample files.
- [B04](https://github.com/NhatThai2109/gaptrace/issues/6) adds the [exact-key ledger](B04.md). For the claim sample it reports net 0, grouped gross 250, located 125, explained 0 and one unresolved group. Duplicate detection and optional normalization are reserved for B06.
- [B05](https://github.com/NhatThai2109/gaptrace/issues/7) publishes the [first comparison](https://nhatthai2109.github.io/gaptrace/) from the gh-pages branch. [Browser evidence](B05.md) covers synthetic and local files, a signed-out live test, recovery, cancellation and the no-network check. One exact key and one amount per side are supported. The CLI still accepts only `--version`.
- [B06](https://github.com/NhatThai2109/gaptrace/issues/8) adds posting and aggregate modes, copy evidence, reversible transformations and collision previews. The [test record](B06.md) covers net 0, gross 250, located 250 and explained 125 for the claim sample. Normalizing the item codes puts all four references into one unresolved group. This revision has not been published to Pages.
- The owner controls the merges. Review the [research PR](https://github.com/NhatThai2109/gaptrace/pull/28), [planning PR](https://github.com/NhatThai2109/gaptrace/pull/29), [workspace PR](https://github.com/NhatThai2109/gaptrace/pull/30), [amount PR](https://github.com/NhatThai2109/gaptrace/pull/31), [plan amendment](https://github.com/NhatThai2109/gaptrace/pull/33), [input PR](https://github.com/NhatThai2109/gaptrace/pull/34), [ledger PR](https://github.com/NhatThai2109/gaptrace/pull/35), [browser PR](https://github.com/NhatThai2109/gaptrace/pull/36) and [identity PR](https://github.com/NhatThai2109/gaptrace/pull/37) in that order. All target main. The branches share history, so preserve commits if possible.
- The [12-file disconnected verifier handoff](PLAN_CHECKS.md#clean-room-handoff) is for B14 only. Resolve the command name collision before distribution. Follow the [decision log](DECISIONS.md) when the original brief differs.

## Next task

On owner GO, continue with [B07 · Sign detector comparison](https://github.com/NhatThai2109/gaptrace/issues/9). Confirm the model pair and effort before the [measured comparison](MODEL_COMPARISON.md). Check ancestry and include the B06 tip if it is still pending. Freeze a common failing test suite and prompt before starting either isolated run. Preserve first-run evidence.

The Build gate still needs the remaining Tier 1 features, independent certificate verification, negative controls and documented Tier 2 cuts. Website approval covers the B05 static build. No automatic website updates or releases are configured in the repository workflow.

## Next session

Recommended lead setting in Orca is GPT-6.3-Astra xHigh. The proposed trial settings below follow section 5 of the brief and await owner confirmation.

> Continue Stage 3 Build with B07, GitHub issue #9 only. Read AGENTS.md, docs/evidence/STATUS.md and the model comparison plan. After confirming the comparison pair, run GPT-6.3-Astra Medium and GPT-6.2-Sol High on the same sign detector prompt from the same failing commit in isolated worktrees. Preserve first results, corrections, elapsed time, visible usage and diff size. Retain one implementation and explain the limits. Update evidence and open a scoped PR. Stop before B08. Speak Vietnamese and write repository files in English.
