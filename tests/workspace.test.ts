import * as engine from "@gaptrace/engine";
import { expect, test } from "vitest";
import enginePackage from "../packages/engine/package.json";

test("a host can identify the exact engine package without reading files at runtime", () => {
  expect(engine).toHaveProperty("ENGINE_VERSION", enginePackage.version);
});

test("the engine package has no runtime dependencies", () => {
  for (const field of ["dependencies", "optionalDependencies", "peerDependencies"]) {
    expect(Object.keys(Reflect.get(enginePackage, field) ?? {})).toEqual([]);
  }
});
