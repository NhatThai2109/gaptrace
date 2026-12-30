import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parse } from "yaml";

const caller = parse(readFileSync("examples/claim-gate.yml", "utf8"));
const job = caller.jobs.claims;
const [checkout, node, stage, policy] = job.steps;
const release = "15a8ecf8ab119527bc114a0797dee54219cbe271";
const fixture = "fixtures/certificate/v1/offset";
const proposal = "fixtures/pr/claims.csv";

test("only the pinned Action decides the required check, without exception opt-in", () => {
  assert.deepEqual(caller.on, { pull_request: { branches: ["automate/a02-demo-base"] } });
  assert.deepEqual(caller.permissions, { contents: "read" });
  assert.equal(job.permissions, undefined);
  assert.equal(job.name, "GapTrace claim policy");
  assert.equal(job.steps.length, 4);
  assert.equal(job["continue-on-error"], undefined);
  assert.equal(job.if, undefined);
  assert.equal(checkout.with["persist-credentials"], false);
  assert.equal(checkout.with["fetch-depth"], 2);
  assert.equal(checkout.with.path, "proposal");
  assert.equal(node.with["package-manager-cache"], false);
  for (const step of [checkout, node, policy]) assert.match(step.uses, /@[0-9a-f]{40}$/);
  assert.deepEqual(policy, {
    name: "Check the proposed claims",
    uses: `NhatThai2109/gaptrace@${release}`,
    with: { contract: "review/gaptrace.yml", "allow-exceptions": "false" },
  });
  assert.doesNotMatch(stage.run, /\$\{\{/);
  assert.deepEqual(stage.env, {
    BASE: `\${{ github.event.pull_request.base.sha }}`,
    HEAD: `\${{ github.event.pull_request.head.sha }}`,
  });
});

// Build disposable Git trees without making any commits. The workflow reads
// blobs directly, so checkout filters and working tree edits cannot replace them.
function prepare(t, change) {
  const cwd = mkdtempSync(join(tmpdir(), "claim gate "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const repo = join(cwd, "proposal");
  const env = { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  const git = (...args) => execFileSync("git", args, { cwd: repo, env, encoding: "utf8" }).trim();
  mkdirSync(join(repo, fixture), { recursive: true });
  git("init", "--quiet");
  for (const name of ["gaptrace.yml", "a.csv"]) {
    writeFileSync(join(repo, fixture, name), readFileSync(join(fixture, name)));
  }
  git("add", ".");
  const base = git("write-tree");
  mkdirSync(join(repo, "fixtures/pr"), { recursive: true });
  change(join(repo, proposal), repo);
  git("add", ".");
  const head = git("write-tree");
  writeFileSync(join(repo, fixture, "gaptrace.yml"), "untrusted working copy");
  const result = spawnSync("bash", ["-e", "-c", stage.run], {
    cwd,
    env: { ...env, BASE: base, HEAD: head },
    encoding: "utf8",
  });
  return { result, read: (name) => readFileSync(join(cwd, "review", name)) };
}

test("use the exact reviewed files and preserve either proposed CSV byte for byte", (t) => {
  for (const candidate of ["a.csv", "b.csv"]) {
    const bytes = readFileSync(join(fixture, candidate));
    const { result, read } = prepare(t, (path) => writeFileSync(path, bytes));
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(read("b.csv"), bytes);
    for (const file of ["a.csv", "gaptrace.yml"]) {
      assert.deepEqual(read(file), readFileSync(join(fixture, file)));
    }
    assert.equal(result.stdout, "");
  }
});

test("block a policy change or a second submitted path before evaluating claims", (t) => {
  for (const extra of [`${fixture}/gaptrace.yml`, `${fixture}/a.csv`, "unrelated.txt"]) {
    const { result } = prepare(t, (path, root) => {
      writeFileSync(path, "event_id,amount\nE01,125.00\n");
      writeFileSync(join(root, extra), "replacement");
    });
    assert.equal(result.status, 1);
  }
});

test("a symlink or absent candidate cannot pass staging", (t) => {
  for (const change of [() => {}, (path) => symlinkSync("../certificate/v1/offset/a.csv", path)]) {
    assert.equal(prepare(t, change).result.status, 1);
  }
});
