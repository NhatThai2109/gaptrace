# Operating the GapTrace checks

Review the [regression drill](evidence/A01.md), [required claim check](evidence/A02.md) and [weekly maintenance prompt](weekly-maintenance.md). The schedules below start after the owner merges the workflows into `main`. [GitHub runs scheduled workflows on the default branch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Start times can slip. An inactive public repository can have its schedules disabled.

| Workflow | Vietnam time or event | Effect |
|---|---|---|
| [Nightly](../.github/workflows/nightly.yml) | Daily at 02:17, or Run workflow on `main` | Test frozen expectations. An isolated job can open one issue per outstanding signal. |
| [Dependency review](../.github/workflows/updates.yml) | Monday at 02:43, or Run workflow on `main` | Show the pinned and latest versions in the job summary. No changes to dependencies. |
| [Release rehearsal and Pages](../.github/workflows/delivery.yml) | Selected changes on `main`, or Run workflow there | Build and smoke-test packages. Keep a rehearsal artifact for seven days. Rebuilding the existing site requires explicit opt-in by the owner. |

## Triage a nightly failure

From [a clean source checkout](../README.md#check-the-workspace) of the failing revision with dependencies installed, use the following commands. The automation scripts first appear after v1.0.0.

```sh
npm run nightly
npm run nightly -- bench
npm run nightly -- verify
npm run test:automation
```

1. Open the linked run. The [runner](../scripts/automation/nightly.mjs) attempts both comparisons, even if one fails. An incomplete run fails the job. It does not claim a host verdict mismatch. Keep private files out of issues and CI.
2. For **GapBench**, inspect the development and holdout hit counts, then compare the complete output with the [frozen results](../bench/gapbench/results.json). The check covers both predictors and every metric. It ignores JSON formatting. A change can be an improvement. Review the [label and scoring rules](../bench/gapbench/protocol.md) before accepting it.
3. For **Verifier**, use the host, seed and variant to replay [the cross-check](../tests/crosscheck.test.ts) with `npm test -- tests/crosscheck.test.ts --reporter=verbose`. The oracle checks each host independently, including the permitted alternative reason for an amount change. If both hosts return the same wrong verdict, the comparison still fails.
4. A changed reference hash, missing interpreter, test timeout or missing report needs investigation in Actions. The notifier consumes only fixed drift signals from the read-only comparison job. It never executes project code or includes input data. An existing open issue from the Actions bot with the same title suppresses another. A maintainer reviews the evidence and closes the issue after a successful rerun.
5. Fix the cause and run both checks. To revise an expectation intentionally, show the previous and proposed results, explain the reason in a reviewed PR, and update the relevant pin in the same change. Never refresh a baseline merely to clear a failed job.

## Review dependency differences

The [report](../scripts/automation/dependencies.mjs) reads direct external npm pins from the lockfile's workspace entries. It resolves stable releases of the external GitHub Actions used by the workflows and root composite action to full commit SHAs. It shows abbreviated SHAs in the summary. A different latest release warrants a compatibility review. It need not suit the pinned Node version. Missing metadata fails the job. Transitive updates and security advisories are separate checks. No proposed version is installed.

## Rehearse or restore the existing deployment

A change to the root manifest, lockfile, packager or delivery workflow on `main` initiates packaging. In Actions, select **Release rehearsal and Pages** on `main` and leave **rebuild** unchecked to run it on demand. The workflow tests three ZIPs and creates the inventory, build record and checksums. It cannot publish releases, create tags or sign rehearsal files.

Only the owner may select **rebuild** on a fresh manual run with deployment approval. This option is specific to the already approved v1.0.0 source. The package job verifies the pinned manifest and web archive, then matches all three ZIPs and the inventory. The separate Pages job reads no project code. It checks the source settings, last successful build and branch tip, then [requests a build](https://docs.github.com/en/rest/pages/pages#request-a-github-pages-build) of that branch. The endpoint accepts no commit argument. Keep the branch and Pages settings unchanged throughout the request. The job rejects a stale build, a changed commit or a failure. A read-only job then tests the public worksheet with synthetic data.

If the replay fails, inspect the build and asset hashes before acting. Follow the [rollback guide](rollback.md) with separate approval for any new deployment. A failed check does not undo a live build. A future version requires new approval and reviewed pins.
