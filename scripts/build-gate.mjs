// Continue the signed-out replay in the same monitored context. All paths
// below refer to the two synthetic sources and fresh, temporary outputs.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { button, cliReport, downloadBytes, see, select } from "./worksheet.mjs";

const files = ["fixtures/masking/a.csv", "fixtures/masking/b.csv"];
const canaries = /b17|public-credit|2037-06|=1\+1/i;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function independent(scratch, certificate, anchor) {
  const original = join(scratch, "certificate.json");
  writeFileSync(original, certificate);
  function verify(path, status, result, reason, ...args) {
    const run = spawnSync("./verifier/gaptrace-verify", [path, ...files, ...args], {
      encoding: "utf8",
    });
    if (run.error) throw run.error;
    assert.equal(run.status, status, run.stderr);
    assert.equal(run.stderr, "");
    const observed = JSON.parse(run.stdout);
    assert.deepEqual(observed, { result, reason });
    return observed;
  }
  const checks = {
    original: verify(original, 0, "VERIFIED", "ok", "--expected-sha256", anchor),
    unanchored: verify(original, 2, "CONSISTENT", "no_anchor"),
  };
  // Check the actual assignments and arithmetic, even with no external digest.
  for (const mutation of ["entry", "coverage"]) {
    const path = join(scratch, `${mutation}.json`);
    const doc = JSON.parse(certificate.toString("utf8"));
    if (mutation === "entry") doc.entries[0].delta = "999";
    else doc.entries[0].a.push(doc.entries[0].a[0]);
    writeFileSync(path, JSON.stringify(doc));
    checks[mutation] = verify(path, 1, "INVALID", mutation);
  }
  return checks;
}

export async function verifyBuild(page, scratch, check) {
  const click = (name) => button(page, name).click();
  const hide = (name) => page.getByRole("checkbox", { name: `Mask ${name}`, exact: true }).check();
  await page.setViewportSize({ width: 1280, height: 870 });
  await select(page, ...files);
  await click("Mask columns");
  const flags = ["--trim", "--ascii-case"];
  for (const name of ["id", "note", "when", "category"]) {
    await hide(name);
    flags.push("--mask", name);
  }
  await page.getByLabel("Trim spaces and tabs").check();
  await page.getByLabel("Ignore ASCII case").check();
  await see(page, "4 rows change");
  assert.doesNotMatch(await page.content(), canaries);
  await check("mask", true);
  await click("Compare files");
  await see(page, "146,389,257.06");
  await click("Inspect entry 1");
  await page.getByRole("dialog", { name: "Row evidence" }).waitFor();
  assert.deepEqual(await page.locator(".record h3").allTextContents(), ["A1", "B1", "B2"]);
  assert.equal(await page.locator(".record dd").getByText("[masked]", { exact: true }).count(), 12);
  assert.doesNotMatch(await page.content(), canaries);
  await check("masked-evidence", true);
  await page.keyboard.press("Escape");
  await click("Export results");
  const downloads = {};
  let python;
  for (const [format, label, filename] of [
    ["json", "Ledger JSON", "gaptrace-ledger.json"],
    ["csv", "Evidence CSV", "gaptrace-evidence.csv"],
    ["markdown", "Markdown report", "gaptrace-report.md"],
    ["certificate", "Download certificate", "certificate.json"],
  ]) {
    if (format === "certificate")
      await page.getByText("Reconciliation certificate", { exact: true }).press("Enter");
    const bytes = await downloadBytes(page, label, filename);
    const output = join(scratch, `masked.${format}`);
    cliReport(files, "id", [...flags, "--format", format, "--out", output]);
    assert.ok(bytes.equals(readFileSync(output)), `${format} did not match CLI`);
    const text = bytes.toString("utf8");
    assert.doesNotMatch(text, canaries);
    if (format === "markdown" || format === "csv")
      assert.equal(text.match(/\[masked\]/g)?.length, 6);
    downloads[format] = sha256(bytes);
    if (format === "certificate") python = independent(scratch, bytes, downloads[format]);
  }
  await page.keyboard.press("Escape");
  await click("Verify certificate");
  const dialog = page.getByRole("dialog");
  const attach = (label, path) => dialog.getByLabel(label, { exact: true }).setInputFiles(path);
  await attach("Source A", files[0]);
  await attach("Source B", files[1]);
  await attach("Certificate JSON", join(scratch, "certificate.json"));
  await dialog.getByLabel("Trusted SHA-256", { exact: true }).fill(downloads.certificate);
  await click("Check locally");
  await see(page, "VERIFIED");
  await dialog.getByLabel("Trusted SHA-256", { exact: true }).fill("");
  await attach("Certificate JSON", join(scratch, "entry.json"));
  await click("Check locally");
  await see(page, "INVALID");
  await page.keyboard.press("Escape");
  await click("Edit columns");
  await click("Mask columns");
  await hide("amount");
  await page.setViewportSize({ width: 375, height: 870 });
  await click("Compare files");
  await see(page, "Amounts hidden");
  assert.equal(await button(page, "Export results").count(), 0);
  assert.equal(await button(page, "Simulate repairs").count(), 0);
  assert.doesNotMatch(await page.content(), /73,?194,?628|146,?389|b17-|public-credit/i);
  const counts = await page
    .getByRole("table", { name: "Comparison counts" })
    .locator("tbody tr")
    .allTextContents();
  assert.deepEqual(counts, ["Only in A11", "Unresolved13", "Matched12"]);
  await check("counts", true);
  return {
    downloads,
    python,
    browser: { original: "VERIFIED", entry: "INVALID" },
    amountMasked: true,
  };
}
