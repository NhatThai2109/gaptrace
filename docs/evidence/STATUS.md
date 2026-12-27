# Project status

**Plan · Stage 2 of 8 · Awaiting owner approval**

| Milestone | Local date or status |
|---|---|
| Workshop and project start | 27 December 2026 |
| Calculated submission date | 27 January 2027, one calendar month after the workshop |
| Time remaining | 31 calendar days as of 27 December 2026 in Asia/Ho_Chi_Minh. Form closing time unknown. |
| Delivery targets | Jan 2 thin live comparison, Jan 10 Tier 1, Jan 17 Tier 2, Jan 21 approved release, Jan 22 automation |
| Feature freeze | Jan 23–26 for review, evidence and submission. Target submission on Jan 26. |
| Remaining Codex allowance | Unknown. Asked at the Understand gate. Request again at the Plan gate. |

## What changed

The owner approved the [three examples](../01-understand.md) with GO and chose the public [NhatThai2109/gaptrace](https://github.com/NhatThai2109/gaptrace) repository. The owner authorized creation, first push and issue creation. No implementation, integration, release, secret or payment was authorized by that choice.

- Review the [plan and calendar](../02-plan.md), [26 adversarial cases](../adversarial-cases.md), [certificate specification](../certificate-spec.md) and [design checks](PLAN_CHECKS.md).
- There are [27 issues](https://github.com/NhatThai2109/gaptrace/issues). The research branch is [PR #28](https://github.com/NhatThai2109/gaptrace/pull/28). The plan branch builds on those commits in [PR #29](https://github.com/NhatThai2109/gaptrace/pull/29). Both target main. The owner merges in that order. Preserve history if possible.
- A 12-file [clean-room handoff](PLAN_CHECKS.md#clean-room-handoff) is ready. There is no checker or application yet. The working command shares a name with an unrelated PyPI package. Resolve the CLI installation name before distribution.
- [Model and scope decisions](DECISIONS.md) take precedence over the preserved brief where the owner changed direction.

## Next decision

Ask the owner to approve or amend the proposed scope and timeline, especially the early live version, the exact meaning of a verified certificate and the cut line. No implementation until the next GO. Before B01 check the current PR base. Never merge on the owner's behalf. Ask separately before enabling CI, Pages or an integration.

## Next session

Select **GPT-6.3-Astra · High** for the first Build task in Orca. After approval, use this opening message.

> GO. I approve the Stage 2 plan and scope. My remaining Codex allowance is [value or unknown]. Start Stage 3 Build, issue #3 (B01) only. Read AGENTS.md, docs/evidence/STATUS.md and the relevant plan and brief sections. Check branch ancestry first. Set up the strict TypeScript workspace and verify the agreed commands. No new integrations, deployments or releases. Update evidence, open the scoped PR and stop before B02. Speak Vietnamese and write repository files in English.
