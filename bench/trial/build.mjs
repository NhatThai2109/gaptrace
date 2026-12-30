import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function sheet() {
  const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
  const source = [read("generate.mjs"), read("session.mjs")].join("\n");
  const digest = createHash("sha256").update(source).digest("base64");
  return read("sheet.html")
    .replace("__HASH__", digest)
    .replace("__SCRIPT__", () => source);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const dir = "local-data";
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "gaptrace-trial.html");
  writeFileSync(file, sheet());
  console.log(pathToFileURL(file).href);
}
