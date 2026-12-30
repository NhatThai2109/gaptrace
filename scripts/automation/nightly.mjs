// Run the original experiments unchanged. A changed expectation needs its own review.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

function pinned(bytes, digest) {
  assert.equal(createHash("sha256").update(bytes).digest("hex"), digest, "Review changed baseline");
}

export function assessBench(baseline, actual) {
  pinned(baseline, "ebe52fceba08258cdf7f7190ae20e74541de7d262502e3f311f8bae061aebbb7");
  const before = JSON.parse(baseline);
  const after = JSON.parse(actual);
  const lines = ["GapBench v1 · exact pattern hits and rounding hits by row"];
  for (const split of ["development", "holdout"]) {
    assert.equal(after[split].sha256, before[split].sha256, "Unexpected corpus");
    assert.equal(after[split].cases, before[split].cases);
    const a = before[split].gaptrace;
    const b = after[split].gaptrace;
    const hits = b.patterns.rows.hits;
    const rounding = b.perLabel.rounding.rows.hits;
    assert.ok(Number.isSafeInteger(hits) && Number.isSafeInteger(rounding));
    lines.push(
      `${split} · ${before[split].cases} cases · exact ${a.patterns.rows.hits} -> ${hits} · rounding ${a.perLabel.rounding.rows.hits} -> ${rounding}`,
    );
  }
  return {
    status: isDeepStrictEqual(before, after) ? "match" : "drift",
    summary: lines.join("\n"),
  };
}

export function assessVerifier(report, code) {
  assert.equal(report.numTotalTests, 1);
  const checks = report.testResults.flatMap((suite) => suite.assertionResults);
  assert.equal(checks.length, 1);
  const [check] = checks;
  if (code === 0 && report.success && check.status === "passed") return "match";
  if (code === 1 && !report.success && check.status === "failed") {
    // Classify the named host assertion only. An interpreter or runner failure
    // must stay red without claiming the two implementations disagreed.
    const match = check.failureMessages[0]?.match(
      /^AssertionError.*?: ((?:Python|TypeScript) · seed \d+ · [a-z]+)\b/,
    );
    if (match) {
      console.error(match[1]);
      return "drift";
    }
  }
  throw new Error("Verifier comparison did not finish cleanly. Inspect the T01 test locally.");
}

function bench() {
  const run = spawnSync(process.execPath, ["bench/gapbench/run.mjs"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  if (run.error) throw run.error;
  assert.equal(run.status, 0, "GapBench did not complete");
  const result = assessBench(readFileSync("bench/gapbench/results.json", "utf8"), run.stdout);
  console.log(result.summary);
  return result.status;
}

function verify() {
  const path = "tests/crosscheck.test.ts";
  pinned(readFileSync(path), "350a9ad22d108666d6018624b78f408745269927292a0cb233cb6a3f718a558d");
  const scratch = mkdtempSync(join(tmpdir(), "gaptrace-nightly-"));
  try {
    const report = join(scratch, "result.json");
    const run = spawnSync(
      process.execPath,
      ["node_modules/vitest/vitest.mjs", "run", path, "--reporter=json", `--outputFile=${report}`],
      { stdio: "inherit" },
    );
    if (run.error) throw run.error;
    const status = assessVerifier(JSON.parse(readFileSync(report, "utf8")), run.status);
    if (status === "match")
      console.log("T01 · 2,000 pairs · 24,000 cases per implementation passed");
    return status;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tasks = new Map([
    ["bench", bench],
    ["verify", verify],
  ]);
  const selected = process.argv.slice(2);
  for (const name of selected.length ? selected : tasks.keys()) {
    const task = tasks.get(name);
    assert.ok(task, "Expected bench or verify");
    try {
      const status = task();
      console.log(`${name} · ${status}`);
      if (process.env.GITHUB_OUTPUT)
        appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${status}\n`);
      if (status === "drift") process.exitCode = 1;
    } catch (error) {
      console.error(error);
      process.exitCode = 1;
    }
  }
}
