# Project status

**Build · Stage 3 of 8 · B03 input and mapping APIs prepared for owner review.**

| Milestone | Local date or status |
|---|---|
| Workshop and project start | 27 December 2026 |
| Calculated submission date | 27 January 2027, one calendar month after the workshop |
| Time remaining | 31 calendar days as of 27 December 2026 in Asia/Ho_Chi_Minh. Form closing time unknown. |
| Delivery targets | Jan 2 thin live comparison, Jan 10 Tier 1, Jan 17 Tier 2, Jan 21 approved release, Jan 22 automation |
| Feature freeze | Jan 23–26 for review, evidence and submission. Target submission on Jan 26. |
| Remaining Codex allowance | Unknown. No usage estimates. |

## What changed

- The owner accepted the [plan](../02-plan.md) with GO and requested Astra High for Build. The owner approved read-only GitHub Actions checks on PRs and main, with no website deployment. Future integrations, Pages, releases, costs or secrets require separate approval.
- [B01](https://github.com/NhatThai2109/gaptrace/issues/3) adds a locked TypeScript workspace, isolated engine, CLI version command, browser worker and [checks](B01.md). There is no working file reconciliation or interactive UI yet.
- [B02](https://github.com/NhatThai2109/gaptrace/issues/4) adds exact decimal parsing, independent column formats, shared-scale sums and explicit failure diagnostics. See the [B02 test record](B02.md). The CLI and worker still expose only the workspace check. No website has been deployed.
- The owner approved [P02](https://github.com/NhatThai2109/gaptrace/issues/32) after B02. The [TradePulse walkthrough](../promotion-claims.md) reuses the synthetic offset files for a promotion claim import. [Planning checks](PLAN_CHECKS.md#p02-amendment) cover the example and workspace. No claim import, ERP connection or application demo has been implemented.
- [B03](https://github.com/NhatThai2109/gaptrace/issues/5) adds strict CSV, TSV and paste parsing, original byte snapshots, suggestions, confirmed column positions and exact row amounts. The [test record](B03.md) covers both sample files. Only the input library runs this comparison today. Row matching and browser and CLI file controls are pending.
- The owner controls the merges. Review the [research PR](https://github.com/NhatThai2109/gaptrace/pull/28), [planning PR](https://github.com/NhatThai2109/gaptrace/pull/29), [workspace PR](https://github.com/NhatThai2109/gaptrace/pull/30), [amount PR](https://github.com/NhatThai2109/gaptrace/pull/31) [plan amendment](https://github.com/NhatThai2109/gaptrace/pull/33) and [input PR](https://github.com/NhatThai2109/gaptrace/pull/34) in that order. All target main. The branches share history, so preserve commits if possible.
- The [12-file disconnected verifier handoff](PLAN_CHECKS.md#clean-room-handoff) is for B14 only. Resolve the command name collision before distribution. Follow the [decision log](DECISIONS.md) when the original brief differs.

## Next task

On owner GO, continue with [B04 · Minimal exact-key ledger](https://github.com/NhatThai2109/gaptrace/issues/6). Check branch ancestry and include the B03 tip if it is still under review. Consume only prepared rows with confirmed mappings. Start with failing coverage, conservation, shuffle and side-swap tests. Preserve raw tuple identities, isolate ambiguous groups and compute net and grouped gross even when differences cancel. Reserve duplicate classification and normalization for B06.

The Build gate still requires a live Tier 1 run, independent certificate verification, negative controls and recorded Tier 2 cuts. The owner has authorized read-only CI only. Do not deploy a website or enable another integration.

## Next session

Select **GPT-6.3-Astra · High** in Orca. Use this opening message.

> Continue Stage 3 Build with B04, GitHub issue #6 only. Read AGENTS.md, docs/evidence/STATUS.md, the B03 prepared row API and the relevant assignment rules. Check the PR base. Write failing ledger invariant tests before pairing. Run checks, update evidence and open a scoped PR. Stop before B05. No deployment or new integrations. Speak Vietnamese and write repository files in English.
