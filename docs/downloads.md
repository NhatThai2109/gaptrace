# GapTrace 1.0.0 downloads

**Choose the tool you need.** Each ZIP opens into a separate directory. Extract it, open a terminal there and use the explicit file paths below. Keep the ZIP and extracted contents together with the release checksums. There is no global install. An unrelated package on PyPI also uses the command name `gaptrace`.

## Check the download

Use the release assets from the **NhatThai2109/gaptrace** GitHub repository. Save `SHA256SUMS` and compare its entry for each downloaded file with `shasum -a 256 FILE` (macOS), `sha256sum FILE` (Linux) or `Get-FileHash FILE -Algorithm SHA256` (PowerShell). If you downloaded all the listed files, `shasum -a 256 -c SHA256SUMS` checks them together. Stop on any difference.

The checksum list can detect a damaged download. An attacker who can replace a file and its adjacent checksum can replace both. Keep a separately trusted copy when authenticity matters. The build record identifies the source commit and tool versions. The CycloneDX inventory covers the full npm lockfile, including development and optional platform packages. The Python verifier uses only the standard library.

## Command line

Use the CLI ZIP with Node.js 22.17.1. No dependency installation or internet connection is needed after extraction. Start with the synthetic example.

```sh
node ./gaptrace.mjs --version
node ./gaptrace.mjs run samples/offset/a.csv samples/offset/b.csv --key event_id --measure amount
node ./gaptrace.mjs check samples/offset/gaptrace.yml --certificate claims.json
```

Expect `gaptrace 1.0.0 (engine 0.0.0)`. The engine identifier in the frozen certificates stays at 0.0.0. The release number identifies the product build. The report's scale is 2, net is `"0"` and grouped gross is `"25000"`. The last command deliberately exits **1** with FAIL. It creates `claims.json` for the failed batch. Use a new filename every time.

Run `node ./gaptrace.mjs --help` for flags. In usage messages, substitute `node ./gaptrace.mjs` for the command name. A successful `run` produces a report. A policy `check` can return PASS (0), FAIL (1), PASS_WITH_EXCEPTIONS (2) or INCONCLUSIVE (3). Inspect warnings and exceptions before any downstream decision.

## Independent verifier

Use the separate verifier ZIP with Python 3.11 or later. These examples use a POSIX shell. In the extracted verifier directory run the following command.

```sh
python3 ./gaptrace-verify samples/offset/certificate.json samples/offset/a.csv samples/offset/b.csv \
  --contract samples/offset/gaptrace.yml --expected-sha256 "$(cat samples/offset/trusted.sha256)"
```

On Windows use `py -3` and supply the 64 lowercase hex digits from the test file directly. Expect VERIFIED (exit 0). For the same test using the CLI's `claims.json`, supply its actual path as the first argument instead of `samples/offset/certificate.json`.

Omitting the digest returns CONSISTENT (exit 2) when the internal checks pass. In a copy, change the surplus entry's delta from `"12500"` to `"12501"` and check again without the digest. Expect INVALID (exit 1). Invocation or resource errors return 3. The included digest is a public test value. A real review requires an independently trusted certificate digest.

For a balanced reassignment, try the second specimen. The first command returns CONSISTENT (exit 2). The second returns INVALID (exit 1) because the reviewer retained a digest of the original pairing.

```sh
v=samples/equal
python3 ./gaptrace-verify "$v/reassigned.json" "$v/a.csv" "$v/b.csv"
python3 ./gaptrace-verify "$v/reassigned.json" "$v/a.csv" "$v/b.csv" \
  --expected-sha256 "$(cat "$v/trusted.sha256")"
```

## Worksheet

Extract the web ZIP and serve its directory from a trusted HTTPS origin or loopback. For a local trial with Python, run the following command inside the extracted web directory.

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765/` and choose **Try a sample**. Stop the server with Ctrl+C. Keep source files and reports **outside** the served directory. Choose **Simulate repairs → Remove copy · B2 → Run on copy**. Net becomes −125.00 and gross remains 125.00. Original files stay unchanged.

Keep real inputs, logs, certificates and reports private. Use only synthetic files in demonstrations. A matching certificate establishes accounting and byte consistency against a trusted digest. The reviewer still decides whether the events belong together and the batch meets policy.
