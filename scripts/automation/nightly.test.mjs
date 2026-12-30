import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assessBench, assessVerifier } from "./nightly.mjs";

const frozen = readFileSync("bench/gapbench/results.json", "utf8");

test("both complete splits must match, even if the headline scores agree", () => {
  assert.equal(assessBench(frozen, frozen).status, "match");
  const changed = JSON.parse(frozen);
  changed.development.baseline.review.rows.hits--;
  assert.equal(assessBench(frozen, JSON.stringify(changed)).status, "drift");
  assert.throws(() => assessBench(frozen, "{}"));
  assert.throws(() => assessBench(frozen, frozen.substring(0, 99)));
});

test("reformatting the output alone does not alert", () => {
  assert.equal(assessBench(frozen, JSON.stringify(JSON.parse(frozen))).status, "match");
});

test("report a loss in rounding hits without rewriting the reference", () => {
  const changed = JSON.parse(frozen);
  changed.holdout.gaptrace.perLabel.rounding.rows.hits = 0;
  const report = assessBench(frozen, JSON.stringify(changed));
  assert.equal(report.status, "drift");
  assert.match(report.summary, /holdout.*rounding 288 -> 0/);
  assert.throws(() => assessBench(JSON.stringify(changed), JSON.stringify(changed)), /baseline/);
});

function results(status, messages = []) {
  return {
    success: status === "passed",
    numTotalTests: 1,
    testResults: [{ assertionResults: [{ status, failureMessages: messages }] }],
  };
}

test("an empty, skipped, timed-out or crashed verifier run cannot report agreement", () => {
  assert.equal(assessVerifier(results("passed"), 0), "match");
  assert.throws(() => assessVerifier({}, 0));
  assert.throws(() => assessVerifier(results("skipped"), 0));
  assert.throws(() => assessVerifier(results("passed"), 1));
  assert.throws(() => assessVerifier(results("failed", ["Error: spawnSync python3 ENOENT"]), 1));
  assert.throws(() => assessVerifier(results("failed", ["Error: Test timed out"]), 1));
});

test("a verifier verdict mismatch is actionable", () => {
  for (const host of ["Python", "TypeScript"]) {
    const msg = `AssertionError [ERR_ASSERTION]: ${host} · seed 200001 · anchor`;
    assert.equal(assessVerifier(results("failed", [msg]), 1), "drift");
  }
});
