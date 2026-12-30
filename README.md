# GapTrace

A distributor submits three promotion claim lines totaling 230. The import also has three lines totaling 230. Would you pass the batch on for review?

In the [synthetic TradePulse case](docs/promotion-claims.md), the two differences cancel. The exact-key ledger shows where the 250 in offsetting differences came from.

| Event | Distributor rows | Staging rows | Staging minus submission | Current finding |
|---|---|---|---:|---|
| E01 | 1 | 1 | 0 | Matched posting |
| E01 | — | 2 | +125 | Identical surplus copy |
| E02 | 2 | — | −125 | Only in the submission |
| R03 | 3 | 3 | 0 | Matched credit |

**Net 0 · grouped gross 250.** The ledger locates 250 and explains 125 through a complete same-side copy. The two E01 copies are interchangeable. The missing E02 is located, and the reason for its absence remains open.

## Try the worksheet

Open the [public worksheet](https://nhatthai2109.github.io/gaptrace/) and choose **Try a sample**. Follow the waterfall from 230 to 355 and back to 230. Select **Duplicate copy** or **Only in A** to filter the entries. Open a key with Enter and press Escape to return. **Show all entries** restores the full list, including the matched credit. The data is synthetic. One display unit represents 1,000 VND.

**Review build.** The [R01 corrections](docs/05-review.md) are on the review branch. Pages still runs B17. On the live build, reselect masks after leaving the sample and check the source dates against the declared periods. Use the corrected local build for these cases.

The [signed-out check](docs/evidence/B17.md) covers the sample, file imports, paste, [masking](#mask-columns), [certificate export](#issue-a-certificate) and [verification](#verify-a-certificate). The worksheet can also [simulate repairs](#simulate-repairs) on a copy. Run [policy checks](#check-a-reconciliation-policy) with the CLI. For a local worksheet, follow the [installation instructions](#check-the-workspace) and use `npm run preview`.

![The TradePulse waterfall adds a duplicate of 125 and subtracts a missing 125, leaving 230 on each side](docs/evidence/b17/sample.png)

The table shows the signed change, grouped gross and running balance for each finding. A ring marks zero movement, even when differences within the finding cancel. Select **Edit columns** to change the mapping or grouping. See the [375 px view](docs/evidence/b12/mobile.png) and [E02 evidence](docs/evidence/b12/missing.png).

Select **Start over** to compare two UTF-8 CSV or TSV files or pasted tables. Check the delimiters and choose **Review columns**. Confirm the key, amount, number format, period and unit for each file.

- **Individual postings** pairs common records first. A duplicate requires an identical surplus copy of a paired row on the same side, including unmapped columns. Verify that the key represents a posting before drawing a business conclusion.
- **Opposite signs** flags two unambiguous individual postings of equal absolute value and opposite sign. In the [worked example](docs/evidence/B07.md), +80 and −80 cancel. Check the source conventions before correcting anything.
- **Constant factor** shows an exact B/A ratio when all comparable changes agree across at least three keys and two absolute amounts on each side. A weaker pattern stays a hint.
- **Rounding tolerance** starts at zero. Enter an absolute amount such as `0.01` using a decimal point. A difference within that threshold remains visible. Sign and factor observations take priority. See [six adjustments with equal totals](docs/evidence/B08.md) and the [two input files](fixtures/monetary/overlap/).
- **Event time and category** adds two optional fields to [the worksheet](docs/evidence/B09.md). Map the same event in both files. For a cutoff, confirm the exact reporting windows with UTC offsets. Start times are included and end times excluded. A shared time shift needs three distinct keys. A category absent from one export needs three independent keys and a shared match. Conflicting signals remain notes.
- **Totals by key** groups legitimate repeated lines. Equal totals with different underlying amounts still need review.
- **Key matching** preserves raw text by default. Preview trimming, Unicode NFC, ASCII case folding and removal of leading zeros. If two IDs from one file collapse into one key, every affected row stays unresolved. Choose **Use raw keys** and compare again to undo the change.

The worksheet runs locally in a worker after startup. Unmasked source cells are visible in evidence. Cancel or start over to clear the comparison. See the [B07 comparison](docs/evidence/MODEL_COMPARISON.md), [B06 checks](docs/evidence/B06.md) and [local processing boundary](docs/adr/003-local-processing.md). The browser accepts one key, one amount and optional event time and category per file. The CLI accepts the same comparison settings. The local build also supports [certificate checks](#verify-a-certificate).

## Mask columns

In **Review columns**, open **Mask columns** before changing key rules. For the synthetic sample, choose **Edit columns** first. Select `event_id` and compare again. Entries still link to the six rows. Their numbers replace the keys on screen, and Markdown and CSV show `[masked]`. Select `amount` to show counts only. Amounts, totals, row details, repair simulations and all downloads are then unavailable.

- Selecting a header hides its values in both files. Mapped counterparts follow automatically, even with different names. Check the selection after remapping. **Back to files** keeps the selection. Verify positions after changing files. If a chosen name disappears from both inputs on reload, all columns start hidden. **Start over** clears the selection.
- When any column is masked, raw sample and pasted-source downloads are off. Keep the originals separately. Unsigned certificates still include amounts, row positions and hashes when allowed.
- Masking limits the output of this comparison. The inputs, headers in the picker and manually entered settings remain available locally. A value repeated in an unrelated unselected column stays visible. Counts, findings and amounts can identify people or transactions. Earlier downloads and clipboard contents remain unchanged.

For `run` and `check`, repeat `--mask` with the exact header name as it appears in either file. Run this example after [building](#check-the-workspace).

```sh
out=$(mktemp -d)
./node_modules/.bin/gaptrace run fixtures/masking/a.csv fixtures/masking/b.csv \
  --key id --measure amount --trim --ascii-case \
  --mask id --mask note --mask category --mask when \
  --format markdown --out "$out/masked.md"
cat "$out/masked.md"
```

Expect zero net, 146389257.06 grouped gross and one unresolved group. See the [synthetic pair](fixtures/masking/README.md). An unknown header or masked amount stops the financial output with exit 3. `check` emits an inconclusive status and reason. Neither command creates a report or certificate in this case.

## Simulate repairs

**Removing the extra 125 exposes a missing 125.** Open the [worksheet](https://nhatthai2109.github.io/gaptrace/). Choose **Try a sample → Simulate repairs → Copy of B**. Select **Remove copy · B2** to keep B1. Check the prediction before choosing **Run on copy**.

| Measure | Original | Predicted | Rerun |
|---|---:|---:|---:|
| Staging total B | 230.00 | 105.00 | 105.00 |
| Net gap B − A | 0.00 | −125.00 | −125.00 |
| Grouped gross | 250.00 | — | 125.00 |

The prediction matched. E02 is still missing. Request a new export from the source owner. Clear the checkbox to undo the simulation. Switching sides or closing the dialog discards the plan. Downloads and certificates always describe the original comparison.

![Rerunning the TradePulse copy reproduces the predicted gap of minus 125 and still shows gross 125](docs/evidence/b16/rerun.png)

Try [three operations together](fixtures/repairs/README.md) to reverse a sign, convert units exactly and omit one surplus copy. See the [repair guide](docs/repairs.md) for prerequisites, SQL examples and the November cutoff counterexample. [Test evidence](docs/evidence/B16.md) includes the prediction, rerun and mobile view.

## How often is the suggested cause right?

[GapBench](bench/gapbench/README.md) scores two questions separately. On 1,584 held-out synthetic comparisons, the raw key baseline flagged 5,273 of 6,041 rows needing investigation. GapTrace marked all 6,041 with non-matched primary labels. Its [review filter](bench/gapbench/README.md#what-the-worksheet-shows) includes another 672 matched rows with warnings. Counting these, the filter reached 89.99% row precision versus 93.21% for the baseline. For the seven specific patterns, GapTrace achieved **72.14% precision and 71.96% recall by row**. Weighted by absolute source amount those figures were **97.93% and 42.02%**. Large unit conversions dominated the weighting.

All 1,032 pattern claims in the deliberately misleading family were wrong. In [one replay](bench/gapbench/README.md), a valid second sale looked like a duplicate. Ask for a transaction identifier before acting on a proposed removal. See [the full tables](bench/gapbench/README.md#holdout-results) and [scope limits](docs/04-test.md#gapbench). These results describe this generator and configuration only.

[Two published ONS releases](bench/ons/README.md) give a separate example of ten revised values across twelve months. The [human timing sheet](bench/trial/README.md) is ready for a later trial. No user timings or feedback have been collected.

## Export the comparison

With amounts visible, select **Export results** after a successful comparison. The worker exports every entry and match, even when you filter the list or move to another page. Close the dialog to discard a pending download. Files already downloaded stay on your device.

| Download | What the reviewer gets |
|---|---|
| [Markdown report](docs/evidence/b11/offset.md) | Exact totals, coverage, settings, warnings and one line per entry with original or masked keys and row numbers |
| Evidence CSV | One line per assigned source record with the original or masked key, amount, signed contribution and any supporting copy reference |
| [Ledger JSON](docs/evidence/b11/offset.json) | Versioned machine-readable settings, totals, entries and warnings without source keys, cell contents, paths or header names |

Treat reports as sensitive. Markdown and CSV include the mapped keys by default. JSON still exposes amounts and row references. For the evidence CSV, import as UTF-8 with a comma delimiter and text columns to preserve long numbers. Keys carry a protective apostrophe. See the [encoding rules and limits](docs/adr/003-local-processing.md#b11--reports-and-local-files) and [cross-host checks](docs/evidence/B11.md).

## Run the CLI

After [building](#check-the-workspace), use the local executable from the repository root. No global installation is required. `node apps/cli/dist/index.js` is equivalent to `./node_modules/.bin/gaptrace`.

```sh
./node_modules/.bin/gaptrace run fixtures/understand/offset/a.csv fixtures/understand/offset/b.csv --key event_id --measure amount
./node_modules/.bin/gaptrace --help
```

The default JSON uses integer strings. With `scale: 2`, `"25000"` represents 250.00. Net is B minus A. The sample returns a ready report with net zero and two differences. **Exit 0 means the report was produced.** Review the entries before accepting any batch. Default ledger JSON includes no certificate. Use `check` for a policy decision. Invalid inputs or arguments return exit 3 with an INCONCLUSIVE diagnostic on stderr and no report on stdout.

Use `--format markdown` or `--format csv` with `--out` and a **new** destination. An existing file is never overwritten. This example creates a fresh directory on macOS or Linux.

```sh
out=$(mktemp -d)
for format in markdown csv json; do
  ./node_modules/.bin/gaptrace run fixtures/understand/offset/a.csv fixtures/understand/offset/b.csv \
    --key event_id --measure amount --format "$format" --out "$out/offset.$format"
done
printf 'Reports saved in %s\n' "$out"
```

| Option | Meaning |
|---|---|
| `--key`, `--measure` | Required exact header names for both sides. Override B with `--key-b` or `--measure-b`. |
| `--mask HEADER` | Repeat to [hide columns](#mask-columns) on both sides in `run` or `check`. |
| `--delimiter-a`, `--delimiter-b` | `comma` or `tab`. A `.tsv` suffix selects tabs by default. All other suffixes default to commas. |
| `--decimal-a`, `--decimal-b` | `auto`, `dot` or `comma` per amount column. Ambiguity requires an explicit choice. |
| `--grain` | `posting` by default or `aggregate` for totals by key. |
| `--trim`, `--nfc`, `--ascii-case`, `--leading-zeros` | Independent opt-ins in this fixed order. Confirm the grouping before interpreting differences. |
| `--date`, `--category` | Optional event time and category headers. Override B with `--date-b` or `--category-b`. |
| `--window-a`, `--window-b` | Both required together with `--date` in posting mode. Use `START/END` with explicit offsets and an exclusive end. See the [November example](docs/evidence/B11.md#replay-the-comparisons). |
| `--tolerance` | Nonnegative absolute decimal in display units, posting mode only. Defaults to zero. |
| `--format`, `--out` | `json` by default to stdout or a new file. `markdown`, `csv` and `certificate` require a new file. |
| `--contract FILE` | Optional with `--format certificate` only. Hash a nonempty regular file up to 1 MiB. The bytes remain opaque. |

## Issue a certificate

In **Export results**, open **Reconciliation certificate** and choose **Download certificate**. To reproduce the promotion claim example below, attach [gaptrace.yml](fixtures/certificate/v1/offset/gaptrace.yml) first. For unmasked sample and pasted data, save the exact source text from the same dialog. The text files can contain raw formulas. Open them as plain text only.

Or run this example after [building](#check-the-workspace).

```sh
v=fixtures/certificate/v1/offset
out=$(mktemp -d)
./node_modules/.bin/gaptrace run "$v/a.csv" "$v/b.csv" --key event_id --measure amount \
  --format certificate --contract "$v/gaptrace.yml" --out "$out/certificate.json"
cmp "$v/certificate.json" "$out/certificate.json"
shasum -a 256 "$out/certificate.json"
```

Expect an exact match with the [frozen specimen](fixtures/certificate/v1/offset/certificate.json). Omit `--contract` for an ad hoc run. The certificate binds source and contract bytes, resolved parsing choices and row assignments. The contract supplies a hash only. For saved tab-separated text with a `.txt` extension, pass `--delimiter-a tab` or `--delimiter-b tab` as needed.

**Keep the original files and record the certificate’s SHA-256 separately.** The [equal-amount example](docs/evidence/B13.md#equal-amounts) shows why totals alone cannot detect every reassignment. This unsigned document exposes counts, amounts and positions. It omits source keys and notes. An exit of 0 indicates successful issuance. Use the checks below before reviewing the matching decisions. The [policy command](#check-a-reconciliation-policy) can issue a certificate for the same run.

## Verify a certificate

Select **Verify certificate** in the [worksheet](https://nhatthai2109.github.io/gaptrace/). Drop the certificate JSON and the original A and B files into their rows. Include the exact contract only if one was attached at export. **Check locally** runs a TypeScript worker. It shares the worksheet’s table and amount readers and recounts the submitted entries without running the matcher.

For an independent check, run [gaptrace-verify](verifier/gaptrace-verify) with [gaptrace_verify.py](verifier/gaptrace_verify.py) alongside it. Only Python 3.11+ and its standard library are needed. This example runs from the repository root without Node or a build.

```sh
v=fixtures/certificate/v1/offset
python3 verifier/gaptrace-verify "$v/certificate.json" "$v/a.csv" "$v/b.csv" \
  --contract "$v/gaptrace.yml" --expected-sha256 "$(cat "$v/trusted.sha256")"
```

The public hash above is a **test vector only**. In real reviews, supply a certificate SHA-256 you retained separately or received through a trusted channel. A digest delivered with an untrusted file can be replaced along with it. Keep the certificate and sources private.

| Result | Python exit | What to do |
|---|---:|---|
| VERIFIED | 0 | Files, row coverage and amounts check out against the supplied digest. Review the pairing, causes and business policy separately. |
| INVALID | 1 | Inspect the reason and obtain the original bytes again. |
| CONSISTENT | 2 | Internal checks passed without an external digest. Obtain one before relying on the exact assignments. |
| ERROR | 3 | Check the arguments, required files, access and [limits](docs/certificate-spec.md#3-certificate-bytes-and-structure). |

**Try a balanced substitution.** The two B rows in [this example](fixtures/certificate/v1/equal/) have equal amounts. Swapping their assignments preserves every total. The first command returns `CONSISTENT`. The second returns `INVALID` with reason `anchor`. Both nonzero exit codes are intentional. See the [B14 record](docs/evidence/B14.md) for the original, the substitution and the independent tests.

```sh
v=fixtures/certificate/v1/equal
python3 verifier/gaptrace-verify "$v/reassigned.json" "$v/a.csv" "$v/b.csv"
python3 verifier/gaptrace-verify "$v/reassigned.json" "$v/a.csv" "$v/b.csv" \
  --expected-sha256 "$(cat "$v/trusted.sha256")"
```

## Check a reconciliation policy

Two files can total **79.00 each** while a 5.00 increase and a 5.00 decrease move 10.00 in opposite directions. Try these [synthetic files](fixtures/policy/v1/README.md) after [building](#check-the-workspace). Run each command separately to observe its exit status.

```sh
v=fixtures/policy/v1
./node_modules/.bin/gaptrace check "$v/pass.yml"
./node_modules/.bin/gaptrace check "$v/fail.yml"
./node_modules/.bin/gaptrace check "$v/exception.yml" --as-of 2027-01-15
./node_modules/.bin/gaptrace check "$v/exception.yml"
```

| Contract and decision | CLI exit | Evidence |
|---|---:|---|
| `pass.yml` · PASS | 0 | 2 changed entries and 10.00 gross meet both limits. |
| `fail.yml` · FAIL | 1 | Gross exceeds 9.99 despite zero net. |
| `exception.yml` dated January 15 · PASS_WITH_EXCEPTIONS | 2 | Entry 1 is within its 5.00 cap on its final valid day. Entry 2 still counts against the limit. |
| `exception.yml` without a date · INCONCLUSIVE | 3 | No machine clock is used to infer the review date. |

On January 16 the exception is expired and the same inputs fail. In the JSON report, `scale` is 2, `gap` is `"0"` and `gross` is `"1000"` for all three conclusive decisions. The exception changes only the exposure left for policy checks. The [contract guide](docs/policy.md) explains the four exits, Git review, the local Action and how to verify a failed batch independently. These checks run on the CLI. The public worksheet remains at B12.

## Reproduce the ledger

After [installation](#check-the-workspace), run `npm test -- tests/dates.test.ts tests/category.test.ts tests/context.property.test.ts tests/factor.test.ts tests/rounding.test.ts tests/monetary.property.test.ts tests/sign.test.ts tests/sign-ledger.test.ts tests/identity.test.ts tests/identity.property.test.ts tests/ledger.test.ts tests/ledger.property.test.ts`. The [examples](tests/identity.test.ts) include the two claim files and the [ID collision](fixtures/understand/collision/).

Call [`buildLedger`](packages/engine/src/ledger.ts) with the result of `prepareTables`. Pass an optional second argument such as `{ grain: "aggregate", normalize: { leadingZeros: true } }` only after confirming the grouping. On `READY`, each entry has a single cause, a signed BigInt delta and two lists of one-based source record numbers. To look up data row 2 of source B, use `ledger.b.assignment[1]` to get its one-based entry number. The scale applies to all amounts. An `INCONCLUSIVE` result carries issues without a partial ledger.

For individual postings, pass `{ tolerance: "0.01" }` to check a one-cent difference at scale two. The returned `toleranceUnits` is a BigInt at the shared scale. When present, `entry.factor` records the reduced numerator and denominator, support count and whether magnitudes vary. Check `entry.cause` and the attached warnings to distinguish a hint from an explanation. See the [rule order and limitations](docs/adr/001-assignment.md#b08--factor-support-and-rounding-tolerance).

With `date` mapped on both sides, pass `{ windows: { a: { start, end }, b: { start, end } } }` only for known export periods. Use timestamps such as `2026-11-01T00:00:00+07:00`. A paired `date_cutoff` with `entry.shift` records a measured change in time. A one-sided `date_cutoff` records a window difference. A category support count can also appear on tentative entries. See [eligibility and controls](docs/adr/001-assignment.md#b09--event-time-and-absent-categories).

## Try the input checks

After the install below, run `npm test -- tests/input.test.ts tests/mapping.test.ts`. The [mapping examples](tests/mapping.test.ts) load both synthetic claim exports. Each sums to 230.00. Both copies of E01 remain available for the next step.

1. Call [`readInput`](apps/shared/input.ts) once per side with a `Uint8Array` or exact pasted text and either `"comma"` or `"tab"`. A successful read returns the original bytes and a table. A structural error returns only a diagnostic. Keep track of which side supplied the input.
2. Inspect [`suggestColumns(table)`](packages/engine/src/suggestions.ts). It uses header tokens, coverage, distinct strings and per-cell number syntax. Ties can return `null`. Verify the posting grain, period, measure and unit with the source owner.
3. Pass both successful tables and explicit one-based positions to [`prepareTables`](packages/engine/src/mapping.ts). For the sample, use `{ a: { keys: [1], measure: 2 }, b: { keys: [1], measure: 2 } }`. Override either side or select an ordered composite key. Optional format and scale settings follow the [amount API](docs/adr/002-exact-arithmetic.md).

`READY` at this point means the rows have aligned raw keys and exact numeric units. A zero gap can still hide offsetting differences. `INCONCLUSIVE` withholds totals until the issues are resolved. See [B03 checks and limits](docs/evidence/B03.md).

## Exact amounts

With no format override, the engine interprets each column as a whole. Two formats can express the same value. Ambiguous amounts block the result until a caller chooses the format.

| A | B | Engine outcome |
|---|---|---|
| `1.234,56` | `1,234.56` | Same amount, gap 0.00 |
| `9007199254740992.01` | `9007199254740992.02` | Gap +0.01 with no loss of precision |
| `1,234` and `-1,234` | `0` | Inconclusive despite equal totals. Each row has two possible values. |

See the [amount API and format rules](docs/adr/002-exact-arithmetic.md) and [B02 test results](docs/evidence/B02.md).

## Check the workspace

Use Node.js 22.17.1 (see [.nvmrc](.nvmrc)) and npm 10.9 or later. The full check and the seeded verifier cross-check also need Python 3.11+ on PATH as `python3`. The browser tests use an installed Google Chrome in a temporary profile. The lockfile was generated with npm 11.10.1. From the repository root, run the following commands.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
node apps/cli/dist/index.js --version
```

The last command prints `gaptrace 0.0.0`. Run `./node_modules/.bin/gaptrace --help` for the comparison flags. To try the production build on your computer, run `npm run preview` and open the loopback URL printed in the terminal. The worksheet is in `apps/web/dist/`. Use `npm run build` first if you skipped the full check.

| Command | Scope |
|---|---|
| `npm run lint` | Biome and the engine import guard |
| `npm run typecheck` | Strict engine, CLI, worker, browser and test profiles |
| `npm run test:boundary` | Negative import and ambient-global examples |
| `npm test -- tests/amount.test.ts` | Run the exact amount examples |
| `npm test -- tests/reports.test.ts` | Check CSV and Markdown encoding and evidence labels |
| `node --test --test-name-pattern=B11 scripts/smoke.test.mjs scripts/browser.test.mjs` | Compare built hosts, exports and error handling |
| `npm test -- tests/waterfall.test.ts` | Check grouping, balances, coverage and chart positions |
| `npm test` | All Vitest cases |
| `npm run build` | Bundle the two hosts using the same engine source |
| `npm run smoke` | Check both built outputs after a build |
| `node --test --test-name-pattern=B10 scripts/browser.test.mjs` | Run the nine B10 Chrome cases after building |
| `node --test --test-name-pattern=B13 scripts/browser.test.mjs scripts/smoke.test.mjs` | Check certificate downloads, originals and CLI file rules after building |
| `node --test --test-name-pattern=B12 scripts/browser.test.mjs` | Repeat the six Tier 1 comparisons and the masked Build checks locally |
| `npm run test:verifier` | Rebuild the 12-file handoff in a temporary directory and replay the independent Python tests |
| `npm test -- tests/verify.test.ts` | Exercise the TypeScript certificate checker |
| `node --test --test-name-pattern=B14 scripts/browser.test.mjs scripts/smoke.test.mjs` | Verify the built issuer with Python, then exercise local file selection, trust and cancellation in Chrome |
| `npm test -- tests/policy.test.ts tests/contract.test.ts` | Check strict YAML, calendar dates, gross limits and scoped exceptions |
| `node --test --test-name-pattern=B15 scripts/smoke.test.mjs` | Exercise four CLI exits and an independently verified policy failure after building |
| `npm run test:action` | Exercise the prepared composite Action decision step against synthetic local inputs |
| `npm test -- tests/repairs.test.ts tests/repair-session.test.ts` | Exercise exact predictions, fresh copies, overlapping and foreign edits, cutoff and page state |
| `node --test --test-name-pattern=B16 scripts/browser.test.mjs` | Check offline repair controls, SQL examples, original exports and stale reruns after building |
| `npm test -- tests/masking.test.ts` | Check linked headers, hidden time offsets and blocked financial renderers |
| `node --test --test-name-pattern=B17 scripts/browser.test.mjs scripts/smoke.test.mjs` | Check visible and hidden values on both built hosts |
| `npm test -- tests/crosscheck.test.ts --reporter=verbose` | Check 2,000 seeded input pairs and their variants against both certificate verifiers |
| `node --test --test-name-pattern=T01 scripts/browser.test.mjs scripts/smoke.test.mjs` | Exercise resource limits, offline recovery and policy failures after building |
| `npm run test:browser` | Exercise the built worksheet, offline operation and selected axe accessibility checks in Chrome |
| `npm run test:trial` | Check the two synthetic tasks and offline timer, including a wrong submission |
| `npm run check` | Run the full suite including a byte-for-byte replay of the committed GapBench scores |
| `npm run --silent gapbench` | Print both splits, primary labels, confusion counts and weights as JSON |
| `npm run --silent gapbench -- --case 3306004023 second-sale` | Replay a false duplicate with both CSVs and row-level predictions |
| `npm run trial` | Build the local timing sheet for a human comparison |

For an optional [performance measurement](docs/04-test.md#browser-timings), run `npm run --silent measure` after building. It generates synthetic files locally and prints JSON for one first run and five warm runs per size. On the test laptop the 100,000-row comparison per side took 565 ms on the first run and 534.9 ms at the warm median. The [test report](docs/04-test.md) explains the workload, safety checks and limitations.

To check the public site, build the [published source revision](docs/evidence/B17.md#replay) and run `node scripts/verify-pages.mjs`. This opt-in check fetches the worksheet from GitHub Pages. It stops on a build mismatch. A successful run prints a temporary directory containing synthetic screenshots and measurements. CI uses only the local preview.

## Architecture

- [Engine](packages/engine/src/) exposes pure TypeScript with ECMAScript library types only. It has no runtime package dependencies. Internal modules must use explicit relative imports, such as `./amount.js` for `amount.ts`.
- [Reports](packages/reports/src/) projects the ledger into three report formats and an [unsigned certificate](packages/reports/src/certificate.ts) for both hosts. The [shared adapter](apps/shared/) handles input and confirmed mappings.
- [CLI](apps/cli/src/) owns Node-specific code. [Worker](apps/web/src/) owns the browser worker boundary. Both use the private `@gaptrace/engine` workspace.
- The [independent verifier](verifier/) uses the Python standard library. The [browser checker](apps/web/src/verify.ts) shares the TypeScript input readers and runs in its own worker.
- [CI](.github/workflows/ci.yml) runs on pull requests and pushes to main once merged. It uses read-only repository contents, a standard runner and a locked installation. The read-only check has no deployment step or application secrets. The owner separately approved the [initial publication](docs/evidence/B05.md), the [Tier 1 update](docs/evidence/B12.md) and the [Build update](docs/evidence/B17.md) on the [static branch](https://github.com/NhatThai2109/gaptrace/tree/gh-pages).

Use synthetic fixtures in this public repository. Keep real exports outside the checkout. Review the [plan](docs/02-plan.md), [evidence index](docs/evidence/README.md) and [current task](docs/evidence/STATUS.md) for scope and known limitations.
