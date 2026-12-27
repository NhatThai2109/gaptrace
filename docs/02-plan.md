# GapTrace implementation plan

**Approved for Build · 27 December 2026 · P02 amendment during Stage 3**

**Should this promotion claim batch move forward?** The owner chose the [synthetic TradePulse walkthrough](promotion-claims.md) as the first public example. A distributor submits three lines totaling 230. The staging export has the same count, total and amounts. One ID repeats and another is missing. Hold the batch for investigation. Removing the surplus on a copy makes the gap **−125**.

This amendment changes the sample description, review steps and judge walkthrough. The engine remains general purpose. The [current status](evidence/STATUS.md) separates implemented behavior from the targets below.

| Decision | Commitment |
|---|---|
| Primary user | An analyst explaining a difference to a QA reviewer. The reviewer must be able to challenge each entry. |
| Deliverable | Static browser worksheet plus a CLI on the same engine. Independent Python checker in a separate distribution. |
| Tier 1 | Public sample, local comparison, exports and CLI by 10 January, day +14 of 31. |
| Tier 2 | Certificate first, then policy gate, repairs and masking by 17 January, day +21. This is two days ahead of the 75% milestone. |
| Hard stop | End feature work by 22 January. Protect 23–26 January. Target submission on 26 January, one day ahead of the calculated deadline. |
| Out of scope | No ERP connection, payment decision, inventory transfer, AI service, server, accounts or hosted data. Defer databases, history, translation and XLSX. |

**Approved scope.** The delivery order, conservative rules, trusted-digest boundary, difficulty-based cut line and use of synthetic cases. The first push and public [repository](https://github.com/NhatThai2109/gaptrace) were approved separately. Read-only CI for PRs and main was approved with B01. Additional integrations, deployment, secrets, releases and costs still require permission.

## 1. Architecture and trust boundaries

```mermaid
flowchart TB
  subgraph device["Browser on the user's device"]
    UI["React worksheet and local files"] --> W["Web Worker adapter"]
    W --> UI
  end
  subgraph machine["CLI on the user's machine"]
    CLI["CLI flags and local files"] --> IO["File and policy adapter"]
    IO --> CLI
  end
  W --> Core
  IO --> Core
  subgraph Core["One pure TypeScript engine bundled in each host"]
    P["Decode and validate"] --> M["Build groups and pairs"]
    M --> L["Assign rows and total entries"]
    L --> D["Evaluate limits and repair previews"]
    D --> O["Return typed results"]
  end
  O --> W
  O --> IO
  W --> X["Local reports and certificate"]
  IO --> X
  X --> V["Independent Python checker"]
  T["Original A and B, contract and separate digest"] --> V
  V --> R["Verification outcome"]
```

The central box is source code bundled twice. There is no shared runtime service. The page host supplies static assets before file selection. The two adapters read bytes, compute SHA-256 locally and translate errors. All comparisons occur in memory. The independent verifier shares only the written format and examples with the TypeScript implementation.

| Proposed location | Responsibility | Boundary |
|---|---|---|
| `packages/engine` | Strict TypeScript parsing, units, identity, ledger, diagnostics, policy and simulated edits | Pure functions, no DOM, filesystem, Node, network, random selection or current time |
| `packages/reports` | Stable JSON, Markdown, evidence CSV, certificate layout and templates | Accept masked projections, escape all untrusted text, reject forbidden outputs |
| `apps/web` | React and Vite, file and paste controls, worker lifecycle, chart and accessible drill-down | Worker owns rows. Return summaries and requested pages. Discard stale run IDs and reset memory on cancel. |
| `apps/cli` | File input, flags, YAML conversion, exit codes, stdout and local output paths | No implicit remote sources. Error messages omit source values by default. |
| `schemas`, `fixtures` | Versioned formats and public synthetic examples | Keep expected answers independent of the engine |
| `verifier` | Standalone standard-library Python after clean-room handoff | Never imports or invokes the engine |
| `bench`, `.github` | Seeded accuracy study, CI, static hosting, checks and release automation | Test on synthetic fixtures. Ask before enabling services. |

Target indexed grouping with one scan per side and deterministic sorting within groups. Expected memory is linear in row count and input bytes. Avoid any Cartesian join and bound worst-case sorting to O(n log n) comparisons. Reject oversize files before allocating a giant table. Profile large duplicate groups separately.

## 2. Data model

| Record | Required information | Lifetime |
|---|---|---|
| Source | Side, immutable original bytes, hash, headers, dialect, encoding and logical row count | Local session |
| Mapping | Ordered key column positions, measure, optional date and category, number separators, normalization choices, grain and time window | Explicit settings per side |
| Accepted row | Side and 1-based data record number, original cell text, raw key tuple, comparison tuple, scaled signed amount, mapped metadata | Worker or CLI memory |
| Rejection | Side, row and column if known, safe error code and remediation | Separate from parsed totals |
| Ledger entry | Member references on each side, signed delta, one primary cause, supporting notes, evidence tier, optional repair ID | Complete partition, including matches |
| Run | Engine and rule versions, mappings, scale, counts, exact totals, gross, denominator flags, warnings and policy outcome | Deterministic result for fixed settings |
| Policy | Version, owners, cause limits, explicit as-of date and scoped exceptions | Local reviewed contract plus run arguments |
| Repair proposal | Input identity, operation, disjoint targets, before and after units, prerequisites, SQL example and predicted net | Ephemeral copy, invalidated on input change |
| Certificate | File and contract hashes, numeric profile, entry membership, per-row assignment, exact units and engine version | Restricted, explicit export only |

**Flow.** Confirm the number conventions and mapping, validate all required fields, identify collisions, match common copies, reserve duplicate evidence, classify the remaining pairs, then total entries. No detector can consume an already assigned row. Distinguish an invalid run from a valid run with unresolved evidence. The [assignment ADR](adr/001-assignment.md) fixes rule order, defaults and support thresholds.

For input signed measures, an A row contributes its negative and a B row contributes its value. Sum the entry deltas to obtain the net. Sum the absolute deltas to obtain gross at the selected grouping. The [offset case](../fixtures/understand/offset/) therefore has 250 located and 125 explained, or 100% and 50% of grouped gross. Its **net is zero**. A three-row report can still fail review.

## 3. What users will see

1. Open directly on a two-source worksheet. Select files, paste cells or choose **Try a sample** to compare the synthetic distributor submission with its staging export in one click. Keep the scenario labels and unit in the sample description only. Show that processing stays local and provide a reset action.
2. Suggest key and measure from headers, uniqueness, coverage and parse success. Explain ambiguity. Show raw and normalized key previews with collision counts. Require confirmation before lossy matching or ambiguous numeric interpretation.
3. Display a short finding, net, gross, located amount, explained amount and unresolved count. Keep a readable waterfall with equivalent tabular values. Show zero-net observations even when a bar has no width.
4. Inspect an entry to see the evidence rows, cause rule, secondary signals and what is still unknown. Keep tabular numerals, aligned decimals, keyboard navigation, visible focus and clear error recovery at 375 px. No marketing screen or decorative card grid.
5. Preview repairs on copies. Display the predicted net first and the measured rerun separately. Retain a way to revert. A certificate of the originals always describes the original bytes.
6. Export allowed reports. The Verify view accepts A, B, certificate, optional contract and an independently obtained digest. Distinguish a local TypeScript check from an independent Python check.

## 4. Release criteria

### Tier 1 · all required

| Check | Acceptance evidence |
|---|---|
| Import and map | CSV, TSV, pasted spreadsheet cells, Vietnamese UTF-8 and quoted newlines round-trip. Override suggestions. Ambiguous numbers require a choice. Invalid cells and files have actionable errors. |
| Reconcile | Reproduce net and grouped gross of 0/250, −30/130 and +5/5 for the approved cases under their stated settings. Show the cutoff as tentative without windows. Show unknown item gross for the collision. |
| Explain | Cover each primary label, ties, overlaps and negative controls in the [adversarial list](adversarial-cases.md). Every entry links to its rows. Display supported explanations separately from located-only changes and unresolved groups. |
| Present | Open the [claim batch](promotion-claims.md#expected-ledger) in one click. Reach all six source rows by keyboard. Show 250 located, 125 explained and the open question about E02. Include the waterfall, text equivalent and rule order. Exercise empty, loading, cancellation, errors, offsetting differences, all-clean and fully unresolved states. |
| Export | Download Markdown and evidence CSV. Preserve logical row references and neutralize formula prefixes after checking leading whitespace and control characters. Render HTML and Markdown safely. |
| CLI parity | Target `gaptrace run a.csv b.csv --key event_id --measure amount` in the offset folder. Use `event_id` for cutoff and `item_id` for collision with the same resolved options in both hosts. Compare ledgers and totals using structured JSON. |
| Deliver | Signed-out live URL, copyable CLI instructions, keyboard and 375 px checks, WCAG AA contrast, axe results and an observed zero-request test during processing. Attach the real results and limitations. |

### Tier 2 · implement in order

| Priority | Acceptance evidence |
|---|---|
| 1. Certificate and independent verifier | [Specification](certificate-spec.md), [closed schema](../schemas/certificate-v1.schema.json) and [sample vectors](../fixtures/certificate/). Implement separately. Verify an engine-issued certificate and reject each independent mutation. Show an unanchored consistency result for the balanced reassignment. Include browser drop targets and keyboard file selection. |
| 2. Policy and reusable gate | [Versioned contract](../schemas/contract-v1.schema.json), owner, exact tolerances, per-cause count and gross limits, expiry and maximum per exception. Test all four [exit codes](adr/005-governance.md). Block incomplete inputs, stale approvals and unexpected differences. |
| 3. Tested repairs | Support at least removing an identified surplus on a copy, reversing a sign and an exact unit conversion. Show a generic SQL example and preconditions. Offer re-export guidance for missing rows. Never invent absent data or offer an ambiguous key repair. Reject fractional results outside scale. |
| 4. Masked output | Canary tests cover web and CLI reports, CSV, JSON, clipboard, previews and errors. Propagate masking through derived text. Suppress sensitive amounts and disallow incompatible certificate export. No raw rows in logs. |

Apply the [walkthrough checks](promotion-claims.md#delivery-checks) at their existing milestones. Keep the independent recount, policy decision and simulated repair separate. A verified certificate can accompany a failed policy.

**Build gate.** Require the Tier 1 live run, a passing independently verified engine certificate, rejected mutations and a recorded decision for every Tier 2 cut. An unavailable deployment or missing checker remains a visible unmet gate. No silent substitution of a local success.

## 5. Calendar and dependencies

Dates are local to Asia/Ho_Chi_Minh. The window runs from 27 December 2026 to 27 January 2027. The form's exact closing time is unknown. Dates are targets and require prompt decisions at each stage. Links below open the actual tasks and acceptance criteria.

| Date | Work | Exit evidence |
|---|---|---|
| Dec 27 | [Understand](https://github.com/NhatThai2109/gaptrace/issues/1) and [Plan](https://github.com/NhatThai2109/gaptrace/issues/2) | Examples, scope and schedule approved. |
| Dec 27, after B02 | [Promotion claim walkthrough](https://github.com/NhatThai2109/gaptrace/issues/32) | Owner-approved example and acceptance checks. Existing Build order and dates stand. |
| Dec 28–30 | [Workspace](https://github.com/NhatThai2109/gaptrace/issues/3), [numbers](https://github.com/NhatThai2109/gaptrace/issues/4), [reader](https://github.com/NhatThai2109/gaptrace/issues/5) | Clean install and failing-then-passing parsing tests |
| Dec 31–Jan 2 | [Basic ledger](https://github.com/NhatThai2109/gaptrace/issues/6) and [thin deployment](https://github.com/NhatThai2109/gaptrace/issues/7) | Matched, changed and one-sided rows live after permission |
| Jan 3–6 | [Identity](https://github.com/NhatThai2109/gaptrace/issues/8), [controlled model comparison](https://github.com/NhatThai2109/gaptrace/issues/9), [factor and rounding](https://github.com/NhatThai2109/gaptrace/issues/10), [cutoff and category](https://github.com/NhatThai2109/gaptrace/issues/11) | One detector at a time, each with negative controls |
| Jan 7–10 | [Worksheet](https://github.com/NhatThai2109/gaptrace/issues/12), [exports and CLI](https://github.com/NhatThai2109/gaptrace/issues/13), [Tier 1](https://github.com/NhatThai2109/gaptrace/issues/14) | One-click claim sample, accessible evidence and matching CLI output |
| Jan 11–13 | [Issue certificates](https://github.com/NhatThai2109/gaptrace/issues/15) and [verify independently](https://github.com/NhatThai2109/gaptrace/issues/16) | New isolated session, real engine vector and negative controls |
| Jan 14–17 | [Policy](https://github.com/NhatThai2109/gaptrace/issues/17), [repairs](https://github.com/NhatThai2109/gaptrace/issues/18), [masking](https://github.com/NhatThai2109/gaptrace/issues/19) | Tier 2 and Build gate. Resolve cuts before Test. |
| Jan 18 | [Test](https://github.com/NhatThai2109/gaptrace/issues/20) and [GapBench](https://github.com/NhatThai2109/gaptrace/issues/21) | Consolidate checks built during implementation. Green CI, real numbers and known limits. |
| Jan 19 | [Review](https://github.com/NhatThai2109/gaptrace/issues/22) | Fresh engineering and controller review. Resolve severe findings. Owner explains five decisions. |
| Jan 20 | [Document](https://github.com/NhatThai2109/gaptrace/issues/23) | Clean-clone instructions and actual timing of the [five-minute walkthrough](promotion-claims.md#five-minute-walkthrough) |
| Jan 21 | [Ship](https://github.com/NhatThai2109/gaptrace/issues/24) | Approved release, anonymous smoke tests and tested rollback |
| Jan 22 | [Regression and deployment](https://github.com/NhatThai2109/gaptrace/issues/25), [demonstration gates](https://github.com/NhatThai2109/gaptrace/issues/26) | Actual runs linked. Owner gets weekly maintenance setup. |
| Jan 23–26 | [Feature freeze and submission](https://github.com/NhatThai2109/gaptrace/issues/27) | Jan 23 audit, Jan 24 PDF and links, Jan 25 demo rehearsal, Jan 26 owner submission |
| Jan 27 | Calculated deadline | Contingency only. No planned feature or dependency on this date. |

The late stages are deliberately short. Build each test with its behavior, capture evidence continuously and prepare gate inputs during the preceding task. Never mark a later stage approved just because its date arrived. Each lifecycle transition requires a new owner `GO`.

## 6. Verification and measurement

The three worked examples and their published combinations are development material. Exclude them from held-out scoring and timed comparisons. Per-key counts and sums already expose both claim discrepancies. Credit the baseline for what it finds.

- **First failing test.** Record the failing case against the previous implementation, then the focused pass and the full PR check. Use Vitest and fast-check. Exercise six invariants on generated duplicates, empty groups, multicolumn Unicode keys and signed amounts.
- **Adversarial review.** Convert all [26 examples](adversarial-cases.md) into regression checks. Seek smaller counterexamples on core changes. Capture failures and the full minimal inputs.
- **Independent agreement.** Compare both implementations on at least 2,000 seeded valid cases plus alterations of the input, contract, row assignment and amount. Check the unanchored path independently. Resolve disagreements from the specification. Do not share engine logic with the verifier.
- **GapBench.** Generate clean, single-cause, mixed and plausible-but-wrong cases before running detectors. Freeze expected labels from generation alone. Partition development and holdout seeds before tuning. Publish naive exact-key results on the same rows, with no invented cause credit. For each cause compute precision and recall over source-row membership, then repeat weighted by absolute source amount. Give zero-weight observations separate counts. Show undefined denominators, false explanations, missed causes and abstentions. Publish weak results and the frozen seeds after scoring.
- **Speed and safety.** From file bytes to a completed summary include parsing, grouping and worker transfer. Exclude page download and optional export. On the owner's laptop measure 10k and 100k rows per side, cold and five warm runs. Report hardware, version, fixture, raw times, median and failures. Target under five seconds for 100k per side. Test memory pressure, formula injection, rejected files and browser network silence. Record a threat model and data-flow diagram.
- **External value.** Prepare two comparable unseen synthetic tasks. The owner times a spreadsheet task first and a distinct app task second. Record raw times and the one-person limitation. Seek an openly licensed two-version example. If unsuitable, record the search and skip it. Provide a five-minute voluntary test for up to three people, with consent and anonymized notes only.
- **Supply chain.** Lock dependencies, pin Actions to reviewed full SHAs, use read-only permissions by default and isolate write jobs. Check availability and obtain approval for scanning, Pages, release provenance and SBOM. No paid keys. Review behavior changes through at least three substantive PRs if the integration is available and approved.

## 7. Owner handoffs and stop conditions

| Trigger | Decision |
|---|---|
| After P02 | Resume at B03 only on owner GO. The amendment authorizes documentation. Deployment and additional integrations still need approval. |
| First Tier 1 slippage or low usage | Drop the distribution-specific presentation first. Keep the one-click offset example, row integrity, tests and evidence. Keep Tier 3 out. Record any missed requirement. |
| Jan 10 sample, CLI or privacy gate incomplete | Finish Tier 1 and the verifier first. Propose cutting masking, then unsupported repair types, then policy automation. Disable unsafe exports when a protection is missing. |
| Jan 13 independent verification fails | Pause Tier 2 expansion. Reduce the counterexample, resolve the spec conflict, retain the failure. A missing independent checker blocks the Build gate. |
| Jan 17 testing backlog or delayed approvals | Reserve the review buffer. Ask for an explicit scope cut. Keep the smallest proven release and name any missing proof. |
| Jan 22 unresolved high-severity issue | Stop release claims. No late feature work or manufactured green runs. Document the blocker and review with the owner. |

**Model discipline.** Use the [owner's decisions](evidence/DECISIONS.md) for normal work. For the isolated comparison only, propose Astra Medium against Sol 6.2 High as specified in the original brief, pending confirmation before B07. Regular implementation stays on Astra High. Use Sol 6.1 for test execution. Use Astra High in a fresh session for the independent checker under the owner’s programming instruction. This changes the original Sol recommendation. Isolation comes from separate inputs, a separate language and a fresh session.

**Decision records.** [Assignment](adr/001-assignment.md) · [Exact arithmetic](adr/002-exact-arithmetic.md) · [Local processing](adr/003-local-processing.md) · [Determinism](adr/004-determinism.md) · [Git governance](adr/005-governance.md) · [Scope](adr/006-scope.md).
