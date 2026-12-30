# Threat model and data flow

Protect source exports, identifiers, decisions and certificate integrity. Assume a file can contain malformed bytes, misleading amounts or active spreadsheet text. Trust the reviewed build, local device and stable working directory. Treat downloaded evidence as untrusted until checked. The public demo is for synthetic examples.

```mermaid
flowchart LR
  Host["Static host"] -->|Initial assets| UI["Local browser"]
  Files["Local A and B"] -->|Files or paste| UI
  UI -->|Bytes and confirmed settings| Worker["Local worker"]
  Worker -->|Results and requested evidence| UI
  UI -->|Explicit download| Output["Private reports or certificate"]
  Files --> CLI["Local CLI"]
  Git["Approved contract"] --> CLI
  CLI -->|Results and optional certificate| Output
  Output -->|Certificate| Verify["Independent local verifier"]
  Files --> Verify
  Git -->|If bound| Verify
  Trust["Separate trusted digest"] --> Verify
  Verify -->|Accounting verdict| Reviewer["Reviewer"]
  CLI -->|Policy outcome| Reviewer
```

| Threat | Control | Residual risk and action |
|---|---|---|
| Disclosure to a host or observer | The [built worksheet](adr/003-local-processing.md) bundles the worker and fonts. Its CSP sets `connect-src 'none'`. No analytics or input upload. Reset terminates the worker. | The host sees the initial visit and can serve changed code. Use a reviewed local build. Extensions, screen sharing, clipboard, saved downloads and memory reclamation are outside the worker. |
| Leakage through evidence | Mask columns before comparing. Masked amounts suppress financial downloads. Certificates omit raw keys. | Headers, repeated values elsewhere, counts, positions, hashes and amounts may identify records. Restrict access to outputs and logs. |
| Untrusted cells and large files | The reader rejects malformed tables and enforces [size limits](certificate-spec.md#3-certificate-bytes-and-structure). Text renderers escape controls. CSV keys carry an apostrophe. | Memory may run out. Import reports as text. Never evaluate source cells or run example SQL against production. Resaving can undo [spreadsheet protections](https://owasp.org/www-community/attacks/CSV_Injection). |
| Substituted inputs or proof | Regular-file checks, byte digests, complete membership checks and independent arithmetic. New output files only through CLI output options. | Use stable trusted directories. Shell redirection and concurrent file changes can bypass assumptions. Keep a separately trusted digest. An unsigned certificate cannot prove identity, business intent or completeness. |
| Weakened approval or unsafe execution | [Policy](policy.md) rejects unresolved groups. Review rules, exceptions and runner code separately. Project CI uses synthetic data and read-only repository permissions. | Enforce the approval process externally. Avoid untrusted jobs with access to private snapshots. Review [workflow security](https://docs.github.com/en/actions/reference/security/secure-use) before adapting examples. |

[Report privately](../SECURITY.md) · [Offline and resource tests](04-test.md) · [Review findings](05-review.md) · [Internal deployment](enterprise-adoption.md)
