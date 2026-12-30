import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";

export const button = (page, name) => page.getByRole("button", { name, exact: true });
// Locate by literal header on both the published and numbered worksheet.
export const maskBox = (page, name) =>
  page
    .locator(".mask-fields label")
    .filter({ has: page.getByText(name, { exact: true }) })
    .getByRole("checkbox");
export const see = (page, text) => page.getByText(text, { exact: true }).first().waitFor();

export async function select(page, a, b) {
  await page.getByLabel("Choose file A").setInputFiles(a);
  await page.getByLabel("Choose file B").setInputFiles(b);
  await button(page, "Review columns").click();
}
export async function accessible(page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  return {
    violations: result.violations.length,
    incomplete: result.incomplete.map((rule) => rule.id).sort(),
  };
}

export async function paste(page, side, content) {
  await button(page, `Paste data for ${side}`).click();
  await page.getByRole("textbox").fill(content);
  await button(page, "Use data").click();
}

export async function contextFields(page, date, category) {
  await page.getByText("Event time and category", { exact: true }).click();
  for (const side of ["A", "B"]) {
    if (date) await page.getByLabel(`Event time ${side}`, { exact: true }).selectOption(date);
    if (category) await page.getByLabel(`Category ${side}`, { exact: true }).selectOption(category);
  }
}
export async function november(page) {
  await page.getByLabel("Use confirmed reporting windows").check();
  for (const side of ["A", "B"]) {
    const zone = side === "A" ? "+07:00" : "Z";
    await page.getByLabel(`Window start ${side}`).fill(`2026-11-01T00:00:00${zone}`);
    await page.getByLabel(`Window end ${side}`).fill(`2026-12-01T00:00:00${zone}`);
  }
}

// Use real Tab navigation. Locator.press() alone can hide an unreachable opener.
export async function tabTo(page, target, limit = 24, margin = 0) {
  for (let i = 0; i <= limit; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) {
      const box = await target.boundingBox();
      assert.ok(
        box && box.y >= margin && box.y + box.height + margin <= page.viewportSize().height,
        "focused control in view",
      );
      return;
    }
    await page.keyboard.press("Tab");
  }
  assert.fail(`Tab did not reach ${target}`);
}

export function cliReport(files, key, extra) {
  const result = spawnSync(
    process.execPath,
    ["apps/cli/dist/index.js", "run", ...files, "--key", key, "--measure", "amount", ...extra],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

export async function downloadBytes(page, label, name) {
  const control = button(page, label);
  const [download] = await Promise.all([page.waitForEvent("download"), control.press("Enter")]);
  assert.equal(download.suggestedFilename(), name);
  assert.equal(await download.failure(), null);
  const bytes = readFileSync(await download.path());
  await download.delete();
  return bytes;
}

export async function downloadReport(page, label, name) {
  return (await downloadBytes(page, label, name)).toString("utf8");
}

export const confirmed = [
  "--window-a",
  "2026-11-01T00:00:00+07:00/2026-12-01T00:00:00+07:00",
  "--window-b",
  "2026-11-01T00:00:00Z/2026-12-01T00:00:00Z",
];
