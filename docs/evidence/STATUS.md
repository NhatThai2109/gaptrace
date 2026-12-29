# Project status

**Build · Stage 3 of 8 · B14 ready for review. [B12 remains live](https://nhatthai2109.github.io/gaptrace/). The owner controls PR merges.**

| Milestone | Local date or status |
|---|---|
| Workshop and project start | 27 December 2026 |
| Calculated submission date | 27 January 2027, one calendar month after the workshop |
| Time remaining | 29 calendar days as of 29 December 2026 in Asia/Ho_Chi_Minh. Form closing time unknown. |
| Delivery targets | First live comparison on Dec 27, Jan 10 Tier 1, Jan 17 Tier 2, Jan 21 approved release, Jan 22 automation |
| Feature freeze | Jan 23–26 for review, evidence and submission. Target submission on Jan 26. |
| Remaining Codex allowance | Unknown. No usage estimates. |

## What changed

- The owner accepted the [plan](../02-plan.md) with GO and requested Astra High for Build. The owner approved read-only GitHub Actions checks on PRs and main, then separately approved the static B05 publication and the B12 update after tests. Further integrations, releases, costs or secrets require separate approval.
- [B01](https://github.com/NhatThai2109/gaptrace/issues/3) adds a locked TypeScript workspace, isolated engine, CLI version command, browser worker and [checks](B01.md).
- [B02](https://github.com/NhatThai2109/gaptrace/issues/4) adds exact decimal parsing, independent column formats, shared-scale sums and explicit failure diagnostics. See the [B02 test record](B02.md).
- The owner approved [P02](https://github.com/NhatThai2109/gaptrace/issues/32) after B02. The [TradePulse walkthrough](../promotion-claims.md) reuses the synthetic offset files for a promotion claim import. [Planning checks](PLAN_CHECKS.md#p02-amendment) cover the example and workspace. The data is synthetic and there is no ERP connection.
- [B03](https://github.com/NhatThai2109/gaptrace/issues/5) adds strict CSV, TSV and paste parsing, original byte snapshots, suggestions, confirmed column positions and exact row amounts. The [test record](B03.md) covers both sample files.
- [B04](https://github.com/NhatThai2109/gaptrace/issues/6) adds the [exact-key ledger](B04.md). For the claim sample it reports net 0, grouped gross 250, located 125, explained 0 and one unresolved group. Duplicate detection and optional normalization are reserved for B06.
- [B05](https://github.com/NhatThai2109/gaptrace/issues/7) published the [first comparison](B05.md) from the gh-pages branch. [Browser evidence](B05.md) covers synthetic and local files, a signed-out live test, recovery, cancellation and the no-network check. One exact key and one amount per side are supported. The B05 CLI accepted only `--version`.
- [B06](https://github.com/NhatThai2109/gaptrace/issues/8) adds posting and aggregate modes, copy evidence, reversible transformations and collision previews. The [test record](B06.md) covers net 0, gross 250, located 250 and explained 125 for the claim sample. Normalizing the item codes puts all four references into one unresolved group.
- [B07](https://github.com/NhatThai2109/gaptrace/issues/9) adds [sign evidence](B07.md) for unambiguous opposite postings. Both [Codex trials](MODEL_COMPARISON.md) passed 23/23 tests on their first edits. The retained detector went through 149 tests in a clean worktree. The local worksheet preserves two opposite differences at zero net.
- [B08](https://github.com/NhatThai2109/gaptrace/issues/10) adds [exact factors and visible rounding tolerance](B08.md). The six synthetic adjustments have net 0.00, gross 100.08, located 100.08 and explained 100.05 at a tolerance of 0.01 with trimming. A fresh retry passed 169 tests after a CSS lint stop.
- [B09](https://github.com/NhatThai2109/gaptrace/issues/11) adds [time and category evidence](B09.md). Two confirmed November windows explain 130.00. Conflicting Retail and window signals leave 22 located with zero explained. The clean check passed 187 tests.
- [B10](https://github.com/NhatThai2109/gaptrace/issues/12) links the [waterfall and text table](B10.md) to all six TradePulse references by keyboard. The sample locates 250 and explains 125 at net zero. The reason E02 is absent remains unknown. The clean check passed 200 tests.
- [B11](https://github.com/NhatThai2109/gaptrace/issues/13) adds [local exports and CLI reconciliation](B11.md). The downloaded JSON matches the CLI across the three approved cases and additional controls. The corrected build passed 220 tests in a fresh checkout. Markdown and CSV expose mapped keys. No certificate, policy outcome or new publication is part of this task.
- [B12](https://github.com/NhatThai2109/gaptrace/issues/14) verifies [Tier 1 on Pages](B12.md) after 221 clean tests. All 18 downloads matched the CLI across six comparisons. The observed browser made zero HTTP requests after startup. [Try the synthetic claim sample](https://nhatthai2109.github.io/gaptrace/).
- [B13](https://github.com/NhatThai2109/gaptrace/issues/15) adds [unsigned certificate issuance](B13.md) to the CLI and local worksheet. Three vectors match across hosts. The clean check passed 236 tests. The twelve files reserved for the verifier are unchanged. No public site update, independent verification or policy evaluation occurred.
- [B14](https://github.com/NhatThai2109/gaptrace/issues/16) adds [independent Python verification and browser checks](B14.md). The clean check passed 312 tests. Three newly issued certificates verified. A balanced reassignment failed against the original digest and remained consistent without it. The website still serves B12.
- The owner controls the merges. Review the [research PR](https://github.com/NhatThai2109/gaptrace/pull/28), [planning PR](https://github.com/NhatThai2109/gaptrace/pull/29), [workspace PR](https://github.com/NhatThai2109/gaptrace/pull/30), [amount PR](https://github.com/NhatThai2109/gaptrace/pull/31), [plan amendment](https://github.com/NhatThai2109/gaptrace/pull/33), [input PR](https://github.com/NhatThai2109/gaptrace/pull/34), [ledger PR](https://github.com/NhatThai2109/gaptrace/pull/35), [browser PR](https://github.com/NhatThai2109/gaptrace/pull/36), [identity PR](https://github.com/NhatThai2109/gaptrace/pull/37), [sign PR](https://github.com/NhatThai2109/gaptrace/pull/38), [factor PR](https://github.com/NhatThai2109/gaptrace/pull/39), [context PR](https://github.com/NhatThai2109/gaptrace/pull/40), [worksheet PR](https://github.com/NhatThai2109/gaptrace/pull/41), [exports and CLI PR](https://github.com/NhatThai2109/gaptrace/pull/42), [Tier 1 PR](https://github.com/NhatThai2109/gaptrace/pull/43), [certificate PR](https://github.com/NhatThai2109/gaptrace/pull/44) and [verification PR](https://github.com/NhatThai2109/gaptrace/pull/45) in that order. All target main. The branches share history, so preserve commits if possible.
- The [handoff inventory](b14-handoff.sha256) pins the original 12 files. All three Python files match their final isolated copies byte for byte. Resolve the command name collision before distribution. Follow the [decision log](DECISIONS.md) when the original brief differs.

## Next task

[B15 · Gate reconciliations with contracts and expiring exceptions](https://github.com/NhatThai2109/gaptrace/issues/17) requires owner GO. Start from the reviewed B14 revision. Cover the versioned contract, four policy outcomes and exit codes, exception dates and limits, Git ownership and reusable local checks. No new integration has been enabled.

The Build gate remains open for the remaining Tier 2 decisions. The [independent check](B14.md) establishes the submitted accounting facts. It cannot approve a business cause, an exception or a policy outcome. The planned 2,000-case independent comparison belongs to Test. Publication, release and merges remain with the owner.
