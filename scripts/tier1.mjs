// Run exactly the same synthetic review against the local build and the public page.
// Only the explicit verify-pages entry point supplies the public URL.
import { verifyBuild } from "./build-gate.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  accessible,
  button,
  cliReport,
  confirmed,
  contextFields,
  downloadBytes,
  november,
  paste,
  see,
  select,
  tabTo,
} from "./worksheet.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const scenario =
  /TradePulse|promotion claims|Distributor submission|Staging export|thousands of VND/i;
const pair = (name) => ["a", "b"].map((side) => `fixtures/understand/${name}/${side}.csv`);
const totals = ["0.00", "250.00", "250.00", "125.00", "0"];

// Record attempts even when offline or rejected. A reset starts another in-memory
// blob worker, which is a local URL and never an HTTP request.
async function load(context, page, url) {
  const dist = "apps/web/dist";
  const assets = new Map([[url, "index.html"]]);
  for (const file of readdirSync(join(dist, "assets"))) {
    const path = `assets/${file}`;
    assets.set(new URL(path, url).href, path);
  }
  const responses = new Map();
  const network = { requestsAfterStartup: 0, unexpectedRequests: 0, sockets: 0, errors: 0 };
  let ready = false;
  let startupRequests = 0;
  context.on("request", (req) => {
    if (!/^https?:/.test(req.url())) return;
    if (ready) network.requestsAfterStartup++;
    else startupRequests++;
    if (!assets.has(req.url()) || req.method() !== "GET") network.unexpectedRequests++;
  });
  await context.route("**/*", (route) => {
    const req = route.request();
    if (ready || !assets.has(req.url()) || req.method() !== "GET") return route.abort();
    return route.continue();
  });
  page.on("websocket", () => network.sockets++);
  page.on("pageerror", () => network.errors++);
  page.on("console", (msg) => {
    if (msg.type() === "error") network.errors++;
  });
  context.on("response", (response) => {
    if (!ready) responses.set(response.url(), response);
  });
  const cookies = (await context.cookies()).length;
  assert.equal(cookies, 0);
  const document = await page.goto(url);
  assert.equal(document?.status(), 200);
  assert.equal(page.url(), url);
  // React can mount the logo after window.load. Keep observing every request
  // until the start screen and its assets settle, before any user input.
  await button(page, "Try a sample").waitFor();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  const loaded = {};
  for (const [address, path] of assets) {
    const response = responses.get(address);
    assert.equal(response?.status(), 200, `Expected ${path} from the checked build`);
    const headers = await response.request().allHeaders();
    assert.ok(!headers.cookie && !headers.authorization, "anonymous request");
    const bytes = await response.body();
    assert.equal(hash(bytes), hash(readFileSync(join(dist, path))), `Unexpected bytes for ${path}`);
    loaded[path] = { bytes: bytes.length, sha256: hash(bytes) };
  }
  ready = true;
  return {
    initialCookies: cookies,
    httpStatus: document.status(),
    startupRequests,
    loaded,
    network,
  };
}

export async function verifyTier1(browser, url, capture) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 1280, height: 870 },
  });
  const scratch = mkdtempSync(join(tmpdir(), "gaptrace-tier1-"));
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.setDefaultNavigationTimeout(30000);
    const result = {
      chrome: browser.version(),
      ...(await load(context, page, url)),
      axe: [],
      comparisons: [],
    };
    const click = (name) => button(page, name).click();
    const dialog = page.getByRole("dialog");
    async function close() {
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
    }
    const reset = async () => {
      await click("Start over");
      await button(page, "Try a sample").waitFor();
    };
    async function generic() {
      assert.doesNotMatch(await page.locator("body").innerText(), scenario);
    }
    async function check(name, shot = false) {
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll("dialog[open]")].every(
              (d) => d.scrollWidth <= d.clientWidth,
            ),
        ),
        name,
      );
      const checks = await accessible(page);
      result.axe.push({
        screen: name,
        width: page.viewportSize().width,
        ...checks,
      });
      if (capture && shot) {
        await page.mouse.move(1, 1);
        await page.screenshot({
          path: join(capture, `${name}.png`),
          fullPage: !(await dialog.count()),
        });
      }
    }
    async function compare(expected) {
      await click("Compare files");
      await see(page, "Comparison results");
      await generic();
      assert.deepEqual(await page.locator("dl.metrics dd").allTextContents(), expected);
    }
    async function review(name, files, key, flags = []) {
      await click("Export results");
      await dialog.waitFor();
      if (name === "sample") await check("downloads", true);
      else await generic();
      const outputs = {};
      for (const [format, label, filename] of [
        ["json", "Ledger JSON", "gaptrace-ledger.json"],
        ["markdown", "Markdown report", "gaptrace-report.md"],
        ["csv", "Evidence CSV", "gaptrace-evidence.csv"],
      ]) {
        const bytes = await downloadBytes(page, label, filename);
        const output = join(scratch, `${name}.${format}`);
        cliReport(files, key, [...flags, "--format", format, "--out", output]);
        assert.ok(bytes.equals(readFileSync(output)), `${name} · ${format} differs from CLI`);
        const content = bytes.toString("utf8");
        assert.ok(bytes.equals(Buffer.from(content)), "expected valid UTF-8");
        assert.doesNotMatch(content, scenario);
        outputs[format] = content;
      }
      const data = JSON.parse(outputs.json);
      assert.equal(data.status, "READY");
      assert.equal(
        outputs.csv.trimEnd().split("\r\n").length,
        1 + data.sources.a.rows + data.sources.b.rows,
      );
      result.comparisons.push({
        name,
        scale: data.scale,
        totals: data.totals,
        entries: data.entries.length,
        sha256: {
          json: hash(outputs.json),
          markdown: hash(outputs.markdown),
          csv: hash(outputs.csv),
        },
      });
      await close();
      return outputs;
    }
    async function inspect(key, refs) {
      await click(`Inspect ${key}`);
      await dialog.waitFor();
      await generic();
      assert.deepEqual(await dialog.locator(".record h3").allTextContents(), refs);
      const text = await dialog.innerText();
      await close();
      return text;
    }

    await check("start", true);
    await click("Try a sample");
    await see(page, "Comparison results");
    await see(page, "Equal totals hide offsetting differences.");
    assert.match(await page.locator(".intro").innerText(), /TradePulse/);
    assert.deepEqual(await page.locator("dl.metrics dd").allTextContents(), totals);
    assert.equal(await page.getByRole("table", { name: "Reconciliation waterfall" }).count(), 1);
    await check("sample", true);
    await page.setViewportSize({ width: 375, height: 870 });
    await check("mobile", true);
    for (const [key, refs] of [
      ["E01, entry 1", ["A1", "B1"]],
      ["E02", ["A2"]],
      ["R03", ["A3", "B3"]],
      ["E01, entry 4", ["B2"]],
    ]) {
      const trigger = button(page, `Inspect ${key}`);
      await tabTo(page, trigger, 24, 7);
      await page.keyboard.press("Enter");
      await dialog.waitFor();
      assert.deepEqual(await dialog.locator(".record h3").allTextContents(), refs);
      if (key === "E02") {
        assert.match(await dialog.innerText(), /reason is unknown/);
        await check("missing", true);
      }
      await close();
      assert.ok(await trigger.evaluate((el) => document.activeElement === el));
    }
    const sample = await review("sample", pair("offset"), "event_id");
    await reset();
    await select(page, ...pair("offset"));
    await see(page, "Review columns");
    await generic();
    for (const side of ["A", "B"]) {
      for (const [role, header] of [
        ["Key", "event_id"],
        ["Amount", "amount"],
      ]) {
        const selected = page.getByLabel(`${role} column ${side}`).locator("option:checked");
        assert.ok((await selected.innerText()).endsWith(`. ${header}`));
      }
    }
    await check("file-mapping");
    await compare(totals);
    await inspect("E01, entry 4", ["B2"]);
    assert.deepEqual(await review("upload", pair("offset"), "event_id"), sample);

    // Continue offline with ordinary inputs after resetting the same page.
    await context.setOffline(true);
    await reset();
    await select(page, ...pair("cutoff"));
    await contextFields(page, "2");
    await compare(["−30.00", "130.00", "130.00", "0.00", "0"]);
    await see(page, "Cutoff hint");
    await review("tentative", pair("cutoff"), "event_id", ["--date", "occurred_at"]);
    await click("Edit columns");
    await november(page);
    await compare(["−30.00", "130.00", "130.00", "130.00", "0"]);
    await inspect("C01", ["A1"]);
    await check("cutoff", true);
    await review("confirmed", pair("cutoff"), "event_id", ["--date", "occurred_at", ...confirmed]);

    await reset();
    await select(page, ...pair("collision"));
    await page.getByLabel("Remove leading zeros").check();
    await see(page, "1 key collision");
    await compare(["+5.00", "5.00", "0.00", "0.00", "1"]);
    await see(page, "Item-level gross is unknown.");
    await inspect("17, entry 1", ["A1", "A2", "B1", "B2"]);
    await check("collision", true);
    const collision = await review("collision", pair("collision"), "item_id", ["--leading-zeros"]);
    assert.equal(JSON.parse(collision.json).totals.itemGross, null);

    await reset();
    const files = [];
    for (const side of ["A", "B"]) {
      const text = `Mã\tamount\tnote\nĐỏ\t${side === "A" ? "9.25" : "9.26"}\t"Đợt 1\nĐợt 2"\n=1+1\t3.00\t<example>`;
      const file = join(scratch, `${side}.tsv`);
      files.push(file);
      writeFileSync(file, text);
      await paste(page, side, text);
    }
    await click("Review columns");
    await see(page, "Review columns");
    await generic();
    await see(page, "Pasted data");
    await compare(["+0.01", "0.01", "0.01", "0.00", "0"]);
    const evidence = await inspect("Đỏ", ["A1", "B1"]);
    assert.match(evidence, /Đợt 1\s+Đợt 2/);
    await check("paste", true);
    const pasted = await review("paste", files, "Mã");
    assert.match(pasted.csv, /"'=1\+1"/);
    assert.match(pasted.markdown, /Đỏ/);
    assert.doesNotMatch(pasted.json, /Đỏ|=1\+1/);
    await reset();
    result.build = await verifyBuild(page, scratch, check);
    assert.deepEqual(result.network, {
      requestsAfterStartup: 0,
      unexpectedRequests: 0,
      sockets: 0,
      errors: 0,
    });
    return result;
  } finally {
    await context.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}
