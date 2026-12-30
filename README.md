# GapTrace

**Both files have three rows. Both total 230. Should the batch pass?**

A distributor submitted promotion claims. The staging export repeats E01 and drops E02. A totals check misses both. GapTrace compares two local CSV or TSV files, accounts for every row and lets a reviewer test a correction on a copy.

[Open the live worksheet](https://nhatthai2109.github.io/gaptrace/) · [GitHub Releases](https://github.com/NhatThai2109/gaptrace/releases) · [Download guide](docs/downloads.md) · [Run from source](#check-the-workspace) · [Judge walkthrough](#the-60-second-walkthrough) · [Evidence index](docs/evidence/README.md) · [10-page PDF](docs/evidence/evidence-pack.pdf) · [Two-minute demo script](docs/demo-2min.md)

![Actual GapTrace worksheet. A starts at 230, an extra 125 brings the balance to 355 and a missing 125 returns B to 230. Grouped gross is 250.](docs/evidence/d01/waterfall.png)

**Hold this batch.** The net gap is zero. The two movements total 250 in absolute value. We can locate all 250 and support a copy pattern for 125. The files cannot tell us why E02 is absent. In this [synthetic TradePulse case](docs/promotion-claims.md), one unit represents 1,000 VND.

## The 60-second walkthrough

Have the worksheet and a terminal ready after [setup](#check-the-workspace). Times are presentation targets. Anyone can try the first three steps on the live site with no installation.

| Target | In the demo | What to look for |
|---|---|---|
| 0–10 s | Choose **Try a sample**. | Net 0.00, gross 250.00. |
| 10–25 s | Select **Duplicate copy**, open E01 entry 4, press Escape and **Show all entries**. Repeat for **Only in A** and E02. | Extra row B2 contributes +125. A2 contributes −125. Either E01 copy could be the original. |
| 25–40 s | Open **Simulate repairs**. Select **Remove copy · B2**. Predict the net, then **Run on copy**. | B falls to 105. Net becomes −125. Gross is still 125. Ask the source owner for E02. Close with Escape. |
| 40–60 s | In the terminal, run `node scripts/demo.mjs`. | The original certificate is `VERIFIED` with the test digest. Policy returns `FAIL`. A changed input and a one-cent edit to the certificate each return `INVALID`. |

The last step issues a fresh certificate, checks it with independent Python and alters temporary copies. It checks both mutations without a digest so the input and arithmetic checks must catch them. [Try the edits by hand](#verify-a-certificate).

**Which version?** The [published worksheet](docs/evidence/S01.md#published-release) serves v1.0.0 with all [eight review corrections](docs/05-review.md). Use the tagged CLI for the policy decision. The [two demonstration PRs](docs/evidence/A02.md) show how a later workflow uses this release.

## Check the workspace

Use a POSIX shell, Git, [Node.js 22.17.1](.nvmrc), npm 10.9+ and Python 3.11+ as `python3`. Install Google Chrome for the automated browser rehearsal and full tests. No API key, account or global GapTrace install is needed. The commands use the v1.0.0 release tag.

```sh
git clone --branch v1.0.0 --single-branch https://github.com/NhatThai2109/gaptrace.git
cd gaptrace
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node apps/cli/dist/index.js --version
node scripts/demo.mjs
```

Expect `gaptrace 1.0.0 (engine 0.0.0)`, one policy failure, a consistent and a verified check, and two rejected changes. The demo exits zero only when all expected results match. Keep this terminal in the repository root. In another terminal in the same directory run `npm run preview`, open the printed loopback URL and stop it with Ctrl+C when finished.

For the automated five-minute **scenario**, run `node docs/evidence/d01/replay.mjs` after building. It drives a separate local Chrome preview, goes offline after page load and prints elapsed milliseconds and a temporary directory with screenshots and `run.json`. For the full suite run `npm run check`. [Command reference and individual tests](docs/reference.md#check-the-workspace) · [Build the ZIPs](docs/ship.md)

## Run the CLI

```sh
./node_modules/.bin/gaptrace run fixtures/understand/offset/a.csv fixtures/understand/offset/b.csv --key event_id --measure amount
```

Exit 0 means a report was produced. The JSON encodes exact integer units. At scale 2, gross `"25000"` means 250.00. Use [check](#check-a-reconciliation-policy) for a decision. See [flags and output formats](docs/reference.md#run-the-cli).

## Five-minute judge walkthrough

Use the local build. Each label below is a suggested time in the presentation.

1. **0:00 · Ask for a decision.** Open `fixtures/certificate/v1/offset/a.csv` and `b.csv` as text. Each contains three data rows totaling 230.00. Would you advance the batch?
2. **0:35 · Trace the rows.** Follow the two evidence links in the [short walkthrough](#the-60-second-walkthrough). Matched E01 and the matched credit consume four rows. B2 and A2 each belong to one more entry. A matching total alone cannot show whether all rows were used exactly once.
3. **1:25 · Simulate repairs.** Remove B2 on a copy as above. Ask for the prediction before rerunning. Close the dialog to return to the originals.
4. **2:15 · Challenge the result.** Run `node scripts/demo.mjs`. Compare the policy decision to the independent certificate check. Changing A from 125.00 to 125.01 breaks the input check. Adding one cent to entry 4 breaks the arithmetic check. The browser steps below reproduce the second failure.
5. **3:20 · Test an ambiguous key.** Choose **Start over**. Load `a.csv` and `b.csv` from `fixtures/understand/collision/`. Choose **Review columns**, confirm `item_id` and `amount`, enable **Remove leading zeros** and choose **Compare files**. Inspect 17. Grouping 0017 and 017 yields 100 versus 105, gross 5. Pairing 60 with 70 and 40 with 35 gives gross 15. Reversing those pairs gives 55. Request a second key. The worksheet leaves the group unresolved.
6. **4:20 · Show a limit and a fix.** Compare [measured scores](#measured-accuracy). Run `npm run --silent gapbench -- --case 3306004023 second-sale`. B3 is a valid second sale labelled duplicate. This ambiguity remains. For a separate [corrected cutoff error](docs/05-review.md#findings-and-outcomes), run `npm test -- tests/dates.test.ts -t 'R01 a one-sided group'`. The regression guards against explaining a cutoff when another unmatched group undermines it. Finish with the [setup](#check-the-workspace) and [evidence](docs/evidence/README.md).

## How it works

One [TypeScript engine](packages/engine/src/) serves a browser worker and a CLI. It parses exact decimals, groups confirmed keys and assigns each source row once, including zeros. Each entry contributes its B amount minus its A amount. Gross sums absolute entry changes. One primary label carries the money. Supporting notes add nothing. [Worked ledger and rule order](docs/how-attribution-works.md) · [Architecture](docs/reference.md#architecture)

### Simulate repairs

Preview a supported removal, sign reversal or exact unit conversion. The engine predicts net before rerunning on a temporary copy. Only the rerun measures the new gross. Downloads refer to the originals. [Repair examples and limits](docs/repairs.md)

### Issue a certificate

For the sample, open **Export results → Reconciliation certificate**. Attach `fixtures/certificate/v1/offset/gaptrace.yml` as **Contract file** and choose **Download certificate**. Close the dialog. [CLI issuance](docs/reference.md#issue-a-certificate) · [Frozen format](docs/certificate-spec.md)

### Verify a certificate

Open **Verify certificate**. Choose the downloaded JSON and the exact `a.csv`, `b.csv` and `gaptrace.yml` in `fixtures/certificate/v1/offset/`. Paste only the 64 lowercase hexadecimal characters from `trusted.sha256` in that directory into **Trusted SHA-256**, without the trailing newline. Choose **Check locally**. Expect `VERIFIED`. Clear the digest and check again for `CONSISTENT`. In a copy of the JSON, change entry 4's `delta` from `"12500"` to `"12501"`. With the digest still blank, select the edited JSON and check again for `INVALID`.

The published digest is a test vector. Retain real digests separately. The browser shares input readers with the issuer. The [independent Python verifier](docs/certificate-guide.md) checks the bytes and accounting without deciding whether the cause or policy is correct.

### Check a reconciliation policy

```sh
./node_modules/.bin/gaptrace check fixtures/certificate/v1/offset/gaptrace.yml
```

Expect **exit 1** here. The strict contract blocks both differences. Exit 0 means PASS, 2 means PASS_WITH_EXCEPTIONS and 3 means INCONCLUSIVE. [Policy examples](docs/policy.md) · [Internal deployment and Git approval](docs/enterprise-adoption.md)

## Measured accuracy

On [1,584 synthetic holdouts](bench/gapbench/README.md#holdout-results) with 6,041 rows needing review, the worksheet exposes more issues and asks the reviewer to inspect more clean rows.

| Question | Precision | Recall |
|---|---:|---:|
| Does a raw-key baseline flag the right rows? | 93.21% | 87.29% |
| Does the worksheet review filter include the right rows? | 89.99% | 100% |
| Which rows have the correct specific pattern (seven possible)? | 72.14% | 71.96% |
| Same pattern question, weighted by absolute source amount | 97.93% | 42.02% |

The [post-scoring projection](bench/gapbench/README.md#what-the-worksheet-shows) applies the review filter to configured ledgers and includes 672 matched rows with warnings. GapTrace received richer settings than the raw-key baseline. Holdouts use fresh seeds from the same templates. All 1,032 pattern claims in the deliberately misleading family were wrong. Large conversions dominate amount weighting. [Public ONS revisions](bench/ons/README.md) illustrate real changes without labelled causes. [No user time savings or feedback have been measured.](bench/trial/README.md)

## Privacy and limits

The static host sees the page request. Comparison runs locally with no upload. Use synthetic files on the public demo. Keep confidential files and reports outside this repository. Work on a trusted local build and device. [Threat model](docs/security.md) · [Report a vulnerability privately](SECURITY.md)

### Mask columns

Open **Mask columns** in **Review columns** before comparing. Masking the amount switches to counts only. Keys in other columns, totals, row references and earlier downloads can still identify records. [Masking and export limits](docs/reference.md#mask-columns)

Confirm comparable units. The worksheet and `run` use one key and one measure per file, with optional event time and category. Each UTF-8 input accepts 1–200,000 data rows, up to 512 columns and 64 MiB. Amounts allow up to 38 integer digits and 12 fractional digits. Ambiguous formats need confirmation. Memory may limit smaller files. Grouping can hide item changes. No payment, deletion or ERP write is performed.

## How Codex was used

One participant chose the problem, set the scope and approved each stage. Codex built the engine and tests with scoped coding, audit and QA helpers. The lead integrated and committed the changes. Standalone Codex CLI sessions built and corrected the [independent verifier](docs/evidence/B14.md) in isolation. Fresh Codex reviewers found two false policy passes and an unsupported cutoff. [Corrections](docs/05-review.md) · [Stage record](docs/evidence/STAGES.md) · [Model choices and limits](docs/evidence/MODEL_LOG.md) · [Capability evidence](docs/evidence/CAPABILITIES.md)

[Passing and blocked PRs](docs/evidence/A02.md) · [Automation guide](docs/automation.md) · [Contributing](CONTRIBUTING.md) · [Change log](CHANGELOG.md) · [MIT license](LICENSE) · [Public data attribution](bench/ons/README.md)
