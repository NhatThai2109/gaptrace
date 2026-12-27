# Project status

**Build · Stage 3 of 8 · B01 workspace prepared for owner review**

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
- The owner controls the merges. Review the [research PR](https://github.com/NhatThai2109/gaptrace/pull/28), [planning PR](https://github.com/NhatThai2109/gaptrace/pull/29) and [workspace PR](https://github.com/NhatThai2109/gaptrace/pull/30) in that order. All target main. The branches share history, so preserve commits if possible.
- The [12-file disconnected verifier handoff](PLAN_CHECKS.md#clean-room-handoff) is for B14 only. Resolve the command name collision before distribution. Follow the [decision log](DECISIONS.md) when the original brief differs.

## Next task

[B02 · Exact decimal parsing](https://github.com/NhatThai2109/gaptrace/issues/4). Check ancestry and start a separate branch from the latest approved B01 commit. Reuse the [number rules](../adr/002-exact-arithmetic.md) and [adversarial examples](../adversarial-cases.md). Begin with a failing amount test and stop before file parsing. The Build gate remains open until the live Tier 1 checks and independent certificate tests pass and any Tier 2 cuts are recorded.

## Next session

Select **GPT-6.3-Astra · High** in Orca. Use this opening message.

> Continue Stage 3 Build with B02, GitHub issue #4 only. Read AGENTS.md, docs/evidence/STATUS.md and the relevant brief, ADR and certificate number grammar. Check the PR base. Show the failing exact-decimal tests first, implement the smallest correct parser, prove it with generated cases, update evidence and open a scoped PR. No deployment or new integrations. Speak Vietnamese and write repository files in English.
