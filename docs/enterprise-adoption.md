# Using GapTrace inside a company

**Pilot one control.** Before passing a distributor's promotion claims to the next review, compare a read-only submission snapshot with the staging extract. Start in parallel with the existing control. Keep payment approval, exception ownership, retention and access management in company systems.

## Choose a deployment

| Path | What to deploy | Who uses it |
|---|---|---|
| Local worksheet | Build a reviewed revision using the [pinned setup](../README.md#check-the-workspace). Serve all of `apps/web/dist/`, including license notices, over internal HTTPS. Use loopback for local preview. Preserve the [content policy](../apps/web/index.html) and local worker support. | Analyst investigating source rows on a managed device |
| Batch gate | Build in an isolated environment with the lockfile. Run `node apps/cli/dist/index.js check` with a reviewed contract on a restricted runner. Keep logs private. | QA or finance operations evaluating the batch |
| Second check | Keep [both verifier files](../verifier/) together on a separate trusted workstation with Python 3.11+. Obtain the digest separately. | Reviewer checking the submitted files and accounting |

Before admitting real files, use the [sample export](../README.md#issue-a-certificate) and [verification check](../README.md#verify-a-certificate) on the actual deployment. Certificate operations require Web Crypto in a secure context. A page that opens over plain intranet HTTP can still fail those steps. The public demo uses synthetic data. These are deployment recommendations. This project supplies no managed hosting, identity service, ERP connector or organizational approval system.

## Follow one batch

1. **Freeze the inputs.** The source owner produces immutable A and B snapshots from the same business event, currency, period and grain. Record extraction details and row counts separately. Use stable regular files in a directory under the runner's control. Do not commit operational exports.
2. **Review the policy in private Git.** Start from the [strict contract](../fixtures/certificate/v1/offset/gaptrace.yml). Specify the two simple basenames, mappings, number formats, scale and any permitted limits. Review counts and absolute exposure together. Missing limits allow zero differences. Validate proposed changes on synthetic passing, failing and inconclusive fixtures.
3. **Separate authority.** Assign independent reviewers to policy, runner code, ownership rules and workflow changes. Require review on the protected base branch. Record the approved commit. The batch must never select its own revised limits, runner, date or exception switch. [Git review and example job](policy.md#review-through-git) explain prerequisites. The project has exercised its composite Action locally. A hosted policy gate remains unproven.
4. **Run the approved version.** Stage the exact approved YAML alongside the inputs in a restricted job directory. Supply a trusted UTC date if using exceptions. Keep stdout, the exit status and any certificate in private storage. The example below uses only public test files.
5. **Make the decision.** An independent reviewer checks evidence and [verifies the certificate](certificate-guide.md). Retain the approved revision, build identity, hashes, decision date, outcome and disposition under the organization's retention rules. Correct discrepancies upstream and repeat from new snapshots. Never feed a simulated repair to an ERP.

```sh
out=$(mktemp -d)
code=0
node apps/cli/dist/index.js check fixtures/certificate/v1/offset/gaptrace.yml \
  --certificate "$out/claims.json" > "$out/decision.json" || code=$?
printf 'Policy exit %s\n' "$code"
cat "$out/decision.json"
```

Expect **exit 1**. The two original differences remain in the certificate. For real jobs, handle status explicitly and block on a missing, malformed or inconsistent result. Adapt the following conservative release rule to the organization's review process.

| Policy result | Operational response |
|---|---|
| PASS · 0 | Eligible for downstream review under this contract. Check warnings before clearance. |
| FAIL · 1 | Hold. Reconcile each violation, request missing source evidence or correct the source. |
| PASS_WITH_EXCEPTIONS · 2 | Hold by default. Require separate authorization for each applied exception. |
| INCONCLUSIVE · 3 or unexpected failure | Stop. Correct access, mapping, dates or file integrity before retrying. |

**Exception example.** A reviewer may accept one entry capped at 5.00 through 15 January 2027 in the [synthetic example](../fixtures/policy/v1/exception.yml). Bind the exception to both source hashes, entry number and cause. Record the owner, reason and expiry. Recheck after any source or mapping change. The comparison stays intact. An exception only changes remaining policy exposure.

## Pilot boundaries

- Validate the [resource limits](../README.md#mask-columns) on the intended devices. Processing is in memory. Avoid arbitrary file splitting, which can hide repeated keys or change evidence thresholds.
- Challenge each supported pattern with a legitimate alternative. The [benchmark](../bench/gapbench/README.md) includes a second sale that appears identical to a duplicate. Compare reviewer decisions to an independently adjudicated sample before relying on local accuracy.
- Use a managed host, restricted filesystem and private logs. Exports can reveal amounts and references after masking. Follow the [data flow and threat model](security.md). No compliance certification or automatic authorization follows from a successful run.
- If a pilot gives an unexpected clearance, suspend the gate, preserve the snapshots and return to the prior manual control. Review the policy and code revision before restarting.
