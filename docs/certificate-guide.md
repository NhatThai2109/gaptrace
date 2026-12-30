# Review a certificate

A reviewer can check an issued partition without running the matcher. Keep three decisions separate.

| Question | Procedure | TradePulse |
|---|---|---|
| Do the files, assignments and sums agree? | Recount every referenced row using the certificate's parsing choices. | CONSISTENT without a trusted digest |
| Are these the exact certificate bytes I expected? | Also compare the certificate to a SHA-256 value retained independently. | VERIFIED with the public test value |
| Does the original batch meet the approved rules? | Evaluate the reviewed contract with `gaptrace check`. | FAIL even with a verified certificate |

The [v1 specification](certificate-spec.md) and [schema](../schemas/certificate-v1.schema.json) define the format. The [isolated Python implementation](../verifier/) uses the standard library. The browser checker shares table and amount readers with the issuer. Neither checker reruns matching, evaluates YAML or signs a document.

## Reproduce a handoff

1. Keep A, B, the contract if supplied and the certificate exactly as issued. Even a line-ending change matters. A pasted source is the text captured by the worksheet. Save that text when available. A later export may differ.
2. Retain the SHA-256 of the **certificate** in a separately controlled record at issuance. Send a reviewer the trusted value through an authenticated channel. An adjacent digest from the same untrusted sender gives no protection against replacement of both files.
3. From the repository root, try the public fixture with Python 3.11+. The adjacent digest below is for this test only.

```sh
v=fixtures/certificate/v1/offset
python3 verifier/gaptrace-verify "$v/certificate.json" "$v/a.csv" "$v/b.csv" \
  --contract "$v/gaptrace.yml" --expected-sha256 "$(cat "$v/trusted.sha256")"
```

Expect `{"result":"VERIFIED","reason":"ok"}` (field order is immaterial). With no attached contract omit `--contract`. With no separate digest omit `--expected-sha256`. Keep A and B in the original order. For fresh issuance see [CLI and browser export](reference.md#issue-a-certificate).

| Exit | Verifier result | Response |
|---:|---|---|
| 0 | VERIFIED | Review the pairing and explanation, then check the policy separately. |
| 1 | INVALID | Stop. Inspect the reason and request the originals again. |
| 2 | CONSISTENT | Internal checks passed. Retrieve the trusted digest before relying on the specific assignment. |
| 3 | ERROR | Check invocation, access, required files and [resource limits](certificate-spec.md#3-certificate-bytes-and-structure). |

## Test a claim

After [building](../README.md#check-the-workspace), run `node scripts/demo.mjs`. The CLI issues the same bytes as the frozen fixture when policy fails. The independent checker rejects an altered A file with reason `input` and an extra cent on the surplus entry with reason `entry`. Both negative checks omit the expected digest. An arithmetic mistake would otherwise be hidden by a simple byte mismatch.

A more subtle [equal-amount substitution](reference.md#verify-a-certificate) swaps the membership of two equally valued B rows. All sums still balance. A check without a digest returns CONSISTENT. With the original trusted digest it returns INVALID with reason `anchor`. This is why a screenshot of totals alone is insufficient.

A correct digest cannot tell whether a second sale was legitimate, the original extract was complete or the person approving an exception was authorized. The unsigned certificate exposes amounts, positions, counts and hashes. Use private storage and follow the [review procedure](enterprise-adoption.md).
