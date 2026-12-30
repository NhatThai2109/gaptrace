// Replay the two shell steps with synthetic responses, no token and no real gh.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const workflow = (name) => parse(readFileSync(`.github/workflows/${name}.yml`, "utf8"));
const notify = workflow("nightly").jobs.notify.steps[0].run;
const rebuild = workflow("delivery").jobs.rebuild.steps[0].run;

function run(script, env) {
  const result = spawnSync("bash", ["-c", script], {
    env: {
      PATH: process.env.PATH,
      GITHUB_SERVER_URL: "https://example.invalid",
      GITHUB_REPOSITORY: "test/example",
      GITHUB_RUN_ID: "1234",
      GITHUB_SHA: "abc",
      ...env,
    },
    encoding: "utf8",
    timeout: 5000,
  });
  if (result.error) throw result.error;
  return result;
}

const issues = `function gh {
  if [[ "$2" == "--paginate" ]]; then echo "$EXISTING"
  elif [[ "$*" == "api repos/test/example/issues --method POST "* ]]; then echo 'create'
  else exit 50
  fi
}
${notify}`;

const existing = {
  title: "[Nightly] GapBench differs from its reviewed baseline",
  user: { login: "github-actions[bot]" },
  html_url: "existing",
};

for (const [BENCH, VERIFY, history, count] of [
  ["match", "match", [], 0],
  ["", "", [], 0],
  ["drift", "match", [], 1],
  ["drift", "drift", [], 2],
  ["drift", "match", [existing], 0],
  ["drift", "drift", [existing], 1],
  ["drift", "match", [{ ...existing, user: { login: "other" } }], 1],
  ["drift", "match", [{ ...existing, pull_request: {} }], 1],
]) {
  const result = run(issues, { BENCH, VERIFY, EXISTING: JSON.stringify(history) });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.split("\n").filter((line) => line === "create").length, count);
}
console.log("8 issue scenarios passed with a stub GitHub CLI");

const pages = `function sleep { :; }
function gh {
  case "$2" in
    --method)
      echo "POST" >&2
      echo "https://api.github.com/repos/test/example/pages/builds/556" ;;
    */pages) echo "$SOURCE" ;;
    */pages/builds/latest) echo "{\\"url\\":\\"old\\",\\"status\\":\\"$LAST\\",\\"commit\\":\\"$approved\\"}" ;;
    */branches/gh-pages) echo "$HEAD" ;;
    */pages/builds/556) echo "{\\"url\\":\\"new\\",\\"status\\":\\"$RESULT\\",\\"commit\\":\\"$BUILT\\"}" ;;
    *) exit 50 ;;
  esac
}
${rebuild}`;

const expected = "630bacd39c2bc09ac10fe9ce8e1be0751a534fa1";
for (const [overrides, code, post] of [
  [{}, 0, true],
  [{ HEAD: "other" }, 1, false],
  [{ SOURCE: "workflow" }, 1, false],
  [{ LAST: "building" }, 1, false],
  [{ BUILT: "other" }, 1, true],
  [{ RESULT: "errored" }, 1, true],
  [{ RESULT: "queued" }, 1, true],
]) {
  const result = run(pages, {
    HEAD: expected,
    BUILT: expected,
    SOURCE: "legacy gh-pages /",
    LAST: "built",
    RESULT: "built",
    ...overrides,
  });
  assert.equal(result.status, code, result.stderr);
  assert.equal(result.stderr.includes("POST"), post);
}
console.log("7 Pages scenarios passed with a stub GitHub CLI");
