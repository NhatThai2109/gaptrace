# GapTrace

A distributor submits three promotion claim lines totaling 230. The import also has three lines totaling 230. Would you pass the batch on for review?

In the [synthetic TradePulse case](docs/promotion-claims.md), one line appears twice and another is absent. The two differences cancel. GapTrace aims to trace all 250 in offsetting differences to the source rows and let a second reviewer check the arithmetic.

**Build status · B02** — The TypeScript engine now reads signed decimal amounts and compares totals from two in-memory columns. File import, the worksheet and independent verification are still ahead. There is no hosted application or release yet.

## Exact amounts

With no format override, the engine interprets each column as a whole. Two formats can express the same value. Ambiguous amounts block the result until a caller chooses the format.

| A | B | Engine outcome |
|---|---|---|
| `1.234,56` | `1,234.56` | Same amount, gap 0.00 |
| `9007199254740992.01` | `9007199254740992.02` | Gap +0.01 with no loss of precision |
| `1,234` and `-1,234` | `0` | Inconclusive despite equal totals. Each row has two possible values. |

See the [amount API and format rules](docs/adr/002-exact-arithmetic.md) and [B02 test results](docs/evidence/B02.md).

## Check the workspace

Use Node.js 22.17.1 (see [.nvmrc](.nvmrc)) and npm 10.9 or later. The lockfile was generated with npm 11.10.1. From the repository root, run the following commands.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
node apps/cli/dist/index.js --version
```

The last command prints `gaptrace 0.0.0`. The development CLI accepts only `--version`. Vite also writes a worker bundle to `apps/web/dist/worker.js`. A smoke test captures the worker's ready message in a Node VM. Full browser tests will follow the first interactive worksheet.

| Command | Scope |
|---|---|
| `npm run lint` | Biome and the engine import guard |
| `npm run typecheck` | Strict engine, CLI, worker and test profiles |
| `npm run test:boundary` | Negative import and ambient-global examples |
| `npm test -- tests/amount.test.ts` | Run the exact amount examples |
| `npm test` | All Vitest cases |
| `npm run build` | Bundle the two hosts using the same engine source |
| `npm run smoke` | Check both built outputs after a build |
| `npm run check` | Run the full sequence above, using the whole Vitest suite once |

## Architecture

- [Engine](packages/engine/src/) exposes pure TypeScript with ECMAScript library types only. It has no runtime package dependencies. Internal modules must use explicit relative imports, such as `./amount.js` for `amount.ts`.
- [CLI](apps/cli/src/) owns Node-specific code. [Worker](apps/web/src/) owns the browser worker boundary. Both use the private `@gaptrace/engine` workspace.
- [CI](.github/workflows/ci.yml) runs on pull requests and pushes to main once merged. It uses read-only repository contents, a standard runner and a locked installation. No deployment step or application secrets are required.

Use synthetic fixtures in this public repository. Keep real exports outside the checkout. Review the [plan](docs/02-plan.md), [evidence index](docs/evidence/README.md) and [current task](docs/evidence/STATUS.md) for scope and known limitations.
