import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// Recreate the original sample layout in a disposable directory. Verify
// the recorded handoff before running the unchanged Python test suite.
const dir = mkdtempSync(join(tmpdir(), "gaptrace verifier "));
try {
  const inputs = new Map([
    ["certificate-spec.md", "docs/certificate-spec.md"],
    ["certificate-v1.schema.json", "schemas/certificate-v1.schema.json"],
  ]);
  for (const name of ["offset", "equal"]) {
    const extra = name === "offset" ? "gaptrace.yml" : "reassigned.json";
    for (const file of ["a.csv", "b.csv", "certificate.json", "trusted.sha256", extra]) {
      inputs.set(`samples/${name}/${file}`, `fixtures/certificate/v1/${name}/${file}`);
    }
  }
  const inventory = readFileSync("docs/evidence/b14-handoff.sha256", "utf8");
  for (const [dest, src] of inputs) {
    const file = join(dir, dest);
    mkdirSync(dirname(file), { recursive: true });
    copyFileSync(src, file);
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
    assert.ok(inventory.split("\n").includes(`${hash}  ${dest}`), `Handoff changed at ${dest}`);
  }
  for (const name of ["gaptrace-verify", "gaptrace_verify.py", "test_gaptrace.py"]) {
    copyFileSync(join("verifier", name), join(dir, name));
  }
  const test = spawnSync("python3", ["-B", "-m", "unittest", "-v", "test_gaptrace"], {
    cwd: dir,
    stdio: "inherit",
  });
  if (test.error) throw test.error;
  process.exitCode = test.status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
