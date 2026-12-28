# B07 · Controlled sign detector comparison

## Results · 28 December 2026

The owner gave GO for B07 after the comparison pair was proposed. Codex accepted explicit model and effort requests for two fresh detector-builder sessions. Both used [9216afe](https://github.com/NhatThai2109/gaptrace/commit/9216afe32c7c8001f3f4a041281c6cb01a282b0f), Node 22.17.1, npm 11.10.1 and Vitest 5.1.2. A common setup instruction assigned a separate clean worktree to each session, then loaded the [frozen prompt](b07/prompt.md). The lead installed the locked dependencies separately before either session began.

| Model · effort | Worktree | Baseline | First edit | Corrections | Elapsed | Added / removed | Usage |
|---|---|---:|---:|---:|---:|---:|---|
| GPT-6.3-Astra · Medium | t1 | [18/23](b07/astra-before.txt) | [23/23](b07/astra-first.txt) | 0 | 7.705 s | +7 / −2 | unknown |
| GPT-6.2-Sol · High | t2 | [18/23](b07/sol-before.txt) | [23/23](b07/sol-first.txt) | 0 | 9.430 s | +8 / −2 | unknown |

**Kept the [Astra implementation](https://github.com/NhatThai2109/gaptrace/commit/ef56613dcf704280db0f954f5541ec347d2cc37b) unchanged.** Both patches reject ambiguous groups before reading amounts and use exact integer negation. Both passed the lead's separate engine type check, file lint and 23-test rerun. Astra groups the eligibility fields into one short guard. Its comparison rejects a missing right amount by strict equality. Sol explicitly checks both rows before accessing their amounts. The shorter guard and one fewer added line favored Astra under the frozen criteria. Neither needed a second attempt.

### Reading the measurements

- In UTC the Astra interval was 00:47:11.954 through 00:47:19.659. Sol ran from 00:47:16.213 through 00:47:25.643. The trials overlapped on the same machine. Each interval includes its own baseline command, respectively 3.311 s and 2.496 s. The post-edit commands each took 0.900 s by the recorder clock.
- A baseline exit of 1 was expected. The stub missed the four positive examples and frozen-input case. Both builders changed only `packages/engine/src/sign.ts`. Line counts use Git additions and deletions relative to the stub. The recorder replaces the checkout path. The archived diffs omit the single space on empty context lines. Both patches were replayed and compared byte for byte to the independent edits.
- This is one short, visible-test task with one run per setting. Model and effort changed together. Shared machine load, dependency caches and tool delays can affect timing. The observations cannot rank general ability, cost or speed. No token counts were visible. Keep the [ordinary model choices](DECISIONS.md) unchanged.
- The lead handled ledger integration and worksheet tests separately. See the [B07 evidence](B07.md) for the end-to-end result.

## Replay a recorded patch

Use a checkout containing these logs and the frozen commit. Run the following from the repository root. Choose `sol` instead of `astra` to inspect the other edit. This replays the submitted code without invoking a model.

```sh
name=astra
log="$PWD/docs/evidence/b07/$name-first.txt"
scratch=$(mktemp -d)
git worktree add --detach "$scratch/replay" 9216afe32c7c8001f3f4a041281c6cb01a282b0f
(
  cd "$scratch/replay" || exit 1
  npm ci --ignore-scripts --no-audit --no-fund || exit 1
  sed -n '/^diff --git /,$p' "$log" | git apply || exit 1
  git diff --numstat
  npm test -- tests/sign.test.ts
)
```

The newly created checkout contains the applied edit for inspection. The [comparison protocol](https://github.com/NhatThai2109/gaptrace/blob/9216afe32c7c8001f3f4a041281c6cb01a282b0f/docs/evidence/MODEL_COMPARISON.md) was committed before either model saw the task.

## Protocol frozen before either run

The approved pair is GPT-6.3-Astra Medium and GPT-6.2-Sol High. Give each a fresh context, an isolated detached worktree at this commit, the [same prompt](b07/prompt.md), the locked install, the [same 23 tests](../../tests/sign.test.ts) and the same file boundary. The initial stub abstains on every input. Five assertions fail and eighteen controls pass. Neither builder may change a test. The lead owns the six separate [ledger checks](../../tests/sign-ledger.test.ts), implementation selection and integration.

Count detector tests passed on the first run after the edit. Keep each result, including any single permitted correction. The [recorder](b07/measure.mjs) captures UTC timestamps, Git HEAD, tool versions, command output, exit status, line counts and patch. Measure elapsed wall time from the start of the baseline through the end of the first test run after editing. This includes both test commands and tool delays, and excludes provisioning, reading the prompt before that baseline and writing the final response. Record usage only if visible.

Require passing tests, clean scope, exact arithmetic, no mutation and strict type safety. Prefer fewer corrections, then the clearest eligibility guards and smallest maintainable diff. Break a remaining tie in favor of the first model listed above. Timing alone will not decide. This is one small task with both model and effort varying. Keep broader routing unchanged unless evidence warrants revisiting it.
