# Two-minute demo · Would you release this batch?

One continuous decision in the [real worksheet](https://nhatthai2109.github.io/gaptrace/). Times are recording cues. Leave the final verdict on screen. The [walkthrough captures](evidence/D01.md#timed-rehearsal) use synthetic files.

## Before recording

- Follow [setup](../README.md#check-the-workspace) for v1.0.0. Open the [two inputs](../fixtures/certificate/v1/offset/) side by side and open the worksheet at **Try a sample**. Use a clean browser profile. Hide personal paths and notifications.
- Prepare another worksheet tab at **Verify certificate**. Load the fixture's `certificate.json`, `a.csv`, `b.csv` and `gaptrace.yml`. Paste the value from `trusted.sha256` without its newline. This public digest is a test vector.
- Open a separate copy of the certificate in an editor at the fourth object in `entries`. Find `"cause":"duplicate"`. Leave its `delta` at `"12500"` until the last shot. Queue `node scripts/demo.mjs` in a clean terminal. Show only its first two output lines until the last shot.
- Rehearse offline after startup with `node docs/evidence/d01/replay.mjs` in the built checkout. This checks the UI sequence and the independent CLI results. It does not time a presenter.

## Recording cues

| Time | Show | Say |
|---|---|---|
| 0:00–0:13 | Put the two CSVs beside each other. Point at the second data row. | “Would you release this promotion batch? Three rows on each side. Both total 230. But the staging file repeats E01 and leaves out E02.” |
| 0:13–0:30 | Choose **Try a sample**. Follow the [waterfall](evidence/d01/waterfall.png) up and back. | “GapTrace runs locally. The extra claim adds 125. The missing claim takes 125 away. Net is zero, yet absolute changes total 250. I would hold this batch.” |
| 0:30–0:46 | **Duplicate copy** → E01 entry 4 → Escape → **Show all entries**. Repeat with **Only in A** → E02. | “Here is B2. It matches another E01. Here is A2, with no E02 in staging. We can locate both differences. The files cannot tell us why E02 disappeared.” |
| 0:46–1:04 | **Simulate repairs** → **Remove copy · B2**. Pause on the prediction. Choose **Run on copy**. | “What if I remove the extra copy? The prediction is minus 125. The rerun confirms it. Staging now totals 105. I still need the original E02 record. Both source files are untouched.” |
| 1:04–1:21 | Escape. Run the queued command. Show `FAIL` and `VERIFIED`. Switch to the prepared tab and choose **Check locally**. | “I used Codex to build the ledger and an isolated session to build the Python checker. It verifies the original certificate against a saved digest. The batch still fails the policy.” |
| 1:21–1:36 | Clear **Trusted SHA-256**. Choose **Check locally** again. Highlight `CONSISTENT`. | “Without the saved digest, we can still check the arithmetic, but we lose the reference to the original certificate. Now watch what happens if I change one cent.” |
| 1:36–2:00 | In the copy change only entry 4's `delta` from `"12500"` to `"12501"` and save. Replace **Certificate JSON** with this copy. Keep both sources, the contract and the blank digest. Choose **Check locally**. Hold [the error](evidence/d01/invalid.png) for the final seconds. | “The totals in the source files have not moved. I changed just this entry. Even without a digest, the checker can add up the referenced rows. They disagree with my edit. The certificate is rejected. INVALID.” |

The browser check uses shared readers. The separate Python check runs in the terminal. The application does not approve payments or change business records.
