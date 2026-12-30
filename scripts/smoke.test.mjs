import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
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

test("the built CLI distinguishes release and frozen engine versions", () => {
  const result = runCli("--version");
  assert.equal(result.status, 0, result.stderr);
  const release = JSON.parse(readFileSync("package.json", "utf8")).version;
  assert.match(release, /^\d+\.\d+\.\d+$/);
  assert.equal(result.stdout.trim(), `gaptrace ${release} (engine ${version})`);
});

test("S01 the standalone CLI runs outside the workspace with just Node", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gaptrace standalone "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync("apps/cli/dist/index.js", join(dir, "gaptrace.mjs"));
  for (const file of ["a.csv", "b.csv", "gaptrace.yml"]) {
    copyFileSync(`fixtures/certificate/v1/offset/${file}`, join(dir, file));
  }
  const cli = (...args) =>
    spawnSync(process.execPath, ["--no-global-search-paths", "gaptrace.mjs", ...args], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, NODE_PATH: "", NODE_OPTIONS: "" },
    });
  const report = cli("run", "a.csv", "b.csv", "--key", "event_id", "--measure", "amount");
  assert.equal(report.status, 0, report.stderr);
  assert.equal(JSON.parse(report.stdout).totals.gross, "25000");
  const gate = cli("check", "gaptrace.yml", "--certificate", "claims.json");
  assert.equal(gate.status, 1, gate.stderr);
  assert.equal(JSON.parse(gate.stdout).status, "FAIL");
  assert.deepEqual(
    readFileSync(join(dir, "claims.json")),
    readFileSync("fixtures/certificate/v1/offset/certificate.json"),
  );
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

function gate(expected, ...args) {
  const result = runCli("check", ...args);
  assert.equal(result.status, expected, result.stdout);
  assert.equal(result.stderr, "");
  assert.doesNotMatch(result.stdout, /PRIVATE|example-reviewers|customer|\.csv|A01/);
  assert.match(result.stdout, /^\{[^\n]*\}\n$/);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status, ["PASS", "FAIL", "PASS_WITH_EXCEPTIONS", "INCONCLUSIVE"][expected]);
  return report;
}
const fixtureText = (name) => readFileSync(`fixtures/policy/v1/${name}`, "utf8");

test("B15 no missing column, input, stale exception or unreadable value passes", (t) => {
  const file = scratch(t);
  const config = file("PRIVATE.yml"),
    left = file("a.csv"),
    right = file("b.csv");
  const asOf = ["--as-of", "2027-01-15"];
  const clean = fixtureText("a.csv");
  writeFileSync(config, fixtureText("exception.yml"));
  writeFileSync(right, fixtureText("b.csv"));
  gate(3, config, ...asOf);
  for (const text of [
    "",
    "event_id,amount\n",
    "event_id,amount\nx,\n",
    "event_id,wrong\nx,1\n",
    "event_id,amount\n,0\n",
    "event_id,amount\nx,PRIVATE\n",
    clean.replace("13.00", "13.000"),
  ]) {
    writeFileSync(left, text);
    gate(3, config, ...asOf);
  }
  writeFileSync(left, clean.replace("13.00", "12.99"));
  assert.equal(gate(1, config, ...asOf).violations[0].code, "source_mismatch");
  // A24: approve the changed bytes, but retain the original 5.00 cap.
  const actualHash = createHash("sha256").update(readFileSync(left)).digest("hex");
  writeFileSync(
    config,
    fixtureText("exception.yml").replace(/hashA: "[a-f0-9]+"/, `hashA: "${actualHash}"`),
  );
  assert.equal(gate(1, config, ...asOf).violations[0].code, "over_cap");
  writeFileSync(config, fixtureText("exception.yml"));
  writeFileSync(left, clean.replaceAll("\n", "\r\n"));
  assert.equal(gate(1, config, ...asOf).violations[0].code, "source_mismatch");
  writeFileSync(left, clean);
  gate(2, config, ...asOf);
  for (const args of [
    [],
    [config, "extra"],
    [config, "--bad"],
    [config, ...asOf, ...asOf],
    [config, "--as-of", "2027-02-29"],
    [config, "--as-of", ""],
    [config, "--as-of", "bad"],
  ])
    gate(3, ...args);
  for (const doc of [
    "",
    "owner: [PRIVATE",
    `${fixtureText("pass.yml")}---\n`,
    fixtureText("pass.yml").replace("owner", "other"),
    fixtureText("pass.yml").replace("a.csv", "../a.csv"),
    "x".repeat(1048577),
  ]) {
    writeFileSync(config, doc);
    gate(3, config, ...asOf);
  }
  writeFileSync(config, fixtureText("pass.yml"));
  rmSync(left);
  symlinkSync(right, left);
  gate(3, config);
});

test("B15 limits apply after exact source bindings, expiry and the per-entry cap", (t) => {
  const file = scratch(t),
    config = file("gate.yml");
  for (const side of ["a.csv", "b.csv"]) writeFileSync(file(side), fixtureText(side));
  const original = fixtureText("exception.yml");
  const onDate = ["--as-of", "2027-01-15"];
  const at = original.indexOf("  - owner:");
  for (const [doc, reason] of [
    [original + original.slice(at), "overlap"],
    [original.replace('maxAmount: "5.00"', 'maxAmount: "4.99"'), "over_cap"],
    [original.replace("entry: 1", "entry: 99"), "missing_target"],
    [original.replace("entry: 1", "entry: 3"), "cause_mismatch"],
  ]) {
    writeFileSync(config, doc);
    const fail = gate(1, config, ...onDate);
    assert.equal(fail.violations[0].code, reason);
    assert.deepEqual(fail.applied, []);
  }
  writeFileSync(config, original);
  const output = file("certificate.json");
  const result = gate(2, config, ...onDate, "--certificate", output);
  assert.deepEqual(result.applied, [1]);
  assert.deepEqual(result.remaining, [{ cause: "changed", entries: 1, gross: "500" }]);
  assert.equal(verify(2, output, file("a.csv"), file("b.csv"), "--contract", config), "no_anchor");
  gate(3, config, ...onDate, "--certificate", output);
  gate(3, config, ...onDate, "--certificate", config);
  assert.equal(readFileSync(config, "utf8"), original);
  const doc = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(doc.entries.length, 3);
  assert.equal(doc.gross, "1000");
  assert.equal(doc.entries[0].delta, "500");
});

test("B15 the strict zero-net TradePulse failure still issues the original verifiable certificate", (t) => {
  const file = scratch(t);
  const dir = `${vectors}/offset`;
  const result = gate(1, `${dir}/gaptrace.yml`, "--certificate", file("failed"));
  assert.deepEqual(result.remaining, [
    { cause: "duplicate", entries: 1, gross: "12500" },
    { cause: "only_a", entries: 1, gross: "12500" },
  ]);
  assert.deepEqual(readFileSync(file("failed")), readFileSync(`${dir}/certificate.json`));
  assert.equal(
    verify(
      0,
      file("failed"),
      `${dir}/a.csv`,
      `${dir}/b.csv`,
      "--contract",
      `${dir}/gaptrace.yml`,
      "--expected-sha256",
      readFileSync(`${dir}/trusted.sha256`, "ascii").trim(),
    ),
    "ok",
  );
});

test("B15 maps composite keys and explicit number conventions without guessing", (t) => {
  const file = scratch(t);
  const config = file("contract.yml");
  const contract = fixtureText("pass.yml")
    .replace('limits:\n  - cause: changed\n    maxGross: "10.00"\n    maxEntries: 2', "limits: []")
    .replace("keys: [event_id]", "keys: [event_id, store]")
    .replace("keys: [event_id]", "keys: [id, branch]")
    .replace(
      "b.csv, delimiter: comma, decimal: dot, group: none",
      "b.tsv, delimiter: tab, decimal: comma, group: dot",
    );
  writeFileSync(config, contract);
  writeFileSync(file("a.csv"), "event_id,store,amount\n01,x,1000\n01,y,2000");
  const right = file("b.tsv");
  writeFileSync(right, "branch\tid\tamount\ny\t1\t2.000,00\nx\t1\t1.000,00");
  gate(1, config);
  writeFileSync(config, `${contract}normalize: [strip_zeros]\n`);
  const formatted = gate(1, config);
  assert.deepEqual(formatted.violations, [{ cause: "key_format", code: "count_limit" }]);
  writeFileSync(right, "branch\tid\tamount\ny\t01\t2.000,00\nx\t01\t1.000,00");
  assert.equal(gate(0, config).entries, 2);
  writeFileSync(config, contract.replace("group: dot", "group: none"));
  gate(3, config);
});

test("B15 each YAML line break retains a collision rule after comments and binds the original bytes", (t) => {
  const file = scratch(t);
  const config = file("gate.yml");
  const clean = "event_id,amount\n1,1\n01,1\n";
  for (const name of ["a.csv", "b.csv"]) writeFileSync(file(name), clean);
  const hashes = new Set();
  for (const [index, eol] of ["\n", "\r\n", "\r"].entries()) {
    writeFileSync(config, `${fixtureText("pass.yml")}# note${eol}normalize: [strip_zeros]\n`);
    const out = file(`certificate-${index}.json`);
    const result = gate(1, config, "--certificate", out);
    assert.equal(result.unresolved, 1);
    assert.equal(result.gross, "0");
    assert.equal(verify(2, out, file("a.csv"), file("b.csv"), "--contract", config), "no_anchor");
    hashes.add(result.contractHash);
  }
  assert.equal(hashes.size, 3);
});

test("R01 check reads the files beside the actual contract through a linked ancestor", (t) => {
  const file = scratch(t);
  mkdirSync(file("actual/sub"), { recursive: true });
  symlinkSync(file("actual/sub"), file("link"), "dir");
  const config = file("actual/gate.yml");
  writeFileSync(config, fixtureText("pass.yml"));
  for (const name of ["a.csv", "b.csv", "actual/a.csv"])
    writeFileSync(file(name), "event_id,amount\nx,1\n");
  writeFileSync(file("actual/b.csv"), "event_id,amount\nx,99\n");
  // Keep ".." literal so the OS follows the link before traversing its parent.
  const throughLink = `${file("link")}/../gate.yml`;
  assert.deepEqual(gate(1, throughLink), gate(1, config));
  symlinkSync(config, file("direct.yml"));
  assert.equal(gate(3, file("direct.yml")).reason, "regular_file_required");
});

test("R01 blank required categories block clearance and certificate issuance", (t) => {
  const file = scratch(t);
  const config = file("gate.yml");
  const output = file("result.json");
  writeFileSync(
    config,
    fixtureText("pass.yml").replaceAll("measure: amount", "measure: amount, category: region"),
  );
  const row = (region) => `event_id,amount,region\nx,1,"${region}"\n`;
  for (const [a, b] of [
    ["\n", "\n"],
    ["\u00a0", "west"],
    ["west", " \t\r\n\u00a0"],
  ]) {
    writeFileSync(file("a.csv"), row(a));
    writeFileSync(file("b.csv"), row(b));
    assert.equal(gate(3, config, "--certificate", output).reason, "missing_category");
    assert.equal(existsSync(output), false);
  }
  // Validation does not trim a nonblank value into an exact match.
  writeFileSync(file("b.csv"), row(" west "));
  assert.equal(gate(1, config).unresolved, 1);
});

test("B15 validates each declared timestamp and category before accepting even identical rows", (t) => {
  const file = scratch(t),
    config = file("contract.yml");
  const start = "2028-02-29T00:00:00+07:00";
  const end = "2028-03-01T00:00:00+07:00";
  writeFileSync(
    config,
    fixtureText("pass.yml").replaceAll(
      "measure: amount",
      `measure: amount, category: region, date: posted, windowStart: "${start}", windowEnd: "${end}"`,
    ),
  );
  for (const [time, region, code] of [
    [start, "north", 0],
    ["2028-02-29T16:59:59.999999999Z", "north", 0],
    [end, "north", 3],
    ["2028-02-28T16:59:59.999999999Z", "north", 3],
    ["2027-02-29T00:00:00Z", "north", 3],
    ["2028-02-29T01:00:00", "north", 3],
    [start, " ", 3],
  ]) {
    for (const side of ["a.csv", "b.csv"])
      writeFileSync(file(side), `event_id,amount,region,posted\nx,1,${region},${time}\n`);
    gate(code, config);
  }
});

const canary = [
  "run",
  "fixtures/masking/a.csv",
  "fixtures/masking/b.csv",
  "--key",
  "id",
  "--measure",
  "amount",
  "--trim",
  "--ascii-case",
];
const textLeaks = /b17|public-credit|2037-06|=1\+1/i;
test("B17 selected keys stay out of every CLI file, including a verifiable certificate", (t) => {
  const file = scratch(t);
  const flags = ["--mask", "id", "--mask", "note", "--mask", "category", "--mask", "when"];
  const raw = runCli(...canary, "--format", "csv", "--out", file("raw"));
  assert.equal(raw.status, 0);
  assert.match(readFileSync(file("raw"), "utf8"), /MiXeD-B17-Orbit/);
  for (const format of ["csv", "markdown", "json", "certificate"]) {
    const out = file(format);
    const result = runCli(...canary, ...flags, "--format", format, "--out", out);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout + result.stderr, "");
    const text = readFileSync(out, "utf8");
    assert.doesNotMatch(text, textLeaks);
    if (["csv", "markdown"].includes(format)) assert.equal(text.match(/\[masked\]/g)?.length, 6);
    if (format === "json") assert.equal(JSON.parse(text).totals.gross, "14638925706");
    if (format === "certificate") assert.equal(verify(2, out, canary[1], canary[2]), "no_anchor");
  }
  assert.equal(runCli(...canary, ...flags).stdout, readFileSync(file("json"), "utf8"));
});

test("B17 hidden amounts refuse every CLI output before creation, including check", (t) => {
  const file = scratch(t);
  const blocked = (...args) => {
    const result = runCli(...args);
    assert.equal(result.status, 3);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /masked_measure/);
    assert.doesNotMatch(result.stderr, /731946|146389|B17/i);
  };
  blocked(...canary, "--mask", "amount");
  for (const format of ["csv", "markdown", "json", "certificate"]) {
    blocked(...canary, "--mask", "amount", "--format", format, "--out", file(format));
    assert.equal(existsSync(file(format)), false);
  }
  const contract = file("contract.yml");
  writeFileSync(
    contract,
    readFileSync("fixtures/policy/v1/pass.yml", "utf8").replaceAll("event_id", "id"),
  );
  for (const side of ["a.csv", "b.csv"])
    writeFileSync(file(side), readFileSync(`fixtures/masking/${side}`));
  const check = (...args) => runCli("check", contract, ...args, "--certificate", file("policy"));
  for (const [name, reason] of [
    ["amount", "masked_measure"],
    ["B17-HIDDEN", "missing_mask"],
  ]) {
    const denial = check("--mask", name);
    assert.equal(denial.status, 3);
    assert.deepEqual(JSON.parse(denial.stdout), { status: "INCONCLUSIVE", reason });
    assert.equal(denial.stderr, "");
    assert.equal(existsSync(file("policy")), false);
  }
  const permitted = check("--mask", "id", "--mask", "note");
  assert.equal(permitted.status, 1, permitted.stdout);
  assert.doesNotMatch(
    permitted.stdout + permitted.stderr + readFileSync(file("policy"), "utf8"),
    textLeaks,
  );
});

test("B17 CLI mask errors and malformed synthetic cells never echo excerpts", (t) => {
  const file = scratch(t);
  const original = readFileSync(canary[1], "utf8");
  for (const [change, flags, code] of [
    [original.replace('=1+1"', "=1+1"), ["--mask", "note"], "unterminated_quote"],
    [original.replace("73194628.53", "B17-BAD"), ["--mask", "id"], "syntax"],
    [original, ["--mask", "B17-UNKNOWN"], "missing_mask"],
    [original, ["--mask", ""], "invalid_arguments"],
    [original, ["--mask"], "invalid_arguments"],
  ]) {
    writeFileSync(file("B17-private"), change);
    const result = runCli("run", file("B17-private"), ...canary.slice(2), ...flags);
    assert.equal(result.status, 3);
    assert.equal(result.stdout, "");
    assert.ok(result.stderr.includes(code), result.stderr);
    assert.doesNotMatch(result.stderr, textLeaks);
  }
});

test("T01 a zero-gross collision fails policy even with only one B row", (t) => {
  const file = scratch(t);
  writeFileSync(file("a.csv"), "event_id,amount\n01,1\n1,1\n");
  writeFileSync(file("b.csv"), "event_id,amount\n1,2\n");
  writeFileSync(file("check.yml"), `${fixtureText("pass.yml")}normalize: [strip_zeros]\n`);
  const result = gate(1, file("check.yml"));
  assert.equal(result.gap, "0");
  assert.equal(result.gross, "0");
  assert.equal(result.unresolved, 1);
});

test("T01 mixed delimiters, conflicting TSV amounts and dates block checks and issuance", (t) => {
  const file = scratch(t);
  const config = file("check.yml");
  const output = file("blocked.json");
  const base = fixtureText("pass.yml").replace("b.csv, delimiter: comma", "b.tsv, delimiter: tab");
  const valid = "event_id\tamount\nx\t1\ny\t2\n";
  writeFileSync(config, base);
  writeFileSync(file("a.csv"), "event_id,amount\nx,1\ny,2\n");
  const reject = (input) => {
    writeFileSync(file("b.tsv"), input);
    const result = gate(3, config, "--certificate", output);
    assert.equal(existsSync(output), false);
    return result.reason;
  };
  writeFileSync(file("b.tsv"), valid);
  gate(0, config);
  reject(valid.replace("y\t2", "y,2"));
  reject("event_id\tamount\nx\t1,234\n");
  reject("event_id\tamount\nx\t1,234.56\ny\t1.234,56\n");
  const dated = "event_id\tamount\tposted\nx\t1\t2026-11-15T00:00:00Z\ny\t2\t2026-11-16T00:00:00Z";
  writeFileSync(
    config,
    base.replaceAll(
      "measure: amount",
      'measure: amount, date: posted, windowStart: "2026-11-01T00:00:00Z", windowEnd: "2026-12-01T00:00:00Z"',
    ),
  );
  writeFileSync(file("a.csv"), dated.replaceAll("\t", ","));
  writeFileSync(file("b.tsv"), dated);
  gate(0, config);
  assert.equal(reject(dated.replace("2026-11-16T00:00:00Z", "16/11/2026")), "invalid_date");
});
