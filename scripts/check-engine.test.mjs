import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import test from "node:test";

function runCheck(t, files) {
  const cwd = mkdtempSync(join(import.meta.dirname, "engine-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const src = join(cwd, "packages/engine/src");
  for (const [name, body] of Object.entries(files)) {
    const file = join(src, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  return spawnSync(process.execPath, [join(import.meta.dirname, "check-engine.mjs")], {
    cwd,
    encoding: "utf8",
  });
}

test("accepts local TypeScript modules and ignores strings and comments", (t) => {
  const result = runCheck(t, {
    "index.ts": 'export * from "./nested/api.js";',
    "types.ts": "export type Row = string;",
    "nested/api.ts": `
			import type { Row } from "../types.js";
			// import "node:fs";
			export const fixture: Row = 'import("external")';
			export const load = () => import("../types.js");
		`,
  });
  assert.equal(result.status, 0, result.stderr);
});

test("reports each forbidden dependency with its source location", (t) => {
  const examples = {
    "node.ts": 'import "node:fs";',
    "package.ts": 'export * from "react";',
    "nested/type.ts": 'type X = import("fs").Stats;',
    "dynamic.ts": 'void import("node:path");',
    "computed.ts": 'const name = "./index.js"; void import(name);',
    "common.ts": 'require("fs");',
    "alias.ts": 'import fs = require("fs");',
    "host.ts": '/// <reference types="node" />',
    "lib.ts": '/// <reference lib="dom" />',
    "path.ts": '/// <reference path="../outside.ts" />',
    "escape.ts": 'import "../outside.js";',
    "missing.ts": 'import "./absent.js";',
    "vendored.ts": 'import "./node_modules/vendor/index.js";',
    "asset.ts": 'import "./fixture.json";',
  };
  const result = runCheck(t, {
    ...examples,
    "../outside.ts": "export {};",
    "node_modules/vendor/index.ts": "export {};",
    "fixture.json": "{}",
  });
  assert.equal(result.status, 1, result.stderr);
  for (const name of Object.keys(examples)) {
    assert.ok(result.stderr.includes(`${normalize(name)}:1:`), result.stderr);
  }
});

test("the engine's actual compiler profile rejects host globals", (t) => {
  const cwd = mkdtempSync(join(import.meta.dirname, "engine-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(
    join(cwd, "tsconfig.json"),
    JSON.stringify({
      extends: "../../packages/engine/tsconfig.json",
      include: ["ambient.ts"],
    }),
  );
  writeFileSync(join(cwd, "ambient.ts"), "void document; void process; void fetch;");
  const result = spawnSync(
    process.execPath,
    [join(import.meta.dirname, "../node_modules/typescript/bin/tsc"), "--pretty", "false"],
    { cwd, encoding: "utf8" },
  );
  assert.equal(result.status, 2, result.stdout || result.stderr);
  for (const name of ["document", "process", "fetch"]) {
    assert.ok(result.stdout.includes(`'${name}'`), result.stdout);
  }
});
