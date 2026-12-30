# GapTrace v1.0.0

Both exports have three rows and total 230. One extra posting and one omission cancel. The first GapTrace release lets a reviewer trace the two rows, test the proposed removal on a copy and check why the original batch fails policy.

## Pick a download

| File | Use it for | Prerequisite |
|---|---|---|
| `gaptrace-cli-1.0.0.zip` | Reconcile, export reports, issue certificates and check YAML policy | Node.js 22.17.1 |
| `gaptrace-verify-1.0.0.zip` | Verify assignments and amounts independently and replay two frozen samples | Python 3.11+ |
| `gaptrace-web-1.0.0.zip` | Serve the worksheet with its bundled worker and local fonts | Loopback or trusted HTTPS |
| `gaptrace.cdx.json` | Inspect the complete npm lockfile inventory, including build and optional packages | CycloneDX JSON reader |
| `build.json` and `SHA256SUMS` | Identify the build and check downloaded files | SHA-256 tool |

The CLI and verifier ZIPs include instructions, synthetic examples and licenses. Follow the [download guide](downloads.md) for checksum checks, the standalone commands and their expected exits. No package registry installation is needed to run them. Invoke the local CLI explicitly to avoid a name collision with a different package.

## Try the CLI

After extracting the CLI ZIP, open a terminal in its directory.

```sh
node ./gaptrace.mjs --version
node ./gaptrace.mjs run samples/offset/a.csv samples/offset/b.csv --key event_id --measure amount
node ./gaptrace.mjs check samples/offset/gaptrace.yml --certificate claims.json
```

The final command intentionally returns **FAIL, exit 1**. Both the extra 125 and the missing 125 exceed the approved limits. The independent verifier can still return VERIFIED for this certificate with the trusted test digest. Its testimony covers the files, assignment coverage and arithmetic. It does not decide why a posting is missing.

## What to watch

- This build includes [eight review corrections](05-review.md#findings-and-outcomes), including two false policy passes. The product version is 1.0.0. Version 1 of the certificate format retains the original engine identifier 0.0.0 so the frozen examples remain reproducible. Use the source revision and artifact digests to identify a build.
- Keep real exports, reports and digests private. The public sample is synthetic. The software performs no payment or ERP write. Grouping may conceal item-level movement. An identical second sale can appear to be a duplicate. Confirm with an independent posting ID before accepting a repair.
- Read the [evaluation](04-test.md), [security policy](../SECURITY.md) and [rollback procedure](rollback.md). The measured synthetic results do not establish time savings for users.
