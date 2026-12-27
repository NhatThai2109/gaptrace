import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import { preview } from "vite";

// Always test the production bundle, including its CSP, from a project subpath.
let server;
let browser;
let url;
before(async () => {
  server = await preview({
    root: "apps/web",
    base: "/gaptrace/",
    preview: { host: "127.0.0.1", port: 0 },
  });
  url = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: process.env.GAPTRACE_BROWSER || "chrome" });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

const button = (page, name) => page.getByRole("button", { name, exact: true });
const see = (page, text) => page.getByText(text, { exact: true }).first().waitFor();
const fixture = (name, content) => ({ name, mimeType: "text/plain", buffer: Buffer.from(content) });
const claims = (side) => readFileSync(`fixtures/understand/offset/${side}.csv`);
async function select(page, a, b) {
  await page.getByLabel("Choose file A").setInputFiles(a);
  await page.getByLabel("Choose file B").setInputFiles(b);
  await button(page, "Review columns").click();
}
async function accessible(page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
}
async function worksheet(t, width = 1280) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width, height: 870 },
  });
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const requests = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("websocket", () => requests.push("socket"));
  await context.route("**/*", (route) => {
    const target = new URL(route.request().url());
    if (target.origin !== new URL(url).origin) {
      requests.push("external request");
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(url);
  await button(page, "Try a sample").waitFor();
  await page.evaluate(() => document.fonts.ready);
  // Context events cover requests initiated in dedicated workers as well as the page.
  context.on("request", (req) => requests.push(req.resourceType()));
  t.after(() => {
    assert.deepEqual(requests, [], "no requests after startup");
    assert.deepEqual(errors, []);
  });
  return page;
}

test("offline sample and real file imports give the same grouped evidence at 375px", async (t) => {
  const page = await worksheet(t, 375);
  const fits = async () =>
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
  await fits();
  await accessible(page);
  await page.context().setOffline(true);
  await button(page, "Try a sample").click();
  for (const mode of ["sample", "files"]) {
    await see(page, "Comparison results");
    assert.equal(await page.getByText("230.00", { exact: true }).count(), 2);
    await see(page, "250.00");
    await see(page, "Unresolved");
    await see(page, "Only in A");
    await see(page, "Matched");
    await see(page, "+125.00");
    await see(page, "−125.00");
    await fits();
    for (const [key, refs] of [
      ["E01", ["A1", "B1", "B2"]],
      ["E02", ["A2"]],
      ["R03", ["A3", "B3"]],
    ]) {
      await button(page, `Inspect ${key}`).press("Enter");
      for (const ref of refs) await see(page, ref);
      await fits();
      await page.keyboard.press("Escape");
    }
    await button(page, "Start over").click();
    if (mode === "sample") {
      await select(page, fixture("a.csv", claims("a")), fixture("b.csv", claims("b")));
      await fits();
      await button(page, "Compare files").click();
    }
  }
  await see(page, "Compare two files");
  assert.equal(await page.getByText("E01").count(), 0);
});

test("structural errors omit cell text, ambiguous decimals require a choice, edits recompute", async (t) => {
  const page = await worksheet(t);
  const b = fixture("right.tsv", "id\tamount\nkey\t1.23");
  await select(page, fixture("bad.csv", "id,amount\nkey,2,SECRET"), b);
  const alert = page.getByRole("alert");
  await alert.waitFor();
  assert.match(await alert.innerText(), /A.+row 1/i);
  assert.doesNotMatch(await page.locator("body").innerText(), /SECRET/);
  await page.getByLabel("Choose file A").setInputFiles(fixture("a.csv", 'id,amount\nkey,"1,234"'));
  await button(page, "Review columns").click();
  await button(page, "Compare files").click();
  await see(page, "Review columns");
  await alert.waitFor();
  assert.match(await alert.innerText(), /format/i);
  assert.equal(await page.getByText("Net difference").count(), 0);
  await page.getByLabel("Number format A").selectOption("comma");
  await button(page, "Compare files").click();
  await see(page, "−0.004");
  await see(page, "Value changed");
  await button(page, "Edit columns").click();
  await page.getByLabel("Number format A").selectOption("dot");
  await button(page, "Compare files").click();
  await see(page, "−1,232.77");
  assert.equal(await page.getByText("−0.004").count(), 0);
  await accessible(page);
});

test("cancel drops the active worker and permits an immediate new run", async (t) => {
  const page = await worksheet(t);
  const big = fixture("many.csv", "id,amount\n" + "old,30\n".repeat(190000));
  await select(page, big, big);
  await button(page, "Cancel").click();
  await see(page, "Compare two files");
  await button(page, "Try a sample").click();
  await see(page, "250.00");
  await button(page, "Inspect E01").click();
  await see(page, "B2");
  assert.equal(await page.getByText("old", { exact: true }).count(), 0);
  await accessible(page);
});
