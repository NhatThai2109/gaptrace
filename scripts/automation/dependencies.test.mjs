import assert from "node:assert/strict";
import { test } from "node:test";
import { inventory, report } from "./dependencies.mjs";

const old = "a".repeat(40);
const packages = {
  "": { name: "root", devDependencies: { cli: "1.0.0" } },
  "apps/cli": { name: "cli", dependencies: { "@scope/lib": "2.0.0" } },
  "node_modules/@scope/lib": { version: "2.0.0", dependencies: { indirect: "3.0.0" } },
};
const job = (ref) => ({ jobs: { main: { steps: [{ uses: ref }, { uses: "./" }] } } });
const pins = inventory(packages, [job(`actions/checkout@${old}`)]);

test("look up each public direct package and compare full Action SHAs", async () => {
  const urls = [];
  const entries = await report(pins, async (url) => {
    urls.push(url);
    if (url.includes("npmjs.org")) return { name: "@scope/lib", version: "2.0.0" };
    if (url.endsWith("/latest")) return { tag_name: "v2.0.0" };
    return { sha: `${old.slice(0, 39)}b` };
  });
  assert.deepEqual(urls, [
    "https://registry.npmjs.org/%40scope%2Flib/latest",
    "https://api.github.com/repos/actions/checkout/releases/latest",
    "https://api.github.com/repos/actions/checkout/commits/v2.0.0",
  ]);
  assert.deepEqual(
    entries.map((row) => row[3]),
    ["current", "review"],
  );
});

test("reject unsupported pins, missing lock entries and incomplete metadata", async () => {
  assert.throws(() => inventory(packages, [job("actions/checkout@main")]));
  assert.throws(() => inventory({ ...packages, "node_modules/@scope/lib": {} }, [job("./")]));
  await assert.rejects(report(pins, async () => ({})));
  await assert.rejects(
    report(pins, async () => ({ name: "@scope/lib", version: "2.0.0", tag_name: "../bad" })),
  );
});
