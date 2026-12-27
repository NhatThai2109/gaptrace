# Reconciliation certificate v1

**Proposed interchange specification · 27 December 2026.** This document, `certificate-v1.schema.json` and the synthetic sample files are sufficient to write an independent checker in Python 3.11+ with only the standard library. Treat every file as untrusted bytes. The normative words MUST, SHOULD and MAY specify verification behavior. No network, installation, YAML parser, engine code or business rule registry is required.

## 1. What can be verified

The checker answers four questions. Do the supplied files match the recorded digests? Can all measures be read under the stated profile? Does the proposed partition count every record exactly once and balance each entry? Do the exact certificate bytes match a digest the reviewer already trusts?

A **VERIFIED** result establishes those four facts relative to a trusted certificate digest. **CONSISTENT** establishes the first three only. Neither establishes that the files are complete business records, the chosen columns are appropriate, the pairing or cause is correct, an exception is authorized, or a rule was applied faithfully. A person changing the inputs can also regenerate every untrusted digest. A trusted copy must come through a separate channel under the reviewer's control. The certificate is unsigned.

Even without names, amounts, counts and row positions can be sensitive. A singleton delta reveals a measure. Distribute files privately. Never include keys, cell text, source names, paths, header strings, error excerpts, free-text notes, owners or timestamps in the certificate. Decline certificate export if policy forbids disclosure of amounts or row positions.

## 2. Invocation and outcome

Proposed interface, with positional order fixed to certificate, A, B.

```text
gaptrace-verify certificate.json A.csv B.csv [--contract gaptrace.yml] [--expected-sha256 HEX]
```

Read regular files in binary mode without following instructions in them. An explicit expected digest is exactly 64 lowercase hexadecimal characters obtained independently of the submitted bundle. Compare it with SHA-256 of the entire certificate **as received**, including whitespace and any final line ending. The web view must visibly distinguish a user-supplied trusted value from an untrusted self-check. Never auto-trust an adjacent digest or a freshly computed value.

| Exit | Result | When |
|---:|---|---|
| 0 | VERIFIED | All checks pass and an external digest matches. |
| 1 | INVALID | Malformed content, unsupported data or any mismatch, including a supplied digest mismatch. |
| 2 | CONSISTENT | All internal checks pass and no expected digest was supplied. |
| 3 | ERROR | Bad invocation, missing required file, I/O failure or resource limit. |

Write one UTF-8 JSON object and a newline to stdout with only `result` and `reason`. Result is the uppercase token above. Reason is one of `ok`, `no_anchor`, `usage`, `io`, `limit`, `schema`, `anchor`, `contract`, `input`, `table`, `number`, `coverage`, `entry`, `total`. Fail closed. Do not echo input contents. For multiple failures any applicable failure reason is sufficient. Tests of individual checks should remove the anchor when necessary so a digest mismatch cannot hide a broken arithmetic check.

## 3. Certificate bytes and structure

The companion schema uses JSON Schema draft 2020-12. A standard-library checker MUST implement its small closed set of checks directly. Schema conformance alone is insufficient. Files are UTF-8 JSON without BOM. Reject duplicate object names at every level, unpaired surrogates, non-finite numbers, fractions and exponents in JSON numeric tokens, booleans passed as integers, unknown fields and unsupported versions. Match all string patterns to the entire decoded string, including the last character. Every array index used as a reference starts at 1.

For deterministic production, sort object keys by ASCII order at every depth, emit compact JSON with no spaces, ordinary unescaped ASCII tokens and decimal integers, and finish with one LF. Entries sort lexicographically by the numeric tuple `(first A row or 200001, first B row or 200001)`. Each row list is strictly increasing. A checker accepts alternate JSON whitespace and key order when the supplied byte digest permits them. Never reserialize before hashing.

| Field | Meaning |
|---|---|
| `version`, `engine` | Integer 1 and a three-part numeric release string. Engine version is informational. |
| `mode`, `contractHash` | Mode `file` binds exact bytes of a nonempty supplied contract. Mode `adhoc` binds the two literal bytes `{}` (hex 7b 7d, no newline) and forbids a contract argument. |
| `scale` | Shared number of decimal places, 0 through 12 inclusive. |
| `a`, `b` | Each contains `hash`, `delimiter`, `decimal`, `group`, `measure`, `keys`, `count`, `sum` and `assignment`. Column positions are one-based. |
| `entries` | Each contains `a` and `b` row lists, a closed `cause` token and `delta`. Position in this array is the entry ID. |
| `gap`, `gross` | Net and gross at the submitted grouping. |

All hashes are lowercase SHA-256 hex of original bytes without normalization, decompression or newline translation. A file contract is opaque to the checker. Its hash binds the bytes. The checker does not infer an effective configuration from YAML. The recorded numeric profile is authoritative for recounting. Reviewers must approve that profile separately. Changes to profile fields are covered by the trusted certificate digest.

**Limits.** Use 1 MiB = 1,048,576 bytes. Refuse a certificate over 128 MiB, a source over 64 MiB per side or a contract over 1 MiB. Reject tables outside 1–200,000 data records, 1–512 columns, or fields over 1 MiB of unescaped UTF-8. Bound nesting of JSON values to 12 containers. These are format limits. They do not promise that a device has sufficient memory.

## 4. Tables and amounts

1. Verify byte hashes first. For each table, remove one optional leading UTF-8 BOM for decoding only. Decode UTF-8 strictly. Reject NUL. Do not normalize Unicode. Treat pasted text as the exact UTF-8 file the application lets the user save. A later re-export from spreadsheet software can change its digest.
2. Select exactly one separator according to `delimiter` (`comma` = U+002C, `tab` = U+0009). Outside quotes only LF or CRLF ends a logical record. An unpaired CR outside quotes is invalid. EOF closes a pending record. A final record terminator adds no extra record. No blank records, preambles, comments or skipped lines. A blank record is an empty physical line outside quotes.
3. A field may be empty. An unquoted field cannot contain a quote, the separator, CR or LF. A quoted field starts with U+0022 as its first character. Inside it, doubled quotes yield a single quote and separators and line breaks are literal characters. A closing quote must be followed immediately by a separator, record end or EOF. Reject stray quotes, unterminated fields and padding outside quotes. A final separator introduces an empty last field.
4. The first logical record holds headers. Trim only ASCII spaces and tabs at both ends for header validation. Require nonempty and pairwise distinct header strings under exact comparison. Require the same field count in every record. Data row 1 follows the header, independent of physical line numbering.
5. Require both profiles to have the same positive key arity. All mapped positions exist and are distinct within each side, including the measure. A required key cell empty after trimming ASCII spaces and tabs is invalid. Preserve key text. The verifier makes no normalized key comparisons. Counts must equal actual data row counts.
6. For the measure only, strip outer ASCII spaces and tabs. Accept an optional ASCII minus then a nonempty integer and an optional fraction. Only ASCII digits. Integer part is either digits only or, if grouping is enabled, 1–3 digits followed by one or more groups of exactly three digits each prefixed by the grouping separator. Count at most 38 integer digits including leading zeros. Decimal is `dot` or `comma`. Group is `none`, `dot` or `comma` and must differ from decimal. A fraction requires the decimal separator and 1 to `scale` digits. At scale zero forbid a fraction. Reject blank, plus signs, exponents, currency symbols, misplaced separators, internal whitespace and extra precision, including trailing zeros beyond the scale.
7. Remove grouping marks. Right-pad the fraction with zeros to the shared scale. Convert to an arbitrary-precision integer as sign times (integer part times ten to the scale plus padded fractional digits). Empty fractional digits mean zero. Normalize negative zero to zero. Never use binary floats, locale defaults or rounding. At scale 2 with comma decimal and dot groups, `-1.234,5` becomes −123450 units.

Serialized monetary fields are base-ten **strings of integer units**, with no padding, separators, plus sign or negative zero. Zero is exactly `"0"`. Bound each magnitude to 56 digits. At scale 2 the string `"12500"` represents 125.00. There is no certification of a partial table. Any unreadable record prevents success.

## 5. Verification procedure

1. Check required files, limits, JSON shape, version, contract mode and any expected digest. Verify contract and source hashes. Parse both tables as above. Validate each declared count and independently sum the scaled amounts on each side.
2. Require at least one entry. Each entry must reference at least one row across the two sides. Check entry ordering, strictly increasing row lists and reference ranges before indexing. Cause is descriptive. No semantic matching decision depends on it.
3. Create two initially empty assignment arrays with one slot per data row. For entry number `j`, mark every referenced slot with `j` exactly once. Reject a second visit even if the repeated row contributes zero. Require each recomputed slot to match the supplied assignment for that row. Reject missing rows, extra slots, gaps, zero IDs and IDs beyond the last entry.
4. For each entry, recompute `delta = sum(B references) − sum(A references)` using only parsed source amounts. Compare with the entry string. Independently verify both side sums, `gap = sumB − sumA = sum(deltas)` and `gross = sum(abs(delta))`. Never take the absolute value before grouping.
5. Return the specified result. No verifier success implies a policy PASS. A valid certificate may describe a failed reconciliation. A group can hide offsets even when its gross is zero.

Two equal measures can exchange positions and still balance after both assignment arrays are updated. A digest of the original certificate kept separately detects this substitution. Without that anchor, a consistent alternative partition can legitimately return CONSISTENT. Even an anchored digest cannot establish that the original matching decision was correct.

## 6. Conformance examples

The sample folder contains two sets. Each file named `trusted.sha256` is a public **test vector only**. For the test, supply its 64 hex digits without the terminal LF. Production trust must come from a separate source.

| Sample or change | Expected result |
|---|---|
| `offset` with A, B, the supplied contract and expected digest | VERIFIED. Scale 2, both sums 23000, net 0, gross 25000. |
| Same files without the expected digest | CONSISTENT. |
| `equal` with A, B and expected digest, no contract | VERIFIED. Two pairs, net and gross 0. |
| Change E01 from 125.00 to 125.01 or append a byte to the contract | INVALID even without an anchor. |
| Change a single delta, duplicate a reference, drop a zero row or change an assignment only | INVALID even without an anchor. |
| Substitute `equal/reassigned.json` for `equal/certificate.json` using the original digest | INVALID. Without the digest the alternative is CONSISTENT. |
| Omit the required file contract, or pass a contract to the ad hoc case | ERROR for missing file or bad invocation. |
