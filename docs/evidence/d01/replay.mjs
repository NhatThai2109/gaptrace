// Timed D01 rehearsal on the local production build, using synthetic files only.
// Run from the repository root. This measures automation, including captures.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { preview } from "vite";
import { button, downloadBytes, see, select } from "../../../scripts/worksheet.mjs";

const out = mkdtempSync(join(tmpdir(), "gaptrace-rehearsal-"));
const dir = "fixtures/certificate/v1/offset";
const read = (file) => readFileSync(file, "utf8");
const command = (name, ...args) => execFileSync(name, args, { encoding: "utf8" }).trim();
const node = (...args) => command(process.execPath, ...args);
const report = {
  revision: command("git", "rev-parse", "HEAD"),
  node: process.version,
  steps: [],
};
const start = performance.now();
const elapsed = () => Math.round(performance.now() - start);
const step = (name, data) => report.steps.push({ name, elapsedMs: elapsed(), ...data });

const sources = ["a", "b"].map((side) => read(`${dir}/${side}.csv`));
for (const csv of sources) {
  const rows = csv.trimEnd().split("\n").slice(1);
  assert.equal(rows.length, 3);
  const total = rows.reduce((sum, row) => sum + BigInt(row.split(",")[1].replace(".", "")), 0n);
  assert.equal(total, 23000n);
}
step("Originals", { rows: [3, 3], totals: ["230.00", "230.00"] });

const server = await preview({
  root: "apps/web",
  preview: { host: "127.0.0.1", port: 0 },
});
let browser;
try {
  browser = await chromium.launch({ channel: process.env.GAPTRACE_BROWSER || "chrome" });
  report.browser = browser.version();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 920 },
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(8000);
  const dialog = page.getByRole("dialog");
  const click = (label) => button(page, label).click();
  const close = async () => {
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  };
  const capture = async (name) => {
    if (await dialog.isVisible()) {
      await dialog.screenshot({ path: join(out, `${name}.png`), animations: "disabled" });
      return;
    }
    await page.screenshot({
      path: join(out, `${name}.png`),
      fullPage: true,
      animations: "disabled",
    });
  };
  const metrics = () => page.locator("dl.metrics dd").allTextContents();
  const refs = () => dialog.locator(".record h3").allTextContents();
  await page.goto(server.resolvedUrls.local[0]);
  await button(page, "Try a sample").waitFor();
  await page.waitForLoadState("networkidle");
  await page.context().setOffline(true);

  await click("Try a sample");
  await see(page, "Equal totals hide offsetting differences.");
  assert.deepEqual(await metrics(), ["0.00", "250.00", "250.00", "125.00", "0"]);
  await capture("sample");
  await page
    .locator(".bridge")
    .screenshot({ path: join(out, "waterfall.png"), animations: "disabled" });
  const evidence = {};
  for (const [key, label, row] of [
    ["E01, entry 4", "Duplicate copy", "B2"],
    ["E02", "Only in A", "A2"],
  ]) {
    await click(`Show ${label} entries`);
    await click(`Inspect ${key}`);
    await dialog.waitFor();
    evidence[label] = await refs();
    assert.deepEqual(evidence[label], [row]);
    await capture(row);
    await close();
    await click("Show all entries");
  }
  step("Sample", { metrics: await metrics(), evidence });
  await click("Simulate repairs");
  await dialog.getByRole("checkbox", { name: /Remove copy/ }).check();
  await dialog.getByText("−125.00", { exact: true }).waitFor();
  const amounts = () =>
    dialog
      .locator("tbody tr")
      .evaluateAll((list) => list.map((row) => Array.from(row.cells, (cell) => cell.textContent)));
  const predicted = await amounts();
  assert.deepEqual(predicted[1], ["Net gap", "0.00", "−125.00", "—"]);
  await click("Run on copy");
  await see(page, "Prediction matched");
  const measured = await amounts();
  assert.deepEqual(measured, [
    ["B total", "230.00", "105.00", "105.00"],
    ["Net gap", "0.00", "−125.00", "−125.00"],
    ["Gross", "250.00", "—", "125.00"],
  ]);
  await capture("repair");
  await close();
  step("Copy", { predicted, measured });

  await click("Export results");
  await page.getByText("Reconciliation certificate", { exact: true }).press("Enter");
  await page.getByLabel("Contract file", { exact: true }).setInputFiles(`${dir}/gaptrace.yml`);
  const cert = await downloadBytes(page, "Download certificate", "certificate.json");
  assert.deepEqual(cert, readFileSync(`${dir}/certificate.json`));
  await close();
  const proof = node("scripts/demo.mjs");
  step("Independent check and policy", { proof: proof.split("\n") });

  await click("Verify certificate");
  const attach = (name, file) => dialog.getByLabel(name, { exact: true }).setInputFiles(file);
  const bundle = (buffer) => ({ name: "certificate.json", mimeType: "application/json", buffer });
  await attach("Certificate JSON", bundle(cert));
  await attach("Source A", `${dir}/a.csv`);
  await attach("Source B", `${dir}/b.csv`);
  await attach("Contract", `${dir}/gaptrace.yml`);
  const digest = dialog.getByLabel("Trusted SHA-256", { exact: true });
  await digest.fill(read(`${dir}/trusted.sha256`).trim());
  await click("Check locally");
  await see(page, "VERIFIED");
  await capture("verified");
  const changed = JSON.parse(cert.toString("utf8"));
  changed.entries[3].delta = "12501";
  await digest.fill("");
  await click("Check locally");
  await see(page, "CONSISTENT");
  await attach("Certificate JSON", bundle(Buffer.from(JSON.stringify(changed))));
  await click("Check locally");
  await see(page, "INVALID");
  await see(page, "An entry amount differs from the sum of its referenced rows.");
  await capture("invalid");
  await close();
  step("Browser check", {
    original: "VERIFIED",
    originalWithoutDigest: "CONSISTENT",
    alteredDeltaWithoutDigest: "INVALID",
  });

  await click("Start over");
  const collision = "fixtures/understand/collision";
  await select(page, `${collision}/a.csv`, `${collision}/b.csv`);
  await page.getByLabel("Remove leading zeros").check();
  await see(page, "1 key collision");
  await click("Compare files");
  await see(page, "Item-level gross is unknown.");
  assert.deepEqual(await metrics(), ["+5.00", "5.00", "0.00", "0.00", "1"]);
  await capture("collision");
  await click("Inspect 17, entry 1");
  await dialog.waitFor();
  assert.deepEqual(await refs(), ["A1", "A2", "B1", "B2"]);
  step("Collision", { metrics: await metrics(), refs: await refs() });

  const scores = JSON.parse(read("bench/gapbench/results.json")).holdout;
  const replay = JSON.parse(node("bench/gapbench/run.mjs", "--case", "3306004023", "second-sale"));
  const sale = replay.rows.find((row) => row.side === "b" && row.row === 3);
  assert.equal(sale.truth, "only_b");
  assert.equal(sale.gaptrace, "duplicate");
  const regression = node(
    "node_modules/vitest/vitest.mjs",
    "run",
    "tests/dates.test.ts",
    "-t",
    "R01 a one-sided group",
    "--no-color",
  );
  assert.match(regression, /1 passed/);
  step("Limits and correction", {
    baseline: scores.baseline.review.rows,
    patterns: scores.gaptrace.patterns.rows,
    sale,
    cutoffRegression: "1 passed",
  });
  report.totalMs = elapsed();
  writeFileSync(join(out, "run.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Rehearsal passed in ${report.totalMs} ms. Synthetic evidence in ${out}`);
} finally {
  await browser?.close();
  await server.close();
}
