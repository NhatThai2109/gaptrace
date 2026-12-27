# ADR 003 · Keep input inside the user's environment

**Proposed for v1.** Financial exports can identify people even when no name is present. Use a static, self-contained React application on GitHub Pages. Load the worker and all assets before a file is selected. Read File objects or pasted text into a dedicated worker. Retain evidence in memory, page it to the view and release buffers on reset or cancellation. No uploads, remote fonts, lazy fetches during processing, analytics, service workers or persistent input cache.

Use strict Content Security Policy in the static document, including a deny-by-default connection policy. Restrict worker and script loading to bundled local assets. Escape text, neutralize spreadsheet formula prefixes and sanitize Markdown. Test actual network requests, including workers, during import, export, verification, failure and reset. Use synthetic data for all CI runs. A public CI log is an unsuitable destination for private evidence.

The CLI reads only explicitly selected files. Contracts name simple file basenames. Resolve within the chosen directory and reject symlink escapes and special files. Never execute SQL templates. Require an explicit download or file destination for sensitive output. Remove raw keys from certificates. Masking chosen columns does not make totals anonymous.

**Cost.** Browser memory limits and local device security remain real. Refuse oversize inputs, show a safe error and let the user clear all data. The host can observe the initial page request.
