// Run at the repository root on the frozen revision. Preserve each attempt once.
import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, mkdirSync, openSync, writeFileSync } from "node:fs";

const phase = process.argv[2];
if (!["before", "first", "retry"].includes(phase))
  throw new Error("Expected before, first or retry");
const out = "test-results/b07";
mkdirSync(out, { recursive: true });
const file = openSync(`${out}/${phase}.txt`, "wx");
const tool = (command, ...args) => execFileSync(command, args, { encoding: "utf8" }).trimEnd();
const start = new Date().toISOString();
const head = tool("git", "rev-parse", "HEAD");
const diff = tool("git", "diff", "HEAD", "--", "packages/engine/src/sign.ts");
const stats = tool("git", "diff", "--numstat", "HEAD");
const npm = tool("npm", "--version");
const args = ["test", "--", "tests/sign.test.ts", "--reporter=verbose"];
const run = spawnSync("npm", args, {
  encoding: "utf8",
  env: { ...process.env, NO_COLOR: "1" },
});
const end = new Date().toISOString();
const result = [
  `${phase} ${head}`,
  `start ${start}`,
  `node ${process.version} npm ${npm}`,
  `npm ${args.join(" ")}`,
  run.stdout,
  run.stderr,
  `end ${end}`,
  `exit ${run.status}`,
  stats,
  diff,
]
  .join("\n")
  .replaceAll(process.cwd(), "<checkout>")
  .trimEnd();
writeFileSync(file, result + "\n");
closeSync(file);
console.log(result);
process.exitCode = run.status ?? 1;
