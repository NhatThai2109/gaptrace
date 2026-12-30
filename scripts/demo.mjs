// A short, local TradePulse proof. Exercise the built CLI and independent
// verifier as separate processes. Only synthetic fixtures enter this demo.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = "fixtures/certificate/v1/offset";
const a = `${dir}/a.csv`;
const b = `${dir}/b.csv`;
const contract = `${dir}/gaptrace.yml`;
const cli = "apps/cli/dist/index.js";
const text = (path) => readFileSync(path, "utf8");

function run(program, args, expected) {
  const result = spawnSync(program, args, { encoding: "utf8" });
  if (result.error) throw result.error;
  assert.equal(result.status, expected, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

function verify(cert, left, code, result, reason, ...trust) {
  const args = ["verifier/gaptrace-verify", cert, left, b, "--contract", contract, ...trust];
  const verdict = run("python3", args, code);
  assert.deepEqual(verdict, { result, reason });
  return verdict.result;
}

const scratch = mkdtempSync(join(tmpdir(), "gaptrace-demo-"));
try {
  const cert = join(scratch, "original.json");
  const policy = run(process.execPath, [cli, "check", contract, "--certificate", cert], 1);
  assert.equal(policy.status, "FAIL");
  assert.equal(policy.scale, 2);
  assert.equal(policy.gap, "0");
  assert.equal(policy.gross, "25000");
  assert.deepEqual(
    policy.remaining.map((item) => item.cause),
    ["duplicate", "only_a"],
  );
  assert.deepEqual(readFileSync(cert), readFileSync(`${dir}/certificate.json`));
  console.log(`Policy        ${policy.status} · net 0.00, gross 250.00 · duplicate and only in A`);

  const digest = text(`${dir}/trusted.sha256`).trim();
  const plain = verify(cert, a, 2, "CONSISTENT", "no_anchor");
  const trusted = verify(cert, a, 0, "VERIFIED", "ok", "--expected-sha256", digest);
  console.log(`Certificate   ${plain} without a digest · ${trusted} with the public test digest`);

  // No expected digest for the two negative controls. Test the checker's
  // own source binding and arithmetic rather than just a byte comparison.
  const changed = join(scratch, "changed.csv");
  writeFileSync(changed, text(a).replace("E01,125.00", "E01,125.01"), { flag: "wx" });
  console.log(`Changed A     ${verify(cert, changed, 1, "INVALID", "input")} · input`);

  const edited = join(scratch, "edited.json");
  const copy = JSON.parse(text(cert));
  const entry = copy.entries.find((item) => item.cause === "duplicate");
  assert.equal(entry.delta, "12500");
  entry.delta = "12501";
  writeFileSync(edited, JSON.stringify(copy), { flag: "wx" });
  console.log(`Edited delta  ${verify(edited, a, 1, "INVALID", "entry")} · entry`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
