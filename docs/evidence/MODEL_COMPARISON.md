# B07 · Controlled sign detector comparison

## Protocol frozen before either run

The approved pair is GPT-6.3-Astra Medium and GPT-6.2-Sol High. Give each a fresh context, an isolated detached worktree at this commit, the [same prompt](b07/prompt.md), the locked install, the [same 23 tests](../../tests/sign.test.ts) and the same file boundary. The initial stub abstains on every input. Five assertions fail and eighteen controls pass. Neither builder may change a test. The lead owns the six separate [ledger checks](../../tests/sign-ledger.test.ts), implementation selection and integration.

Count detector tests passed on the first run after the edit. Keep each result, including any single permitted correction. The [recorder](b07/measure.mjs) captures UTC timestamps, Git HEAD, tool versions, command output, exit status, line counts and patch. Measure elapsed wall time from the start of the baseline through the end of the first test run after editing. This includes both test commands and tool delays, and excludes provisioning, reading the prompt before that baseline and writing the final response. Record usage only if visible.

Require passing tests, clean scope, exact arithmetic, no mutation and strict type safety. Prefer fewer corrections, then the clearest eligibility guards and smallest maintainable diff. Break a remaining tie in favor of the first model listed above. Timing alone will not decide. This is one small task with both model and effort varying. Keep broader routing unchanged unless evidence warrants revisiting it.
