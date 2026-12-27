# Project status

**Build · Stage 3 of 8 · B04 exact-key ledger prepared for owner review.**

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
- [B01](https://github.com/NhatThai2109/gaptrace/issues/3) adds a locked TypeScript workspace, isolated engine, CLI version command, browser worker and [checks](B01.md). The interactive UI remains pending.
- [B02](https://github.com/NhatThai2109/gaptrace/issues/4) adds exact decimal parsing, independent column formats, shared-scale sums and explicit failure diagnostics. See the [B02 test record](B02.md). The CLI and worker still expose only the workspace check. No website has been deployed.
- The owner approved [P02](https://github.com/NhatThai2109/gaptrace/issues/32) after B02. The [TradePulse walkthrough](../promotion-claims.md) reuses the synthetic offset files for a promotion claim import. [Planning checks](PLAN_CHECKS.md#p02-amendment) cover the example and workspace. The data is synthetic and there is no ERP connection.
- [B03](https://github.com/NhatThai2109/gaptrace/issues/5) adds strict CSV, TSV and paste parsing, original byte snapshots, suggestions, confirmed column positions and exact row amounts. The [test record](B03.md) covers both sample files. Browser and CLI file controls remain pending.
- [B04](https://github.com/NhatThai2109/gaptrace/issues/6) adds the [exact-key ledger](B04.md). For the claim sample it reports net 0, grouped gross 250, located 125, explained 0 and one unresolved group. Duplicate detection and optional normalization are reserved for B06. The current result is an engine API.
- The owner controls the merges. Review the [research PR](https://github.com/NhatThai2109/gaptrace/pull/28), [planning PR](https://github.com/NhatThai2109/gaptrace/pull/29), [workspace PR](https://github.com/NhatThai2109/gaptrace/pull/30), [amount PR](https://github.com/NhatThai2109/gaptrace/pull/31), [plan amendment](https://github.com/NhatThai2109/gaptrace/pull/33), [input PR](https://github.com/NhatThai2109/gaptrace/pull/34) and [ledger PR](https://github.com/NhatThai2109/gaptrace/pull/35) in that order. All target main. The branches share history, so preserve commits if possible.
- The [12-file disconnected verifier handoff](PLAN_CHECKS.md#clean-room-handoff) is for B14 only. Resolve the command name collision before distribution. Follow the [decision log](DECISIONS.md) when the original brief differs.

## Next task

On owner GO, continue with [B05 · Thin browser comparison](https://github.com/NhatThai2109/gaptrace/issues/7). Check branch ancestry and include the B04 tip if still under review. Use the shared adapter and ledger in the worker. Show exact totals, grouped warnings and source evidence. Exercise error recovery, cancellation and no network traffic during local processing. GitHub Pages and a signed-out live smoke test remain pending separate deployment approval.

The Build gate still requires a live Tier 1 run, independent certificate verification, negative controls and recorded Tier 2 cuts. The owner has authorized read-only CI only. Do not deploy a website or enable another integration.

## Next session

Select **GPT-6.3-Astra · High** in Orca. Use this opening message.

> Continue Stage 3 Build with B05, GitHub issue #7 only. Read AGENTS.md, docs/evidence/STATUS.md, the input and ledger APIs and the local processing decision. Check branch ancestry. Build the first local browser comparison, including errors, cancellation and a no-network check. Update evidence and open a scoped PR. Ask before deploying to GitHub Pages or enabling a new integration. Stop before B06. Speak Vietnamese and write repository files in English.
