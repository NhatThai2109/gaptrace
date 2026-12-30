# Reconciliation policy v1

A reviewer needs to know how much changed, how many entries changed and which approvals still apply. The [three example contracts](../fixtures/policy/v1/README.md) use the same two files to show why a net gap of zero cannot answer those questions.

## Run a check

After [building the CLI](../README.md#check-the-workspace), use this interface.

```text
gaptrace check CONTRACT.yml [--as-of YYYY-MM-DD] [--certificate NEW_FILE] [--mask HEADER]...
```

The CLI reads the two named files beside the contract. Use distinct regular files. A symbolic link as a source or contract and two paths to the same file are rejected. Each source is limited to 64 MiB, 200,000 data records and 512 columns. The contract limit is 1 MiB. Use trusted directories with stable contents. Source identity and permissions remain the reviewer's responsibility.

The command writes one JSON line to stdout. A conclusive result includes the engine and contract versions, SHA-256 of the original contract, the supplied date if present, scale, full entry count, net gap, grouped gross, unresolved count, applied entry IDs, remaining exposure and violations. Money is in exact integer units encoded as strings. At scale 2, `"500"` is 5.00. Even without source keys, paths, owner names or reasons, policy results can reveal amounts, counts and entry IDs. An optional certificate also contains source row positions. Keep them private.

| Exit | Policy | Review action |
|---|---|---|
| 3 | INCONCLUSIVE | Correct the invocation, mapping, dates, file access, document or data. No clearance can be inferred. |
| 1 | FAIL | Inspect unresolved groups, exception failures and cause limits. |
| 2 | PASS_WITH_EXCEPTIONS | Review the applied entry IDs. The Action blocks this by default. |
| 0 | PASS | The reviewed rules accept the submitted grouping without exceptions. |

`gaptrace run` still produces reports. Its `--contract` option binds opaque bytes during certificate export. Only `check` evaluates a policy. The [independent checker](../verifier/) also has a separate set of exits. No result authorizes a payment or proves a business explanation.

## Write a contract

Start from [pass.yml](../fixtures/policy/v1/pass.yml) or the [strict promotion claim contract](../fixtures/certificate/v1/offset/gaptrace.yml). Keep each exception in the same reviewed document as its limits. See the [closed schema](../schemas/contract-v1.schema.json) and [decision record](adr/005-governance.md).

- Use one UTF-8 YAML 1.2 core document. Version is integer `1`. Provide a nonblank owner, scale from 0 to 12 and quoted nonnegative tolerance. Write integers in ordinary decimal notation. Quote all money, dates and timestamps. Use a dot for policy money, without grouping, signs or excess precision. Counts are numeric integers.
- Duplicate or unknown keys, tags, aliases, anchors, merge keys, directives, multiple documents, implicit dates and non-printable raw characters are refused. Only the parser's view normalizes CR, LF and CRLF. Hashes cover the original bytes.
- Each of `sources.a` and `sources.b` specifies a simple CSV or TSV basename, `delimiter`, `decimal`, `group`, an ordered `keys` list and one `measure`. Use exact header text. Both lists need the same positive length. All mapped columns on a side must be distinct. The declared decimal mark and grouping mark must differ. Choose `none` to reject grouped numbers.
- Optional `date` and `category` mappings apply on both sides. Declared category cells must be nonblank. A quoted line break or a nonbreaking space alone is empty. Validation preserves nonblank text exactly. Dates need [supported timestamps](adr/001-assignment.md) with explicit offsets. If using reporting windows, give each side a `windowStart` and `windowEnd`. Every mapped timestamp must be inside its own half-open window. An invalid or missing required value produces INCONCLUSIVE.
- Raw posting keys are the default. To opt in, list `trim`, `nfc`, `ascii_fold` or `strip_zeros` under `normalize`. Their application order is fixed. Collisions remain unresolved. `grain: aggregate` compares per-key totals and cannot be combined with a positive tolerance or reporting windows. Grouped gross can hide within-key movement. Review the grain explicitly.
- Give `limits` and `exceptions` as lists, including `[]` when empty. A cause without a limit has zero gross and zero entries allowed. A positive tolerance only labels a rounding observation. To accept it, supply a limit or a valid exception.

## Review a decision

For each nonmatching cause, the gate compares **both** the remaining entry count and the sum of absolute entry deltas against the single `maxEntries` and `maxGross` pair. Equality is allowed. A zero-amount difference uses one entry. A collision or other unresolved group fails the gate even when gross is zero.

The [exception example](../fixtures/policy/v1/exception.yml) selects one entry using both exact source hashes, a one-based certificate entry number and a cause. Supply a nonblank owner and reason, a quoted absolute cap and an inclusive expiry date. Use a trusted UTC decision date for `--as-of`. A caller choosing an arbitrary earlier date can reproduce a past result. Production governance must control that argument.

| Violation | Meaning |
|---|---|
| `gross_limit` or `count_limit` | A cause exceeds the remaining allowance. |
| `unresolved` | At least one group lacks a safe assignment or explanation under the selected comparison. |
| `overlap` | More than one exception targets the same entry. Neither wins. |
| `expired` or `over_cap` | The review date is later than expiry or the absolute entry delta exceeds its cap. |
| `source_mismatch` | At least one source digest changed, including a line ending or record order. |
| `missing_target` or `cause_mismatch` | The selected entry is absent or has another cause. |

Only valid exceptions reduce the totals checked against limits. Applied IDs can still appear on FAIL if another condition blocks the batch. No exception changes a source, row assignment, net gap, grouped gross or certificate. Changing the contract can change entry numbering even if the two source files are unchanged. Review and reconfirm all exceptions whenever mappings, normalization, grain or rules change. Owner and reason fields record the review rationale. Authentication depends on Git access controls.

## Verify a blocked batch

The following synthetic replay expects the gate to return 1 and Python to return 0. Run from the repository root. The public digest is a test value. Use a separately trusted certificate digest for a real review.

```sh
v=fixtures/certificate/v1/offset
out=$(mktemp -d)
result_code=0
./node_modules/.bin/gaptrace check "$v/gaptrace.yml" \
  --certificate "$out/claims.json" || result_code=$?
test "$result_code" -eq 1
cmp "$v/certificate.json" "$out/claims.json"
python3 verifier/gaptrace-verify "$out/claims.json" "$v/a.csv" "$v/b.csv" \
  --contract "$v/gaptrace.yml" --expected-sha256 "$(cat "$v/trusted.sha256")"
```

The gate reports a duplicate and a missing claim. Each contributes 125.00 to gross. The certificate verifies the original arithmetic and assignments. `--certificate` requires a new path and never overwrites an existing file. An inconclusive comparison does not issue a certificate.

## Review through Git

[CODEOWNERS](../.github/CODEOWNERS) routes reviews of YAML, the schema, gate implementation, dependencies and workflow changes to the public repository owner once present on the base branch. An organization should assign a separate write-enabled review team, protect the ownership file and require code-owner review and a successful gate on the protected branch. GitHub documents the [base-branch and review requirements](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners). A solo author's approval is not independent review. B15 changed no repository setting.

For each policy change, inspect the original hashes, selected entries, signs, grouping, owner, expiry, cap, remaining exposure and the new decision. Include the reviewed contract revision and trusted decision date with the approval. Do not let a change to unreviewed data supply its own relaxed policy, approval date, runner code or exception opt-in.

## Reuse the Action

The [public v1.0.0 composite Action](https://github.com/NhatThai2109/gaptrace/blob/15a8ecf8ab119527bc114a0797dee54219cbe271/action.yml) runs on a Linux runner with Bash, Node 22.17.1 and npm 10.9 or later. It installs locked dependencies and builds the CLI inside the Action checkout. That step requires package registry access or a populated cache. The policy command reads local files and has no upload step. Inputs are passed through environment variables to an argument list. Only a constant decision label is printed by the gate. Absolute paths, parent traversal and symbolic links along the contract path are rejected.

Run `npm run test:action` after the local build. The tests execute the decision step with a temporary workspace and both passing and failing contracts. To try the same step from the repository root, run these examples in Bash.

```sh
export GITHUB_ACTION_PATH="$PWD" GITHUB_WORKSPACE="$PWD"
export GAPTRACE_AS_OF="" GAPTRACE_ALLOW_EXCEPTIONS=false
GAPTRACE_CONTRACT=fixtures/policy/v1/pass.yml node scripts/policy-action.mjs
result_code=0
GAPTRACE_CONTRACT=fixtures/policy/v1/fail.yml node scripts/policy-action.mjs || result_code=$?
test "$result_code" -eq 1
```

## Run the Action on a proposed batch

[See the two policy decisions](evidence/A02.md) or open the [complete caller](../examples/claim-gate.yml). Its only proposed change is `fixtures/pr/claims.csv`. It compares those bytes with a base-owned reference under the same strict contract. The Action is available through the public repository at the full commit SHA of [v1.0.0](https://github.com/NhatThai2109/gaptrace/releases/tag/v1.0.0).

1. In a trusted review branch, install the caller under `.github/workflows/` and change the branch filter to match your base. Keep the SHA pins and read-only permissions. Use [the reference](../fixtures/certificate/v1/offset/a.csv) and [contract](../fixtures/certificate/v1/offset/gaptrace.yml) at their existing paths for this synthetic example. Review all three files before accepting data.
2. From that base, propose only `fixtures/pr/claims.csv` as a regular file. Use the reference bytes for a pass or [the duplicate and missing claim](../fixtures/certificate/v1/offset/b.csv) for a failure. Never commit a private export. The job checks out the proposed merge with both parents, takes the policy and A from the base, and stages the head's CSV as B. It rejects other changes, missing candidates and symlinks.
3. To enforce the result, require **GapTrace claim policy** from the GitHub Actions app on the intended review branch. Verify the check is required on the PR. A red job alone need not prevent merging.

The final step uses the published Action directly. The caller must prepare the three regular files under `review/` first.

```yaml
- name: Check the proposed claims
  uses: NhatThai2109/gaptrace@15a8ecf8ab119527bc114a0797dee54219cbe271
  with:
    contract: review/gaptrace.yml
    allow-exceptions: "false"
```

PASS succeeds. PASS_WITH_EXCEPTIONS succeeds only with explicit `allow-exceptions: "true"` and a valid `as-of` date. FAIL and INCONCLUSIVE both stop the job. Read the constant decision label to distinguish a policy rejection from a runner or input error.

**Trust boundary.** The example is for controlled synthetic PRs. A `pull_request` workflow can itself change in a proposal. Requiring a job name from the Actions app does not authenticate its YAML. Review the workflow and permissions independently and protect the caller, policy and reference outside the check before using this pattern for untrusted changes. Avoid running untrusted code with secrets or write privileges. See [GitHub secure use](https://docs.github.com/en/actions/reference/security/secure-use) and [required status checks](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-status-checks-to-pass-before-merging).
