# Roll back a GapTrace release

**Stop downstream use first.** A false clearance, leaked value, wrong source hash or failure to load the verified build warrants a hold. Save the affected version, commit and hashes privately. Notify the batch owner through the approved internal process. Never post real evidence to an issue.

## Static worksheet

Use a fresh, disposable clone of `gh-pages`. Keep the source checkout separate. Stop if someone else has deployed since the incident. Fetch the specific last known good revision from the deployment log and review its risks before restoring it. The example below uses the [B17 deployment](evidence/B17.md#published-revision).

```sh
git clone --single-branch --branch gh-pages https://github.com/NhatThai2109/gaptrace.git pages-recovery
cd pages-recovery
git status --short --branch
git rev-parse HEAD
good=e33c6b92b877af8d3a024c0f580cbe5c4601feb6
git restore --source="$good" --staged --worktree -- .
git diff --cached --stat
test "$(git write-tree)" = "$(git rev-parse "$good^{tree}")"
```

A matching tree includes the prior HTML, script, styles, icon, license notice and `.nojekyll`. A failed comparison is a stop signal. Inspect the staged diff. With separate deployment approval, record the rollback in a new commit and push normally. Do not move an existing tag or force-push a deployment. If the remote changed, reassess on a fresh clone.

After Pages finishes, use a fresh browser context and compare the served bytes with the expected source build. For this B17 recovery, run the following in a **separate clean source clone** with the [pinned tools](../README.md#check-the-workspace).

```sh
git checkout --detach 2d160db2e6511e6d4e9ac6c37f67d5607c29e369
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node scripts/verify-pages.mjs
```

Check both screen sizes, downloads, masking and certificate verdicts. A stale asset, unexpected request or unexpected result keeps the hold in place. The public site can remain cached during a deployment. A static rollback cannot erase downloaded reports or reverse a downstream decision.

**B17 predates the [review fixes](05-review.md).** It is a known fallback for the public synthetic demo. It has known warning and masking defects. Do not use it for sensitive data or revert a production policy gate to that code. If safety is in doubt, suspend the affected workflow and return to manual review.

## CLI and verifier

Do not overwrite or silently replace a distributed ZIP. Stop use of the affected build and mark the version as affected in the release notes after owner approval. Keep a private copy of the failing input together with its approved policy. For this first release there is no earlier supported CLI archive. Return to manual review, reproduce on synthetic data and prepare a new version. A verifier that confirms the arithmetic cannot approve a policy decision.

After a correction, verify fresh download checksums, rerun the independent verifier and repeat the strict failing sample in [the download guide](downloads.md). Review affected batches from the original snapshots before removing the hold.

## Rehearsal on 30 December 2026

An isolated clone started from `e33c6b9` with its remote removed. We staged the extracted candidate over the old tracked assets, including the removal of the prior hashed JavaScript. The candidate tree was `89b0617e92d0f5e677adfe56299e75e35e366f78`. A local Chrome replay exercised the staged files. Restoring every path and the index from B17 produced tree `8751588109c3709626c1b93c234b73021a16c578`, identical to B17. The working tree was clean. No rollback was pushed.

The same [browser checks](../scripts/tier1.mjs) ran against the [public baseline](evidence/s01/before.json), [local candidate](evidence/s01/candidate.json) and [local recovery](evidence/s01/restored.json). Each passed six comparisons and 22 download checks. The recovered assets and outcomes matched the baseline. This rehearsal did not test GitHub propagation during a live incident.
