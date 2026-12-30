import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parse } from "yaml";
import { interpret } from "./policy-action-result.mjs";

const metadata = parse(readFileSync("action.yml", "utf8"));
const [build, check] = metadata.runs.steps;
test("B15 composite uses its pinned source tree with no interpolated shell arguments", () => {
  assert.equal(metadata.runs.using, "composite");
  assert.equal(metadata.runs.steps.length, 2);
  assert.equal(metadata.inputs["allow-exceptions"].default, "false");
  assert.equal(metadata.inputs.contract.required, true);
  for (const step of [build, check]) {
    assert.equal(step.shell, "bash");
    assert.doesNotMatch(step.run, /\$\{\{/);
    assert.equal(spawnSync("bash", ["-n", "-c", step.run]).status, 0);
  }
  assert.match(build.run, /cd "\$GITHUB_ACTION_PATH"/);
  assert.match(build.run, /npm ci --ignore-scripts --no-audit --no-fund/);
  const input = (name) => `\${{ inputs.${name} }}`;
  assert.deepEqual(check.env, {
    GAPTRACE_CONTRACT: input("contract"),
    GAPTRACE_AS_OF: input("as-of"),
    GAPTRACE_ALLOW_EXCEPTIONS: input("allow-exceptions"),
  });
});
test("B15 action blocks unexpected output, process failure and mismatched exit codes", () => {
  const report = { status: "PASS", version: 1, unresolved: 0, applied: [], violations: [] };
  const child = { status: 0, signal: null, stdout: JSON.stringify(report), stderr: "" };
  assert.equal(interpret(child, false), "PASS");
  for (const changed of [
    { status: 2 },
    { status: null },
    { status: 1 },
    { signal: "SIGKILL" },
    { error: new Error("stopped") },
    { stderr: "unexpected" },
    { stdout: "PASS" },
    { stdout: "" },
    { stdout: "{}" },
    { stdout: '{"status":"PASS"}' },
    ...[{ status: "UNKNOWN" }, { unresolved: 1 }, { applied: [1] }, { violations: [{}] }].map(
      (edit) => ({ stdout: JSON.stringify({ ...report, ...edit }) }),
    ),
  ])
    assert.equal(interpret({ ...child, ...changed }, true), "INCONCLUSIVE");
});
test("B15 exact composite decision step handles both outcomes, opt-in and path boundaries", (t) => {
  const parent = mkdtempSync(join(tmpdir(), "gate example "));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = join(parent, "checkout");
  const folder = join(root, "policy demo");
  mkdirSync(folder, { recursive: true });
  for (const file of ["a.csv", "b.csv", "pass.yml", "fail.yml", "exception.yml"])
    copyFileSync(join("fixtures/policy/v1", file), join(folder, file));
  symlinkSync(folder, join(root, "linked"));
  const run = (file, asOf = "", allow = "false") => {
    const result = spawnSync("bash", ["-eo", "pipefail", "-c", check.run], {
      cwd: root,
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        GITHUB_ACTION_PATH: process.cwd(),
        GITHUB_WORKSPACE: root,
        GAPTRACE_CONTRACT: file,
        GAPTRACE_AS_OF: asOf,
        GAPTRACE_ALLOW_EXCEPTIONS: allow,
      },
    });
    assert.equal(result.stderr, "");
    return [result.status, result.stdout.trim()];
  };
  assert.deepEqual(run("policy demo/pass.yml"), [0, "GapTrace policy · PASS"]);
  assert.deepEqual(run("policy demo/fail.yml"), [1, "GapTrace policy · FAIL"]);
  const exception = "policy demo/exception.yml";
  assert.deepEqual(run(exception, "2027-01-15"), [
    1,
    "GapTrace policy · PASS_WITH_EXCEPTIONS (blocked)",
  ]);
  assert.deepEqual(run(exception, "2027-01-15", "true"), [
    0,
    "GapTrace policy · PASS_WITH_EXCEPTIONS",
  ]);
  assert.deepEqual(run(exception, "2027-01-16", "true"), [1, "GapTrace policy · FAIL"]);
  for (const args of [
    [exception],
    ["policy demo/pass.yml", "bad"],
    ["policy demo/pass.yml", "", "yes"],
    [""],
    ["../checkout/policy demo/pass.yml"],
    [join(folder, "pass.yml")],
    ["linked/pass.yml"],
    ["$(echo PRIVATE)"],
    ["policy demo/fail.yml\n"],
  ])
    assert.deepEqual(run(...args), [1, "GapTrace policy · INCONCLUSIVE"]);
});
