# ADR 005 · Review rules as files

**Implemented for local v1 checks in [B15](../evidence/B15.md).** Store a versioned `gaptrace.yml` with a reviewed exception list. Validate it against the [contract schema](../../schemas/contract-v1.schema.json) after parsing a single UTF-8 YAML document with the core scalar rules. Reject duplicate keys, tags, anchors, aliases, merge keys, implicit dates, extra documents and unknown properties. Keep monetary literals as quoted decimal strings. Validate actual calendar dates, matching key arity, distinct mapped columns, compatible separator choices, explicit offsets and ascending windows. Forbid limit amounts or tolerances that exceed the chosen scale. The default grain is posting and normalization defaults to empty.

Each cause has at most one limit on absolute entry deltas summed without cancellation and one count limit. Missing limits mean zero. An exception names an owner, reason, expiry, maximum absolute amount, cause, exact A and B byte digests and the one-based certificate entry number. Check that the entry is the reviewed cause. Reordering either file invalidates the exception. This narrow scope is deliberate for v1. Review any rule or mapping change together with its existing exceptions.

Require an explicit UTC `--as-of YYYY-MM-DD` for runs with exceptions. Expiry is inclusive. Refuse duplicate targets, missing targets, digest changes, wrong causes, stale exceptions and amounts above the cap. Subtract only valid exception entries before evaluating cause limits. Never remove their rows from gross, net, exports or the certificate. No exception may suppress a parse failure or an unresolved group.

| First applicable condition | Result | Exit |
|---|---|---:|
| Bad or incomplete input, missing configuration, invalid schema, absent required date or internal invariant failure | INCONCLUSIVE | 3 |
| Unresolved entry, conflicting, expired, stale or exceeded exception, or remaining cause limit breached | FAIL | 1 |
| No failure and at least one valid exception applied | PASS_WITH_EXCEPTIONS | 2 |
| No failure and no exception applied | PASS | 0 |

The reusable Action must interpret the status explicitly. Allow exit 2 only under an explicit caller policy. Block 1, 3, crashes and unknown results. Verification exit codes are a separate interface. Never use certificate success to approve policy.

Use CODEOWNERS for contracts, exceptions and workflow changes. Obtain approval before activating integrations or repository settings. A file can request review. Enforcing a review requires repository controls, and a solo author cannot manufacture independent approval. Record the actual settings and demonstrate failing and passing runs honestly.

**Cost.** New file versions need a fresh exception review. There is no cross-run blanket whitelist or hosted authorization service.

See GitHub's [CODEOWNERS guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners) for ownership and review requirements.

**Operating boundary.** [The CLI](../policy.md) checks the effective document and computes the ledger from the two original files. [The Action](../../action.yml) requires a separate caller opt-in for exceptional passes. The review date comes from the caller. Use a trusted workflow to supply it and review mappings, contract changes and exceptions together. A changed mapping can alter the meaning of an entry number for the same source bytes. Mandatory code-owner approval and hosted enforcement remain pending.
