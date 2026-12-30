import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";

const workflow = (name) => parse(readFileSync(`.github/workflows/${name}.yml`, "utf8"));
const nightly = workflow("nightly");
const delivery = workflow("delivery");
const updates = workflow("updates");

test("retire the rehearsal triggers and restrict both writer jobs", () => {
  assert.deepEqual(Object.keys(nightly.on).sort(), ["schedule", "workflow_dispatch"]);
  assert.deepEqual(Object.keys(updates.on).sort(), ["schedule", "workflow_dispatch"]);
  assert.deepEqual(delivery.on.push.branches, ["main"]);
  const writers = [];
  for (const flow of [nightly, updates, delivery]) {
    for (const [name, job] of Object.entries(flow.jobs)) {
      const permissions = job.permissions ?? flow.permissions;
      if (Object.values(permissions).includes("write")) {
        writers.push([name, permissions]);
        assert.ok(job.needs);
        assert.equal(job.steps.length, 1);
        assert.equal(job.steps[0].uses, undefined);
        assert.doesNotMatch(job.steps[0].run, /\$\{\{|checkout|scripts\/|npm ci/);
      } else assert.deepEqual(permissions, { contents: "read" });
      for (const step of job.steps) {
        if (step.uses) assert.match(step.uses, /^actions\/[\w-]+@[a-f0-9]{40}$/);
        if (step.run) assert.equal(spawnSync("bash", ["-n", "-c", step.run]).status, 0);
      }
    }
  }
  assert.deepEqual(writers, [
    ["notify", { issues: "write" }],
    ["rebuild", { pages: "write", contents: "read" }],
  ]);
});

test("a package push alone cannot redeploy the site", () => {
  const { rebuild, replay } = delivery.jobs;
  assert.equal(delivery.on.workflow_dispatch.inputs.rebuild.default, false);
  assert.equal(rebuild.needs, "package");
  assert.equal(replay.needs, "rebuild");
  for (const guard of [
    "github.event_name == 'workflow_dispatch'",
    "github.ref == 'refs/heads/main'",
    "github.actor == github.repository_owner",
    "github.triggering_actor == github.repository_owner",
    "github.run_attempt == '1'",
    "inputs.rebuild",
  ])
    assert.ok(rebuild.if.includes(guard));
  assert.ok(!rebuild.if.includes("||"));
  const published = JSON.parse(readFileSync("docs/evidence/s01/published.json", "utf8"));
  assert.ok(rebuild.steps[0].run.includes(published.pages.commit));
  const compare = delivery.jobs.package.steps.at(-1);
  for (const name of ["SHA256SUMS", "gaptrace-web-1.0.0.zip"]) {
    assert.ok(compare.run.includes(published.assets.find((a) => a.name === name).sha256));
  }
});
