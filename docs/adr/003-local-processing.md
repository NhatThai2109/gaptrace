# ADR 003 · Keep input inside the user's environment

**Proposed for v1.** Financial exports can identify people even when no name is present. Use a static, self-contained React application on GitHub Pages. Load the worker and all assets before a file is selected. Read File objects or pasted text into a dedicated worker. Retain evidence in memory, page it to the view and release buffers on reset or cancellation. No uploads, remote fonts, lazy fetches during processing, analytics, service workers or persistent input cache.

Use strict Content Security Policy in the static document, including a deny-by-default connection policy. Restrict worker and script loading to bundled local assets. Escape text, neutralize spreadsheet formula prefixes and sanitize Markdown. Test actual network requests, including workers, during import, export, verification, failure and reset. Use synthetic data for all CI runs. A public CI log is an unsuitable destination for private evidence.

The CLI reads only explicitly selected files. Contracts name simple file basenames. Resolve within the chosen directory and reject symlink escapes and special files. Never execute SQL templates. Require an explicit download or file destination for sensitive output. Remove raw keys from certificates. Masking chosen columns does not make totals anonymous.

**Cost.** Browser memory limits and local device security remain real. Refuse oversize inputs, show a safe error and let the user clear all data. The host can observe the initial page request.

## B05 implementation · 27 December 2026

The [production document](../../apps/web/index.html) restricts scripts and styles to its own origin and denies connections, form submissions and base URL changes. Vite bundles the worker code in the main script. A dedicated blob worker inherits the document policy and can restart without a second HTTP request. All font subsets are embedded in the stylesheet. No user content becomes an asset URL or script. Run the built preview to test this boundary.

The UI holds the selected File handles or paste text for column review. The [worker](../../apps/web/src/worker.ts) reads and validates the inputs, holds the parsed tables and sends headers, counts, suggestions, results and requested pages. Each page contains up to 20 keys or eight original records. The page can display sensitive cells. Clear the worksheet before sharing the screen. Cancellation and reset terminate the worker, retire its message handler and clear the UI. Browser-managed memory reclamation and device-level protections remain outside the application.

[Browser checks](../../scripts/browser.test.mjs) cover the production bundle, including reset, recovery and reading files offline. No service worker caches the page. The first visit and reload still require the static host. Export and verification checks remain with those later features.

## B11 · Reports and local files

Only an explicit export requests a file from the [worker](../../apps/web/src/worker.ts). The worker uses the entire successful ledger, independent of view filters. The page accepts a reply only for the current request, initiates a local download with a fixed filename and revokes the temporary object URL. Closing the dialog discards pending replies. A download request cannot confirm that the browser saved the file. Reset cannot erase a saved file.

The [CLI](../../apps/cli/src/index.ts) reads two explicitly named regular files. It rejects a final symlink, a non-regular input or a file over 64 MiB. Size and modification checks catch some concurrent changes. Supply stable local snapshots in a trusted directory. A parent directory can itself be a link. The CLI provides no filesystem sandbox. It renders before opening an output and creates a new file exclusively with mode 0600 on POSIX. An I/O failure may leave a partial destination. Check exit status before consuming output. Shell redirection can truncate files before the CLI starts, so prefer `--out`.

The [renderer](../../packages/reports/src/index.ts) excludes unmapped cells and filenames. JSON carries positions, row references, exact amounts and resolved settings, including any supplied periods. It omits source keys. The other two formats include original mapped keys. No format guarantees anonymity. Keep real exports outside the repository.

- CSV uses UTF-8, comma separators, doubled inner quotes, quoted data fields and CRLF records. Every key starts with a protective apostrophe, including keys with leading whitespace or invisible characters. Only generated decimal numbers can begin with a minus sign. Each A contribution negates the exact amount. B preserves the sign. Supporting references never add another row.
- Both text formats encode control characters, formatting characters, line separators and literal backslashes using `\uXXXX` per UTF-16 unit. CSV also encodes semicolons and pipes to guard against common alternate separators. For a programmatic CSV round trip, parse as comma-separated text, remove one leading apostrophe from the key and decode the escapes in a single pass. Never evaluate the result as a formula.
- Markdown puts keys inside fixed code spans and additionally encodes backticks, pipes, angle brackets and ampersands. Each source key stays in one cell. The static report includes no external assets.
- Import CSV columns as text. A spreadsheet can change precision, strip protective characters or reinterpret content when resaving. [Tests](../../tests/reports.test.ts) inspect generated text and reparse CSV. They do not establish behavior in every spreadsheet application or Markdown renderer. Reports are assembled in memory. Available memory can limit large exports.

## B13 · Certificate export

The [shared adapter](../../apps/shared/input.ts) keeps the bytes used for parsing in memory. Both hosts compute SHA-256 from that snapshot on an explicit certificate request. The host reads an optional contract as opaque bytes and rejects an empty file or a size over 1 MiB. A file contract supplies no executable content or policy settings. Reuse the CLI regular-file and exclusive output checks above. The browser worker requires access to Web Crypto, normally through HTTPS or loopback. A failed certificate export does not trigger an alternative download.

For a sample or pasted source, the [dialog](../../apps/web/src/Exports.tsx) offers a separate explicit plain-text download containing the exact accepted UTF-8 bytes. These originals can contain formulas, personal data and unescaped text. Use a plain-text viewer and keep them private. Line endings may already have changed when the browser accepted clipboard text. The certificate records what the worksheet actually read.

The [projection](../../packages/reports/src/certificate.ts) omits source names, paths, headers, key values, raw cells and annotations. Exact totals, deltas, hashes and positions can identify a record. Only export when disclosure is permitted. The document is unsigned. Retain a trusted digest separately for any later comparison.

## B17 · Output masking

Use [exact header names](../../packages/reports/src/masking.ts) and the confirmed mapping. Close each selection over matching names and corresponding roles, including overlaps. Keep the source rows, assignments, causes, amounts and certificate inputs unchanged. A hidden key becomes an entry number in the table and a fixed marker in text reports. Replace every selected evidence cell before returning it to the page. When event time is hidden, omit exported windows and offsets. Keep the finding and indicate a masked shift in the worksheet. Suppress category support counts when category is hidden.

An in-flight key preview uses a dedicated return channel. Close it when its settings change, on leaving review and on reset. Retire the old result before editing. Raw source downloads stop whenever any mask applies. A hidden amount allows only finding and review counts in the worksheet. No financial result or repair session remains accessible to later requests. Both CLI commands reject a hidden measure and an unknown mask. The [renderers](../../packages/reports/src/) also refuse hidden amounts. No partially redacted v1 certificate is issued.

This control assumes a trusted local application and applies to the selected outputs. It cannot remove prior disclosures, erase the original inputs, protect a compromised tab, detect duplicate information in unrelated free text or prevent inference from remaining values. Review headers and mapping privately. See the [walkthrough](../../README.md#mask-columns) and [observed checks](../evidence/B17.md).
