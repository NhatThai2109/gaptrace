import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { sheet } from "./build.mjs";
import { generate } from "./generate.mjs";

test("the offline timer gates each new pair and retains a wrong first submission", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gaptrace-clock-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "trial.html");
  writeFileSync(file, sheet());
  const browser = await chromium.launch({ channel: process.env.GAPTRACE_BROWSER || "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 375, height: 840 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("request", (request) => {
    if (!request.url().startsWith("file:")) errors.push(request.resourceType());
  });
  await page.addInitScript(() => {
    crypto.getRandomValues = (a) => a.fill(121);
  });
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(file).href);
  const checkWidth = async () =>
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const download = async (name) => {
    const pending = page.waitForEvent("download");
    await page.getByRole("link", { name }).click();
    const data = await pending;
    return readFileSync(await data.path(), "utf8");
  };
  const tasks = generate(4000121);
  for (const [i, name] of ["spreadsheet", "GapTrace"].entries()) {
    await checkWidth();
    assert.equal(await page.getByRole("link").count(), 0);
    await page.getByRole("button", { name: `Start ${name} task` }).click();
    assert.equal(await download("Download A"), tasks[i].a);
    assert.equal(await download("Download B"), tasks[i].b);
    await checkWidth();
    const gap = page.getByLabel("Net difference");
    await gap.fill("1e3");
    await page.getByRole("button", { name: "Submit and stop clock" }).click();
    assert(await gap.isVisible());
    await gap.fill(i === 0 ? "0.00" : tasks[i].answer.gap.replace(".", ",").replace("-", "−"));
    await page
      .getByLabel("IDs with different totals")
      .fill(i === 0 ? "wrong" : tasks[i].answer.keys.toReversed().join(", "));
    await page.getByRole("button", { name: "Submit and stop clock" }).click();
  }
  const result = JSON.parse(await download("Save results"));
  const [a, b] = result.attempts;
  assert.deepEqual(result, {
    seed: 4000121,
    attempts: [
      { method: "Spreadsheet", elapsedMs: a.elapsedMs, gapCorrect: false, keysCorrect: false },
      { method: "GapTrace", elapsedMs: b.elapsedMs, gapCorrect: true, keysCorrect: true },
    ],
  });
  assert(result.attempts.every((row) => Number.isSafeInteger(row.elapsedMs) && row.elapsedMs > 0));
  await checkWidth();
  assert.deepEqual(errors, []);
});
