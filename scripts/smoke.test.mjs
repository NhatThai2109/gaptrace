import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import test from "node:test";

const version = JSON.parse(readFileSync("packages/engine/package.json", "utf8")).version;
const runCli = (...args) =>
  spawnSync(process.execPath, ["apps/cli/dist/index.js", ...args], { encoding: "utf8" });

test("the built CLI reports the shared engine version", () => {
  const result = runCli("--version");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), `gaptrace ${version}`);
});

test("an incomplete run never reports success", () => {
  const result = runCli("run", "a.csv", "b.csv");
  assert.equal(result.status, 3, result.stderr);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /Usage/);
});

test("the built worksheet restricts connections and loads assets relative to the project", () => {
  const html = readFileSync("apps/web/dist/index.html", "utf8");
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  for (const rule of [
    "default-src 'none'",
    "connect-src 'none'",
    "script-src 'self'",
    "worker-src blob:",
    "form-action 'none'",
  ]) {
    assert.ok(html.includes(rule), rule);
  }
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)];
  assert.ok(assets.length >= 3);
  for (const [, url] of assets) {
    assert.ok(url.startsWith("./assets/"));
    assert.ok(readFileSync(`apps/web/dist/${url}`).length);
  }
});

const offset = [
  "run",
  "fixtures/understand/offset/a.csv",
  "fixtures/understand/offset/b.csv",
  "--key",
  "event_id",
  "--measure",
  "amount",
];

test("B11 CLI emits exact units, all four assignments and a zero-net warning", () => {
  const result = runCli(...offset);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const data = JSON.parse(result.stdout);
  assert.equal(data.status, "READY");
  assert.equal(data.scale, 2);
  assert.equal(data.engineVersion, version);
  assert.deepEqual(data.totals, {
    a: "23000",
    b: "23000",
    net: "0",
    gross: "25000",
    located: "25000",
    explained: "12500",
    itemGross: "25000",
  });
  assert.deepEqual(
    data.entries.map(({ id, a, b, delta, cause }) => [id, a, b, delta, cause]),
    [
      [1, [1], [1], "0", "matched"],
      [2, [2], [], "-12500", "only_a"],
      [3, [3], [3], "0", "matched"],
      [4, [], [2], "12500", "duplicate"],
    ],
  );
  assert.deepEqual(data.entries[3].copyOf, { side: "b", row: 1 });
  assert.ok(data.warnings.some((w) => w.code === "offsetting_entries"));
  assert.doesNotMatch(result.stdout, /E01|E02|certificate|PASS/);
  assert.equal(runCli(...offset).stdout, result.stdout);
});

function scratch(t) {
  const root = mkdtempSync(join(tmpdir(), "gaptrace-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return (name) => join(root, name);
}

test("B11 invalid data never writes a partial report, echoes the input or passes", (t) => {
  const file = scratch(t);
  const bad = file("PRIVATE.csv");
  for (const [data, code] of [
    ["event_id,amount\nPRIVATE,1,2", "ragged_record"],
    ["event_id,amount\nPRIVATE,", "blank"],
    ["event_id,amount\nPRIVATE,1e9", "syntax"],
    ['event_id,amount\nPRIVATE,"1,234"', "ambiguous_format"],
    ["event_id,amount\n,5", "missing_key"],
    [Buffer.from([0xff]), "invalid_utf8"],
  ]) {
    writeFileSync(bad, data);
    const result = runCli("run", bad, ...offset.slice(2), "--out", file("result.json"));
    assert.equal(result.status, 3);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /INCONCLUSIVE/);
    assert.ok(result.stderr.includes(code), result.stderr);
    assert.doesNotMatch(result.stderr, /PRIVATE|PASS|certificate/);
    assert.deepEqual(readdirSync(file(".")), ["PRIVATE.csv"]);
  }
});

test("B11 refuses partial, conflicting or unsupported settings and non-regular files", (t) => {
  const file = scratch(t);
  const link = file("PRIVATE.csv");
  symlinkSync(join(process.cwd(), offset[1]), link);
  for (const args of [
    [...offset, "--key", "amount"],
    [...offset, "--measure"],
    [...offset, "--unknown"],
    [...offset, "--window-a", "bad"],
    [...offset, "--format", "csv"],
    [...offset, "--tolerance", "-1"],
    [...offset.slice(0, 4), "PRIVATE", "--measure", "amount"],
    [...offset.slice(0, -1), "event_id"],
    ["run", link, ...offset.slice(2)],
    ["run", file("."), ...offset.slice(2)],
    ["run", file("PRIVATE-missing.csv"), ...offset.slice(2)],
    [...offset, "--certificate", file("certificate.json")],
  ]) {
    const result = runCli(...args);
    assert.equal(result.status, 3);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /INCONCLUSIVE/);
    assert.doesNotMatch(result.stderr, /PRIVATE|PASS/);
  }
  assert.equal(existsSync(file("certificate.json")), false);
});

test("B11 explicit output is exclusive and TSV amounts stay exact beyond safe integers", (t) => {
  const file = scratch(t);
  const a = file("a.tsv"),
    b = file("b.tsv");
  const original = "order_id\tamount\nĐà Nẵng\t9007199254740992,01";
  writeFileSync(a, original);
  writeFileSync(b, `${original.slice(0, -1)}2`);
  const args = [
    "run",
    a,
    b,
    "--key",
    "order_id",
    "--measure",
    "amount",
    "--decimal-a",
    "comma",
    "--decimal-b",
    "comma",
  ];
  const report = runCli(...args);
  assert.equal(report.status, 0, report.stderr);
  const data = JSON.parse(report.stdout);
  assert.equal(data.totals.a, "900719925474099201");
  assert.equal(data.totals.net, "1");
  for (const format of ["csv", "markdown", "json"]) {
    const out = file(format);
    const result = runCli(...args, "--format", format, "--out", out);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "");
    const text = readFileSync(out, "utf8");
    if (format === "json") assert.equal(text, report.stdout);
    else assert.match(text, /Đà Nẵng/);
    assert.equal(runCli(...args, "--out", out).status, 3);
    assert.equal(readFileSync(out, "utf8"), text);
  }
  assert.equal(runCli(...args, "--out", a).status, 3);
  assert.equal(readFileSync(a, "utf8"), original);
});

const vectors = "fixtures/certificate/v1";
function certificateArgs(name, out) {
  const dir = `${vectors}/${name}`;
  return [
    "run",
    `${dir}/a.csv`,
    `${dir}/b.csv`,
    "--key",
    "event_id",
    "--measure",
    "amount",
    "--format",
    "certificate",
    "--out",
    out,
    ...(name === "offset" ? ["--contract", `${dir}/gaptrace.yml`] : []),
  ];
}

test("B13 CLI reproduces both frozen v1 specimens byte for byte", (t) => {
  const file = scratch(t);
  for (const name of ["offset", "equal"]) {
    const args = certificateArgs(name, file(name));
    const result = runCli(...args);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, "");
    assert.deepEqual(readFileSync(file(name)), readFileSync(`${vectors}/${name}/certificate.json`));
    assert.equal(runCli(...args).status, 3);
    assert.deepEqual(readFileSync(file(name)), readFileSync(`${vectors}/${name}/certificate.json`));
  }
});

test("B13 CLI refuses incomplete sources, invalid contract files and implicit output", (t) => {
  const file = scratch(t);
  const empty = file("PRIVATE-empty");
  const large = file("PRIVATE-large");
  const link = file("PRIVATE-link");
  const bad = file("PRIVATE-bad.csv");
  const out = file("certificate.json");
  writeFileSync(empty, "");
  writeFileSync(large, Buffer.alloc(1048577));
  writeFileSync(bad, "event_id,amount\nPRIVATE,1\nPRIVATE,");
  symlinkSync(large, link);
  const format = ["--format", "certificate"];
  const save = [...format, "--out", out];
  for (const args of [
    [...offset, ...format],
    [...offset, "--contract", empty, "--out", out],
    ["run", bad, ...offset.slice(2), ...save],
    ...[empty, large, link, file("."), file("PRIVATE-missing")].map((path) => [
      ...offset,
      ...save,
      "--contract",
      path,
    ]),
  ]) {
    const result = runCli(...args);
    assert.equal(result.status, 3);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /INCONCLUSIVE/);
    assert.doesNotMatch(result.stderr, /PRIVATE|PASS|VERIFIED/);
    assert.equal(existsSync(out), false);
  }
});

function verify(code, ...args) {
  const result = spawnSync("./verifier/gaptrace-verify", args, { encoding: "utf8" });
  if (result.error) throw result.error;
  assert.equal(result.status, code, result.stderr);
  assert.equal(result.stderr, "");
  const summary = JSON.parse(result.stdout);
  assert.equal(summary.result, ["VERIFIED", "INVALID", "CONSISTENT", "ERROR"][code]);
  assert.deepEqual(Object.keys(summary).sort(), ["reason", "result"]);
  assert.match(result.stdout, /^\{[^\n]*\}\n$/);
  return summary.reason;
}

test("B14 independent Python verifies the built issuer including a held-out CSV/TSV pair", (t) => {
  const file = scratch(t);
  for (const name of ["offset", "equal", "mixed"]) {
    const dir = `${vectors}/${name}`;
    const output = file(`issued ${name}.json`);
    const args = certificateArgs(name, output);
    if (name === "mixed") {
      args[2] = `${dir}/b.tsv`;
      args.push("--key-b", "code", "--measure-b", "value");
    }
    const issued = runCli(...args);
    assert.equal(issued.status, 0, issued.stderr);
    const originals = [args[1], args[2]];
    const anchor = ["--expected-sha256", readFileSync(`${dir}/trusted.sha256`, "ascii").trim()];
    const contract = name === "offset" ? ["--contract", `${dir}/gaptrace.yml`] : [];
    assert.equal(verify(0, output, ...originals, ...contract, ...anchor), "ok");
    assert.equal(verify(2, output, ...originals, ...contract), "no_anchor");
    if (name === "equal") {
      const swap = `${dir}/reassigned.json`;
      assert.equal(verify(1, swap, ...originals, ...anchor), "anchor");
      assert.equal(verify(2, swap, ...originals), "no_anchor");
    }
    if (name === "offset") {
      assert.equal(verify(3, output, ...originals), "usage");
      writeFileSync(file("contract"), `${readFileSync(contract[1], "utf8")}\n`);
      assert.equal(verify(1, output, ...originals, "--contract", file("contract")), "contract");
      writeFileSync(file("source"), readFileSync(originals[0], "utf8").replace("125.00", "125.01"));
      assert.equal(verify(1, output, file("source"), originals[1], ...contract), "input");
    }
    for (const change of ["entry", "coverage"]) {
      const doc = JSON.parse(readFileSync(output, "utf8"));
      if (change === "entry") doc.entries[0].delta = "999";
      else doc.entries[0].a.push(doc.entries[0].a[0]);
      writeFileSync(file("altered"), JSON.stringify(doc));
      assert.equal(verify(1, file("altered"), ...originals, ...contract), change);
    }
  }
});

test("B15 checks the real contract, uses four distinct exits and keeps policy separate from issuance", () => {
  for (const [path, code, status, ...options] of [
    ["fixtures/policy/v1/pass.yml", 0, "PASS"],
    ["fixtures/policy/v1/fail.yml", 1, "FAIL"],
    ["fixtures/policy/v1/exception.yml", 2, "PASS_WITH_EXCEPTIONS", "--as-of", "2027-01-15"],
    ["fixtures/policy/v1/exception.yml", 1, "FAIL", "--as-of", "2027-01-16"],
    ["fixtures/policy/v1/exception.yml", 3, "INCONCLUSIVE"],
    ["fixtures/certificate/v1/offset/gaptrace.yml", 1, "FAIL"],
  ]) {
    const result = runCli("check", path, ...options);
    assert.equal(result.status, code, result.stderr);
    assert.equal(result.stderr, "");
    const report = JSON.parse(result.stdout);
    assert.equal(report.status, status);
    assert.doesNotMatch(result.stdout, /example-reviewers|A01|E01|synthetic|\.csv/);
    if (code !== 3) {
      assert.equal(report.gap, "0");
      assert.equal(report.gross, path.includes("offset") ? "25000" : "1000");
    }
  }
});
