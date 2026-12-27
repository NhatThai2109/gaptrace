import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const version = JSON.parse(readFileSync("packages/engine/package.json", "utf8")).version;
const runCli = (...args) =>
  spawnSync(process.execPath, ["apps/cli/dist/index.js", ...args], { encoding: "utf8" });

test("the built CLI reports the shared engine version", () => {
  const result = runCli("--version");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), `gaptrace ${version}`);
});

test("an unsupported command never reports a successful run", () => {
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
