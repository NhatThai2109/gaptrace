# Build and check a release

[Release notes](release-notes.md) · [Run an extracted ZIP](downloads.md) · [Recover a deployment](rollback.md) · [S01 evidence](evidence/S01.md)

## Build from a reviewed revision

Use Git, Node 22.17.1, npm 11.10.1, Python 3.11+ and Google Chrome. Start with a fresh checkout of the reviewed commit in a trusted directory. Record the exact SHA. A branch can move. The release process has no need for customer data, signing keys or a global npm installation of GapTrace.

```sh
git status --short --branch
git rev-parse HEAD
npm ci --ignore-scripts --no-audit --no-fund
npm run check
python3 scripts/package-release.py dist/release
(cd dist/release && shasum -a 256 -c SHA256SUMS)
```

Choose a new output directory for each run. The [packager](../scripts/package-release.py) checks the clean checkout, rebuilds both hosts and uses explicit file lists. It tests the extracted CLI in a temporary directory, including a failed policy and a byte-for-byte certificate comparison. The existing independent verifier checks the original and an edited entry. A balanced substitution is checked both with and without the trusted digest. All twelve handoff hashes must match. The script compares each web file with the production build before publishing the output directory locally.

The CLI has a single bundled ECMAScript module with Node built-ins and third-party license notices. The verifier distribution contains the existing Python implementation, its schema, specification and both public test sets. The static package includes the production assets and licenses. It does not need the CLI to serve the worksheet.

## Inspect the evidence

- The [npm SBOM command](https://docs.npmjs.com/cli/v11/commands/npm-sbom/) reads the entire lockfile. The packager omits the optional creation time and random serial number for reproducible comparison. It uses the project name from the lockfile instead of the checkout directory. It requires every external package/version and every matching SHA-512 integrity value. A development dependency may be present in this inventory without being shipped to browsers.
- `build.json` is an **unsigned** build record. It lists the source SHA, lockfile hash, versions, platform, commands and output digests. `SHA256SUMS` also covers that record. Neither file authenticates its own publisher. Compare the assets against an independently retained list or reproduce the build from the reviewed source on the same toolchain. [GitHub attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations) require a separate trusted workflow.
- Recheck changes since the last history scan, advisory results, the permissions of any workflow and the actual CI revision. The CLI name stays local to the extracted directory. Never install a similarly named package to run the demo.

## Verify provenance

The [S01 workflow](../.github/workflows/s01-provenance.yml) builds on the S01 branch and the v1.0.0 tag. A separate signing job runs only for that tag in the project repository. It downloads the six files from the same workflow run and generates [GitHub build provenance](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations). It does not check out project code, push a release, change Pages or merge a PR. The signature covers the file digests, including `build.json`. Verify every asset, then compare the checksums.

With a recent GitHub CLI and the six downloaded assets in the current directory, supply the exact approved source SHA from the release record. A failed verification is a stop signal.

```sh
repo=NhatThai2109/gaptrace
for file in gaptrace-cli-1.0.0.zip gaptrace-verify-1.0.0.zip gaptrace-web-1.0.0.zip gaptrace.cdx.json build.json SHA256SUMS; do
  gh attestation verify "$file" --repo "$repo" \
    --signer-workflow "$repo/.github/workflows/s01-provenance.yml" \
    --source-ref refs/tags/v1.0.0 --source-digest "${APPROVED_SHA:?Set APPROVED_SHA first}" \
    --deny-self-hosted-runners || exit 1
done
shasum -a 256 -c SHA256SUMS
```

The GitHub CLI may require authentication to query attestations. The six release downloads are intended to open anonymously. A successful check identifies a build workflow and source. It cannot decide the business meaning of a submitted row.

## Publication boundary

The packager makes no tag, release, upload or deployment. The owner controls merges and approves publication separately. Use only a verified commit with green checks. Confirm the tag is unused. Record the release target, asset hashes and public URL. If a draft is used, verify each staged asset before publishing. Do not retarget an existing tag.

For Pages, record the previous commit and verify its tree before a separately approved update. Serve only the extracted web files and `.nojekyll`. Deploy in a new commit on `gh-pages`. Wait for the deployment to finish. From a matching production build run `node scripts/verify-pages.mjs`, which uses only synthetic data in a fresh Chrome context. Check the desktop and narrow views, the startup files, downloads and verifier verdicts. If any check fails, follow the [rollback procedure](rollback.md).

Use a signed-out connection to check the repository, tagged source, release notes, evidence, worksheet and every asset. Recheck the downloaded hashes and exercise the extracted commands. The private vulnerability intake intentionally requires sign-in. A public policy must remain readable without an account.
