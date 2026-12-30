// Read registry metadata only. Never install a candidate or change a pin.
import assert from "node:assert/strict";
import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";

const version = /^\d+\.\d+\.\d+$/;
const sha = /^[a-f0-9]{40}$/;

export function inventory(packages, documents) {
  const pins = new Map();
  const workspaces = Object.entries(packages).filter(([path]) => !path.includes("node_modules/"));
  const local = new Set(workspaces.map(([, pkg]) => pkg.name));
  for (const [, pkg] of workspaces) {
    for (const [name, pin] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
      if (local.has(name)) continue;
      assert.match(name, /^(?:@[\w.-]+\/)?[\w.-]+$/);
      assert.match(pin, version);
      assert.equal(packages[`node_modules/${name}`]?.version, pin, `Review lock for ${name}`);
      pins.set(name, pin);
    }
  }
  const actions = new Map();
  for (const doc of documents) {
    const steps = doc.jobs
      ? Object.values(doc.jobs).flatMap((job) => [job, ...(job.steps ?? [])])
      : doc.runs.steps;
    for (const { uses } of steps) {
      if (!uses || uses.startsWith("./")) continue;
      const match = /^(actions\/[\w.-]+)@([a-f0-9]{40})$/.exec(uses);
      assert.ok(match, "Review unpinned or unsupported Action source");
      const [, name, pin] = match;
      if (actions.has(name)) assert.equal(actions.get(name), pin, `Inconsistent pins for ${name}`);
      actions.set(name, pin);
    }
  }
  assert.ok(pins.size && actions.size, "Empty dependency inventory");
  return { pins, actions };
}

async function read(url) {
  const headers = {};
  if (new URL(url).origin === "https://api.github.com" && process.env.GH_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
  }
  const response = await fetch(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  assert.ok(response.ok, `Metadata unavailable · HTTP ${response.status}`);
  return response.json();
}

export async function report({ pins, actions }, get = read) {
  const rows = [];
  for (const [name, pin] of pins) {
    const latest = await get(`https://registry.npmjs.org/${encodeURIComponent(name)}/latest`);
    assert.equal(latest.name, name);
    assert.match(latest.version, version);
    rows.push([name, pin, latest.version, pin === latest.version ? "current" : "review"]);
  }
  for (const [name, pin] of actions) {
    const url = `https://api.github.com/repos/${name}`;
    const { tag_name: tag } = await get(`${url}/releases/latest`);
    assert.match(tag, /^v\d+\.\d+\.\d+$/);
    const commit = await get(`${url}/commits/${tag}`);
    assert.match(commit.sha, sha);
    rows.push([
      name,
      pin.slice(0, 12),
      `${tag} (${commit.sha.slice(0, 12)})`,
      pin === commit.sha ? "current" : "review",
    ]);
  }
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const workflows = readdirSync(".github/workflows").filter((name) => /\.ya?ml$/.test(name));
  const files = ["action.yml", ...workflows.map((name) => `.github/workflows/${name}`)];
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const deps = inventory(
    lock.packages,
    files.map((file) => parse(readFileSync(file, "utf8"))),
  );
  const rows = await report(deps);
  const summary = [
    `Checked ${deps.pins.size} direct npm pins and ${deps.actions.size} external Actions. Review ${rows.filter((r) => r[3] === "review").length} differences.`,
    "",
    "| Dependency | Pinned | Latest stable | Decision |",
    "|---|---|---|---|",
    ...rows.map((row) => `| ${row.join(" | ")} |`),
    "",
  ].join("\n");
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
}
