import { spawnSync } from "node:child_process";
import { lstatSync, realpathSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { interpret } from "./policy-action-result.mjs";

function run() {
  const {
    GITHUB_WORKSPACE: root,
    GAPTRACE_CONTRACT: contract,
    GAPTRACE_ALLOW_EXCEPTIONS: allow,
    GAPTRACE_AS_OF: asOf,
  } = process.env;
  if (
    !root ||
    !contract ||
    !isAbsolute(root) ||
    isAbsolute(contract) ||
    /[\r\n\\]/.test(contract) ||
    !["true", "false"].includes(allow)
  )
    return "INCONCLUSIVE";
  try {
    let path = realpathSync(root);
    for (const component of contract.split("/")) {
      if (!component || component === "..") return "INCONCLUSIVE";
      path = join(path, component);
      if (lstatSync(path).isSymbolicLink()) return "INCONCLUSIVE";
    }
    const cli = fileURLToPath(new URL("../apps/cli/dist/index.js", import.meta.url));
    const args = [cli, "check", path];
    if (asOf) args.push("--as-of", asOf);
    const child = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 120000 });
    return interpret(child, allow === "true");
  } catch {
    return "INCONCLUSIVE";
  }
}
const result = run();
console.log(`GapTrace policy · ${result}`);
process.exitCode = result === "PASS" || result === "PASS_WITH_EXCEPTIONS" ? 0 : 1;
