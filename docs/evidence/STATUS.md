# Project status

**Build · Stage 3 of 8 · B02 is the latest implementation. P02 updates the approved demonstration.**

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
- The owner controls the merges. Review the [research PR](https://github.com/NhatThai2109/gaptrace/pull/28), [planning PR](https://github.com/NhatThai2109/gaptrace/pull/29), [workspace PR](https://github.com/NhatThai2109/gaptrace/pull/30), [amount PR](https://github.com/NhatThai2109/gaptrace/pull/31) and [plan amendment](https://github.com/NhatThai2109/gaptrace/pull/33) in that order. All target main. The branches share history, so preserve commits if possible.
- The [12-file disconnected verifier handoff](PLAN_CHECKS.md#clean-room-handoff) is for B14 only. Resolve the command name collision before distribution. Follow the [decision log](DECISIONS.md) when the original brief differs.

## Next task

On owner GO, continue with [B03 · CSV, TSV and paste](https://github.com/NhatThai2109/gaptrace/issues/5). Check branch ancestry first. Include the P02 tip if it is still under review. Preserve original text keys and logical record numbers through UTF-8 BOM, CRLF and quoted newlines. Pass aligned measure strings to the [B02 API](../adr/002-exact-arithmetic.md). Reject malformed structure, preserve source error locations, and supply mapping suggestions with manual overrides. Keep claim-specific presentation out of the reader.

The Build gate still requires a live Tier 1 run, independent certificate verification, negative controls and recorded Tier 2 cuts. The owner has authorized read-only CI only. Do not deploy a website or enable another integration.

## Next session

Select **GPT-6.3-Astra · High** in Orca. Use this opening message.

> Continue Stage 3 Build with B03, GitHub issue #5 only. Read AGENTS.md, docs/evidence/STATUS.md and the relevant input grammar. Check the PR base. Write failing tests first for CSV, TSV, pasted cells, robust UTF-8 handling and logical row numbers. Preserve key strings, integrate B02 diagnostics and support mapping overrides. Run checks, update evidence and open a scoped PR. Stop before B04. No deployment or new integrations. Speak Vietnamese and write repository files in English.
