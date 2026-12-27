# GapTrace

A distributor submits three promotion claim lines totaling 230. The import also has three lines totaling 230. Would you pass the batch on for review?

In the [synthetic TradePulse case](docs/promotion-claims.md), the two differences cancel. The exact-key ledger shows where the 250 in offsetting differences came from.

| Event | Distributor rows | Staging rows | Staging minus submission | Current finding |
|---|---|---|---:|---|
| E01 | 1 | 1, 2 | +125 | Repeated key. Review the group. |
| E02 | 2 | — | −125 | Only in the submission |
| R03 | 3 | 3 | 0 | Matched credit |

**Net 0 · grouped gross 250.** The ledger locates 125 on E02. The other 125 stays in an unresolved group. A repeated ID alone cannot establish a duplicate import. No cause has been confirmed.

## Try the worksheet

[Open GapTrace](https://nhatthai2109.github.io/gaptrace/) and select **Try a sample**. Open **E01** to see A1, B1 and B2. Press Escape, then inspect **E02** to find the missing line. The sample is synthetic. One display unit represents 1,000 VND.

![The promotion claim sample shows two totals of 230.00, grouped gross 250.00 and an unresolved E01 group](docs/evidence/images/b05-claims.png)

For your own comparison, select **Start over**. Add two UTF-8 CSV or TSV files, or paste spreadsheet cells with headers. Confirm each delimiter. Select **Review columns**, check the raw key, amount and number format on each side, then select **Compare files**. Keys are case-sensitive and spaces matter. Different keys can look similar. Hidden formatting characters are escaped in the key list. Check the reporting period and units yourself.

The site loads static assets on first visit. The comparison then runs locally in a worker. Source cells are visible when inspecting evidence. Cancel or start over to clear the comparison. Use synthetic examples on shared screens. See the [browser test record](docs/evidence/B05.md) and [local processing boundary](docs/adr/003-local-processing.md).

**B05 scope.** One key and one amount per side. Other columns appear as evidence. The CLI still exposes only `--version`. Individual duplicate classification, normalization, exports and independent verification remain pending.

## Reproduce the ledger

After [installation](#check-the-workspace), run `npm test -- tests/ledger.test.ts tests/ledger.property.test.ts`. The [examples](tests/ledger.test.ts) include the two claim files. The [test record](docs/evidence/B04.md) explains the expected findings and limitations.

Call [`buildLedger`](packages/engine/src/ledger.ts) with the result of `prepareTables`. On `READY`, each entry has a single cause, a signed BigInt delta and two lists of one-based source record numbers. To look up data row 2 of source B, use `ledger.b.assignment[1]` to get its one-based entry number. The scale applies to all amounts. An `INCONCLUSIVE` result carries issues without a partial ledger.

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
| `npm test` | All Vitest cases |
| `npm run build` | Bundle the two hosts using the same engine source |
| `npm run smoke` | Check both built outputs after a build |
| `npm run test:browser` | Exercise the built worksheet, offline operation and selected axe accessibility checks in Chrome |
| `npm run check` | Run the full sequence above, using the whole Vitest suite once |

## Architecture

- [Engine](packages/engine/src/) exposes pure TypeScript with ECMAScript library types only. It has no runtime package dependencies. Internal modules must use explicit relative imports, such as `./amount.js` for `amount.ts`.
- [CLI](apps/cli/src/) owns Node-specific code. [Worker](apps/web/src/) owns the browser worker boundary. Both use the private `@gaptrace/engine` workspace.
- [CI](.github/workflows/ci.yml) runs on pull requests and pushes to main once merged. It uses read-only repository contents, a standard runner and a locked installation. The read-only check has no deployment step or application secrets. The owner approved a separate static [B05 publication](https://github.com/NhatThai2109/gaptrace/tree/gh-pages).

Use synthetic fixtures in this public repository. Keep real exports outside the checkout. Review the [plan](docs/02-plan.md), [evidence index](docs/evidence/README.md) and [current task](docs/evidence/STATUS.md) for scope and known limitations.
