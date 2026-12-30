# GapTrace evidence index

**[Read the 10-page PDF](evidence-pack.pdf)** · [Full source and tests](https://github.com/NhatThai2109/gaptrace/tree/3e6a5811d5208b33fe66b0f33cda15204d3623b2) · [Submission audit](F01.md) · [Two-minute script](../demo-2min.md)

Start with [DEMO #56](https://github.com/NhatThai2109/gaptrace/pull/56) and [DEMO #57](https://github.com/NhatThai2109/gaptrace/pull/57). The net difference stays at zero. One changed identifier raises gross from zero to 250 and blocks the second proposal on the demo branch. [Decision evidence](A02.md)

**[v1.0.0 is live](https://nhatthai2109.github.io/gaptrace/).** [Download the release](https://github.com/NhatThai2109/gaptrace/releases/tag/v1.0.0) or [inspect the signed files and deployment](S01.md#published-release). Try the [60-second walkthrough](../../README.md#the-60-second-walkthrough) or inspect the [timed steps and captures](D01.md#timed-rehearsal). [T01 findings](../04-test.md) cover six properties, 24,000 certificate submissions and 12 measured comparisons. [GapBench](../../bench/gapbench/README.md) and [public revisions](../../bench/ons/README.md) have results. The owner deferred [human timing](../../bench/trial/README.md). Challenge weights are unchanged. Start with the [delivery plan](../02-plan.md), [design checks](PLAN_CHECKS.md) and [zero-gap example](../01-understand.md#1-a-duplicate-and-an-omission-cancel).

| Criterion | Points | What can be checked today |
|---|---:|---|
| Lifecycle coverage and depth | 30 | [Passing and blocked PRs](A02.md), [Regression drill and recovery](A01.md), [Ship checks](S01.md), [Clean setup and demonstration](D01.md), [Review findings and reproductions](R01.md), [Stage record](STAGES.md), [intake prompts](PROMPTS.md) and the [current gate](STATUS.md) |
| Codex capability use and fit | 25 | [Capability evidence and limits](CAPABILITIES.md) |
| Model and effort discipline | 20 | [Owner's model choices](DECISIONS.md), [run log](MODEL_LOG.md) and [measured comparison and raw logs](MODEL_COMPARISON.md) |
| Working result and engineering craft | 15 | [Sample](d01/sample.png), [repair](d01/repair.png), [verified certificate](d01/verified.png), [rejected edit](d01/invalid.png), [GapBench, public data and trial status](T02.md), [validation and timings](T01.md), [live replay, masked reports and verified certificate](B17.md), [predicted and measured repairs](B16.md), [policy decisions and exception limits](B15.md), [independent verification and trust](B14.md), [Certificate bytes and controls](B13.md), [live Tier 1 results](B12.md), [CLI parity and export evidence](B11.md), [keyboard walkthrough and waterfall](B10.md), [reporting windows and competing signals](B09.md), [exact factors and tolerance](B08.md), [opposite signs at zero net](B07.md), [posting and collision evidence](B06.md), [browser comparison and public check](B05.md), [exact-key ledger](B04.md), [input and mapping controls](B03.md), [exact decimals and generated cases](B02.md), [workspace checks](B01.md) and [hand arithmetic](CASE_CHECKS.md) for [ten example files](../../fixtures/understand/). |
| Problem and originality | 10 | [Synthetic promotion claim decision](../promotion-claims.md), [planning checks](PLAN_CHECKS.md#p02-amendment), [source examples](../01-understand.md) and [alternative review](../research/alternatives.md) |

## Read the evidence in order

- [Understand](../01-understand.md) and [Plan](../02-plan.md) explain the problem, design decisions and the synthetic TradePulse case.
- [Build](B17.md) ends with a published sample, masking and 22 downloads compared against the CLI. [Test](../04-test.md) separates property checks, timing, labelled cases and public data.
- [Review](../05-review.md) records eight corrected findings. The B17 baseline predates those changes.
- [Document](D01.md) links the tested [source](https://github.com/NhatThai2109/gaptrace/commit/1efd25a433271d1e0c1b0bd7ef51685122b02a0b), [four-entry ledger](d01/ledger.json), [policy result](d01/decision.json), [independent check](d01/demo.txt) and [actual timings](d01/run.json).
- [Ship](S01.md) includes a [recovery drill](../rollback.md) and [reproducible packages](../ship.md).
- [Automate](A01.md) shows a failing check, bot issue, recovery and deployment. [A02](A02.md) compares two PRs with the same total and different policy results. The [stage record](STAGES.md) preserves earlier evidence. [Status](STATUS.md) lists every stacked PR in merge order. The owner controls merges and releases.
