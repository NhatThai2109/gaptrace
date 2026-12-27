import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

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

test("the worker bundle starts with only postMessage available", () => {
  const messages = [];
  const code = readFileSync("apps/web/dist/worker.js", "utf8");
  runInNewContext(code, { postMessage: (message) => messages.push(structuredClone(message)) });
  assert.deepEqual(messages, [{ type: "ready", engineVersion: version }]);
});
