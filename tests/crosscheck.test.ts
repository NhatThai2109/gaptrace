import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vitest";
import { checkCertificate, type Outcome } from "../apps/web/src/verify.js";
import { generate, digest, type Submission } from "./certificate-cases.js";

const consistent = { result: "CONSISTENT", reason: "no_anchor" } as const;
const oracle = {
  anchored: { result: "VERIFIED", reason: "ok" },
  unanchored: consistent,
  adhoc: consistent,
  whitespace: consistent,
  anchor: { result: "INVALID", reason: "anchor" },
  input: { result: "INVALID", reason: "input" },
  contract: { result: "INVALID", reason: "contract" },
  assignment: { result: "INVALID", reason: "coverage" },
  delta: { result: "INVALID", reason: "entry" },
  amount: { result: "INVALID", reason: "entry" },
  transfer: { result: "INVALID", reason: "entry" },
  total: { result: "INVALID", reason: "total" },
} satisfies Record<keyof ReturnType<typeof generate>["cases"], Outcome>;
type Variant = keyof typeof oracle;

function browser({ a, b, certificate, contract, expected }: Submission) {
  const file = (raw: string) => new Blob([Buffer.from(raw)]);
  return checkCertificate({
    a: file(a),
    b: file(b),
    certificate: file(certificate),
    ...(contract !== undefined && { contract: file(contract) }),
    ...(expected !== undefined && { expected }),
  });
}

// Only filenames and CLI arguments cross this boundary. Batch calls to the
// original Python entry point to avoid launching thousands of interpreters.
function python(args: string[][]) {
  const adapter = `
import json, sys
from gaptrace_verify import outcome, RESULTS
for argv in json.load(sys.stdin):
    code, reason = outcome(argv)
    print(json.dumps({"result": RESULTS[code], "reason": reason}))
`;
  const run = spawnSync("python3", ["-B", "-c", adapter], {
    cwd: "verifier",
    encoding: "utf8",
    input: JSON.stringify(args),
  });
  if (run.error) throw run.error;
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, "");
  const lines = run.stdout.trimEnd().split("\n");
  assert.equal(lines.length, args.length);
  return lines.map((line) => JSON.parse(line) as Outcome);
}

test("T01 cross-checks 2,000 distinct pairs and their isolated variants with Python", async () => {
  const start = 200_001;
  const count = 2_000;
  const batchSize = 100;
  const manifest = createHash("sha256");
  const pairs = new Set<string>();
  const scales = new Set<number>();
  const counts = { posting: 0, aggregate: 0, composite: 0, mixed: 0, comparisons: 0 };
  const dir = mkdtempSync(join(tmpdir(), "gaptrace-t01-"));
  try {
    for (let offset = 0; offset < count; offset += batchSize) {
      const batch: { name: string; key: Variant; args: string[]; observed: Outcome }[] = [];
      let slot = 0;
      for (let i = 0; i < batchSize; i++) {
        const seed = start + offset + i;
        const { cases, grain, composite, scale, mixed } = generate(seed);
        counts[grain]++;
        if (composite) counts.composite++;
        if (mixed) counts.mixed++;
        scales.add(scale);
        pairs.add(digest(cases.anchored.a) + digest(cases.anchored.b));
        const files = new Map<string, string>();
        const save = (text: string) => {
          const existing = files.get(text);
          if (existing) return existing;
          const path = join(dir, String(slot++));
          writeFileSync(path, text);
          files.set(text, path);
          return path;
        };
        for (const key of Object.keys(oracle) as Variant[]) {
          const spec: Submission = cases[key];
          const args = [save(spec.certificate), save(spec.a), save(spec.b)];
          if (spec.contract !== undefined) args.push("--contract", save(spec.contract));
          if (spec.expected !== undefined) args.push("--expected-sha256", spec.expected);
          manifest.update(`${JSON.stringify([seed, key, spec])}\n`);
          batch.push({
            name: `seed ${seed} · ${key}`,
            args,
            observed: await browser(spec),
            key,
          });
        }
      }
      const outcomes = python(batch.map((r) => r.args));
      for (const [i, row] of batch.entries()) {
        for (const [host, result] of [
          ["TypeScript", row.observed],
          ["Python", outcomes[i]],
        ] as const) {
          // A single changed amount breaks both its entry and the side sum.
          // The spec permits either reason. The isolated controls require exact reasons.
          const reason =
            row.key === "amount" && result?.reason === "total" ? "total" : oracle[row.key].reason;
          assert.deepEqual(result, { ...oracle[row.key], reason }, `${host} · ${row.name}`);
        }
        counts.comparisons++;
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(pairs.size, count);
  assert.equal(scales.size, 13);
  assert.equal(counts.comparisons, 24_000);
  const sha256 = manifest.digest("hex");
  // Review any change in the ordered corpus, including the issuer bytes.
  assert.equal(sha256, "d035d3996b39420d5dfb39ba253a22e36886a08460f0c89939f94343d4765b4b");
  console.log("T01 verifier agreement", JSON.stringify({ start, count, ...counts, sha256 }));
}, 120_000);
