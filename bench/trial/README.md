# Two timed comparisons

**Prepared, no human results.** The owner deferred the trial. There are no recorded user timings, volunteers, quotes, satisfaction scores or measured savings. The [automated browser test](session.test.mjs) checks the timer and a wrong answer. Its elapsed values are discarded. The [file import benchmark](../../docs/04-test.md#browser-timings) measures machine latency only.

## Run locally

After [installation](../../README.md#check-the-workspace), run `npm run trial`. Open the printed file URL in Chrome. The command builds a self-contained page at `local-data/gaptrace-trial.html`. It needs no server or account. A local spreadsheet and the [worksheet](https://nhatthai2109.github.io/gaptrace/) should both be open before timing. You can also open a local build with `npm run preview`. Use a blank workbook. Keep the timing tab open.

1. Start the **spreadsheet task**. Download A and B from the timer. Use only spreadsheet tools. Calculate the net difference B minus A and list each ID whose summed amount differs across files. Include IDs that occur in only one file. Treat absence as zero when comparing totals. Submit your answer once.
2. Start the **GapTrace task** on the new pair. Download the two new files and use `id` as the key and `amount` as the measure. Report the same two outputs. Repeated keys can have matching lines with warnings. Check the total per ID even when a row appears under **Needs review only**. Submit once. Compare both outcomes on the timing page.
3. Review the data under **View result data**. Save the JSON only if you choose. No results leave the computer automatically. The saved file includes a seed, method, raw elapsed milliseconds and two correctness flags per task. It omits typed answers, identity and wall-clock timestamps. Keep downloads private unless you explicitly agree to share an anonymized result.

The clock covers downloads, opening files, reconciliation and answer entry. It starts at file reveal and stops on the first submission that passes syntax checks. Wrong answers count. There is no pause or in-session retry. Reloading loses the session. Record interruptions and abandoned attempts separately. Avoid rerunning until a favorable outcome appears.

## Interpretation after the trial

The [generator](generate.mjs) creates two separately shuffled pairs at the first start. Only the current pair is available for download. The second pair has different IDs, amounts and net. Each file has 51 records and the same two columns. [Construction checks](generate.test.mjs) independently reconstruct the answers from per-ID sums and compare the mix of changes and repeated groups. These are new inputs outside GapBench and the public examples. Do not inspect the generator or answer data before timing.

If the owner consents later, report both first attempts in milliseconds with both correctness flags, the tool versions and any interruption. Preserve errors. Only compare completion times when both submissions are complete and correct. One person in fixed order confounds method with practice, fatigue and familiarity. The tasks are structurally matched. Difficulty for humans is unmeasured. The page is a self-administered exercise and its file is editable.

## Optional five-minute volunteer script

The owner can invite up to three people independently. No one has been contacted for this task. Use the built-in synthetic sample. Keep these observations separate from the owner's timed tasks.

| Time | Facilitator prompt |
|---|---|
| 0–1 min | “Would you like to try a synthetic example for five minutes? You may stop at any time. I will take no recording or identifying details. May I keep anonymous notes about what was clear or confusing?” If consent is absent, stop without notes. |
| 1–2 min | “Select Try a sample. Would you accept this batch? Tell me which number you used.” |
| 2–3 min | “Show me the records you would investigate first. What do they tell you?” Observe whether the person can open the evidence without prompting. |
| 3–4 min | “Try a proposed change on a copy. What changed? Would you now accept the original?” |
| 4–5 min | “What would you check elsewhere before acting? What was unclear? May I publish the specific anonymous notes I just read back?” Remove any note without publication permission. |

If consent is given, record only task completion, assistance needed, a paraphrased observation agreed by the participant and whether publication was permitted. Use a quote only with explicit approval of its exact wording. No names, demographic details, account information, recording, real data or code contributions. Stop and discard notes on withdrawal.
