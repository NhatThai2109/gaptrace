---
name: add-cause-detector
description: Add or revise a GapTrace ledger cause, from a failing behavior case through attribution checks and worksheet evidence.
---

# Extend a GapTrace cause

Use the current issue, [assignment rules](../../../docs/adr/001-assignment.md) and relevant [adversarial cases](../../../docs/adversarial-cases.md). Identify the eligible grain, independent unit of support, abstention cases, higher-priority rules and evidence a reviewer can inspect.

1. Derive expected memberships, signed deltas and coverage amounts from synthetic source rows. Include a convincing false positive and an overlap with an existing rule. Run the focused Vitest file on the previous behavior. Save the failed assertion before editing the engine. A missing import or disabled test proves nothing about behavior.
2. Keep the detector pure. Work on the confirmed partition, preserving source references, `copyOf` evidence and scaled integers. For cross-key rules, freeze the full comparison set before assigning a cause. A secondary signal can add a note only. A helper limited to a detector file leaves integration to the lead.
3. Check the narrow case again. Reverse sources, permute input order and verify both net and gross, including cancellation. Derive expected explained amounts independently of detector output. Exercise the worksheet when a user-visible finding changes. Show what the observation cannot prove.
4. Record the rule, thresholds, negative control and check results. Follow the [working agreement](../../../AGENTS.md) for verification and handoff.
