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

The [public worksheet](https://nhatthai2109.github.io/gaptrace/) still runs [B05](docs/evidence/B05.md), where E01 stays unresolved. To try [**B10**](docs/evidence/B10.md) on this branch, follow the [installation instructions](#check-the-workspace), then run `npm run preview`. Choose **Try a sample**. Follow the waterfall from 230 to 355 and back to 230. Select **Duplicate copy** or **Only in A** to filter the entries. Open a key with Enter and press Escape to return. **Show all entries** restores the full list, including the matched credit. The data is synthetic. One display unit represents 1,000 VND.

![The TradePulse waterfall adds a duplicate of 125 and subtracts a missing 125, leaving 230 on each side](docs/evidence/images/b10-waterfall.png)

The table shows the signed change, grouped gross and running balance for each finding. A ring marks zero movement, even when differences within the finding cancel. Select **Edit columns** to change the mapping or grouping. See the [375 px view](docs/evidence/images/b10-mobile.png) and [E02 evidence](docs/evidence/images/b10-e02.png).

Select **Start over** to compare two UTF-8 CSV or TSV files or pasted tables. Check the delimiters and choose **Review columns**. Confirm the key, amount, number format, period and unit for each file.

- **Individual postings** pairs common records first. A duplicate requires an identical surplus copy of a paired row on the same side, including unmapped columns. Verify that the key represents a posting before drawing a business conclusion.
- **Opposite signs** flags two unambiguous individual postings of equal absolute value and opposite sign. In the [worked example](docs/evidence/B07.md), +80 and −80 cancel. Check the source conventions before correcting anything.
- **Constant factor** shows an exact B/A ratio when all comparable changes agree across at least three keys and two absolute amounts on each side. A weaker pattern stays a hint.
- **Rounding tolerance** starts at zero. Enter an absolute amount such as `0.01` using a decimal point. A difference within that threshold remains visible. Sign and factor observations take priority. See [six adjustments with equal totals](docs/evidence/B08.md) and the [two input files](fixtures/monetary/overlap/).
- **Event time and category** adds two optional fields to [the local worksheet](docs/evidence/B09.md). Map the same event in both files. For a cutoff, confirm the exact reporting windows with UTC offsets. Start times are included and end times excluded. A shared time shift needs three distinct keys. A category absent from one export needs three independent keys and a shared match. Conflicting signals remain notes.
- **Totals by key** groups legitimate repeated lines. Equal totals with different underlying amounts still need review.
- **Key matching** preserves raw text by default. Preview trimming, Unicode NFC, ASCII case folding and removal of leading zeros. If two IDs from one file collapse into one key, every affected row stays unresolved. Choose **Use raw keys** and compare again to undo the change.

The worksheet runs locally in a worker after startup. Source cells are visible in evidence. Cancel or start over to clear the comparison. See the [B07 comparison](docs/evidence/MODEL_COMPARISON.md), [B06 checks](docs/evidence/B06.md) and [local processing boundary](docs/adr/003-local-processing.md). The browser accepts one key, one amount and optional event time and category per file. The CLI still exposes only `--version`. Exports, repairs and independent verification remain pending.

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

Use Node.js 22.17.1 (see [.nvmrc](.nvmrc)) and npm 10.9 or later. The browser tests use an installed Google Chrome in a temporary profile. The lockfile was generated with npm 11.10.1. From the repository root, run the following commands.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
node apps/cli/dist/index.js --version
```

The last command prints `gaptrace 0.0.0`. The development CLI accepts only `--version`. To try the production build on your computer, run `npm run preview` and open the loopback URL printed in the terminal. The worksheet is in `apps/web/dist/`. Use `npm run build` first if you skipped the full check.

| Command | Scope |
|---|---|
| `npm run lint` | Biome and the engine import guard |
| `npm run typecheck` | Strict engine, CLI, worker, browser and test profiles |
| `npm run test:boundary` | Negative import and ambient-global examples |
| `npm test -- tests/amount.test.ts` | Run the exact amount examples |
| `npm test -- tests/waterfall.test.ts` | Check grouping, balances, coverage and chart positions |
| `npm test` | All Vitest cases |
| `npm run build` | Bundle the two hosts using the same engine source |
| `npm run smoke` | Check both built outputs after a build |
| `node --test --test-name-pattern=B10 scripts/browser.test.mjs` | Run the nine B10 Chrome cases after building |
| `npm run test:browser` | Exercise the built worksheet, offline operation and selected axe accessibility checks in Chrome |
| `npm run check` | Run the full sequence above, using the whole Vitest suite once |

## Architecture

- [Engine](packages/engine/src/) exposes pure TypeScript with ECMAScript library types only. It has no runtime package dependencies. Internal modules must use explicit relative imports, such as `./amount.js` for `amount.ts`.
- [CLI](apps/cli/src/) owns Node-specific code. [Worker](apps/web/src/) owns the browser worker boundary. Both use the private `@gaptrace/engine` workspace.
- [CI](.github/workflows/ci.yml) runs on pull requests and pushes to main once merged. It uses read-only repository contents, a standard runner and a locked installation. The read-only check has no deployment step or application secrets. The owner approved a separate static [B05 publication](https://github.com/NhatThai2109/gaptrace/tree/gh-pages).

Use synthetic fixtures in this public repository. Keep real exports outside the checkout. Review the [plan](docs/02-plan.md), [evidence index](docs/evidence/README.md) and [current task](docs/evidence/STATUS.md) for scope and known limitations.
