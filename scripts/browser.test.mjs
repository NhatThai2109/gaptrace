import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { preview } from "vite";
import { verifyTier1 } from "./tier1.mjs";
import {
  button,
  maskBox,
  see,
  select,
  accessible,
  paste,
  contextFields,
  november,
  tabTo,
  cliReport,
  downloadReport,
  downloadBytes,
  confirmed,
} from "./worksheet.mjs";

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

const fixture = (name, content) => ({ name, mimeType: "text/plain", buffer: Buffer.from(content) });
const claims = (side) => readFileSync(`fixtures/understand/offset/${side}.csv`);
async function worksheet(t, width = 1280, setup) {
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
  if (setup) await page.addInitScript(setup);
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
    assert.equal(
      await bridge(page).locator(".a, .b").getByText("230.00", { exact: true }).count(),
      2,
    );
    await see(page, "250.00");
    await see(page, "Duplicate copy");
    assert.deepEqual(await page.locator("dl.metrics dd").allTextContents(), [
      "0.00",
      "250.00",
      "250.00",
      "125.00",
      "0",
    ]);
    await see(page, "1 non-unique key");
    await see(page, "Only in A");
    await see(page, "Matched");
    await see(page, "+125.00");
    await see(page, "−125.00");
    await fits();
    for (const [key, refs] of [
      ["E01, entry 1", ["A1", "B1"]],
      ["E01, entry 4", ["B2"]],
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
  const big = fixture("many.csv", `id,amount\n${"old,30\n".repeat(190000)}`);
  await select(page, big, big);
  await button(page, "Cancel").click();
  await see(page, "Compare two files");
  await button(page, "Try a sample").click();
  await see(page, "250.00");
  await button(page, "Inspect E01, entry 4").click();
  await see(page, "B2");
  assert.equal(await page.getByText("old", { exact: true }).count(), 0);
  await accessible(page);
});

test("identical repeated inputs pair once per copy and still warn about non-unique keys", async (t) => {
  const page = await worksheet(t);
  for (const side of ["A", "B"]) await paste(page, side, "id,amount\nx,1\nx,1");
  await button(page, "Review columns").click();
  await button(page, "Compare files").click();
  await see(page, "1 non-unique key");
  await see(page, "Amounts match. Review repeated keys.");
  assert.equal(await breakdown(page).getByText("Matched", { exact: true }).count(), 2);
  for (const n of [1, 2]) {
    await button(page, `Inspect x, entry ${n}`).click();
    for (const ref of ["A", "B"]) await see(page, `${ref}${n}`);
    await page.keyboard.press("Escape");
  }
});

test("zero-valued records, padding and invisible key characters remain distinguishable", async (t) => {
  const page = await worksheet(t);
  await select(
    page,
    fixture("a.csv", "id,amount\nx,0\n y,0"),
    fixture("b.csv", "id,amount\nx\u200B,0\ny,0"),
  );
  await button(page, "Compare files").click();
  await see(page, "Only in B");
  const keys = await breakdown(page).locator("tbody th button").allTextContents();
  assert.deepEqual(keys, ["x", '" y"', '"x\\u200b"', "y"]);
  await see(page, "The amounts balance. Some keys still need review.");
  await button(page, 'Inspect "x\\u200b"').click();
  await see(page, "B1");
});

test("paged raw rows stay inert and a change past the first page survives filtering", async (t) => {
  const page = await worksheet(t, 375);
  const shared = Array.from({ length: 20 }, (_, i) => `k${i}\t1\t=${i}+1\n`).join("");
  const markup = '<img src="/canary" onerror="alert(1)">';
  const header = "Mã\tSố tiền\tNotes\n";
  const group = "Đỏ\t1\t=2+2\n".repeat(8);
  await paste(page, "A", `${header}${shared}${group}`);
  const quoted = `"${markup.replaceAll('"', '""')}"`;
  await paste(page, "B", `${header}${shared}Đỏ\t8\t${quoted}\n`);
  await button(page, "Review columns").click();
  await accessible(page);
  await button(page, "Compare files").click();
  await see(page, "1–20 of 21");
  await button(page, "Next page").click();
  await see(page, "21–21 of 21");
  await page.getByRole("checkbox").check();
  await see(page, "Unresolved");
  await button(page, "Inspect Đỏ, entry 21").click();
  await see(page, "A28");
  await see(page, "=2+2");
  await page.getByRole("dialog").getByRole("button", { name: "Next page" }).click();
  await see(page, "B21");
  await see(page, markup);
  assert.equal(await page.locator("dialog img").count(), 0);
});

test("manual mapping preserves large exact amounts, both signs, and a clean rerun", async (t) => {
  const page = await worksheet(t);
  const first = fixture("first.csv", "ref,old,value2\nx,9,9007199254740992.01");
  const second = fixture("second.csv", "id,amount\nx,9007199254740992.02");
  await select(page, first, second);
  assert.ok(await button(page, "Compare files").isDisabled());
  await page.getByLabel("Amount column A").selectOption("3");
  await button(page, "Compare files").click();
  await see(page, "+0.01");
  await see(page, "9,007,199,254,740,992.01");
  await button(page, "Edit columns").click();
  await button(page, "Back to files").click();
  await button(page, "Swap files").click();
  await button(page, "Review columns").click();
  await page.getByLabel("Amount column B").selectOption("3");
  await button(page, "Compare files").click();
  await see(page, "−0.01");
  await button(page, "Start over").click();
  await select(page, second, second);
  await button(page, "Compare files").click();
  await see(page, "All selected keys and amounts match.");
  await see(page, "Matched");
  assert.equal(await page.getByText("−0.01", { exact: true }).count(), 0);
});

test("normalization previews a collision offline, preserves four references and restores raw keys", async (t) => {
  const page = await worksheet(t, 375);
  await page.context().setOffline(true);
  const source = (side) =>
    fixture(`${side}.csv`, readFileSync(`fixtures/understand/collision/${side}.csv`));
  await select(page, source("a"), source("b"));
  await page.getByLabel("Remove leading zeros").check();
  await see(page, "1 key collision");
  await see(page, "0017");
  await see(page, "017");
  await accessible(page);
  await button(page, "Compare files").click();
  await see(page, "Key collision");
  await see(page, "Item-level gross is unknown.");
  assert.deepEqual(await page.locator("dl.metrics dd").allTextContents(), [
    "+5.00",
    "5.00",
    "0.00",
    "0.00",
    "1",
  ]);
  await button(page, "Inspect 17, entry 1").press("Enter");
  for (const ref of ["A1", "A2", "B1", "B2"]) await see(page, ref);
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  await button(page, "Use raw keys").click();
  await button(page, "Compare files").click();
  await see(page, "205.00");
  await button(page, "Inspect 0017").waitFor();
  assert.equal(await page.getByText("Key collision", { exact: true }).count(), 0);
  await button(page, "Start over").click();
  await button(page, "Try a sample").click();
  await see(page, "Duplicate copy");
});

test("grouping is explicit, equal totals cannot hide offsets, and NFC stays opt-in", async (t) => {
  const page = await worksheet(t);
  await select(
    page,
    fixture("a.csv", "id,amount\nx,2\nx,5\né,4\ne\u0301,4"),
    fixture("b.csv", "id,amount\nx,1\nx,6\né,4"),
  );
  await page.getByText(/NFC would merge/).waitFor();
  assert.equal(await page.getByLabel("Unicode NFC").isChecked(), false);
  await page.getByLabel("Totals by key").check();
  await button(page, "Compare files").click();
  await see(page, "−4");
  await see(page, "Offset within key");
  await button(page, "Inspect x, entry 1").click();
  for (const ref of ["A1", "A2", "B1", "B2"]) await see(page, ref);
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  await page.getByLabel("Unicode NFC").check();
  await see(page, "1 key collision");
  await button(page, "Compare files").click();
  await see(page, "Key collision");
  await see(page, "Offset within key");
});

test("formatting cannot explain a monetary change", async (t) => {
  const page = await worksheet(t);
  await select(
    page,
    fixture("a.csv", "id,amount\n ABC ,9\n xyz,10"),
    fixture("b.csv", "id,amount\nabc,9\nxyz,12"),
  );
  await page.getByLabel("Trim spaces and tabs").check();
  await page.getByLabel("Ignore ASCII case").check();
  await button(page, "Compare files").click();
  await see(page, "Key formatting");
  await see(page, "Value changed");
  assert.deepEqual(await page.locator("dl.metrics dd").allTextContents(), [
    "+2",
    "2",
    "2",
    "0",
    "0",
  ]);
  await button(page, "Inspect xyz").click();
  await page.getByText(/Raw keys differ/).waitFor();
});

test("an existing trim collision cannot hide an additional NFC merge", async (t) => {
  const page = await worksheet(t);
  await select(
    page,
    fixture("a.csv", "id,amount\né,2\n é,3\ne\u0301,4"),
    fixture("b.csv", "id,amount\né,9"),
  );
  await page.getByLabel("Trim spaces and tabs").check();
  await see(page, "1 key collision");
  assert.match(await page.locator(".preview").innerText(), /NFC would merge/);
  await page.getByLabel("Unicode NFC").check();
  await see(page, '"e\\u0301"');
  await button(page, "Compare files").click();
  await button(page, "Inspect é, entry 1").click();
  await see(page, '"e\\u0301"');
});

test("opposite postings stay visible at zero net and totals mode withdraws the sign finding", async (t) => {
  const page = await worksheet(t, 375);
  await page.context().setOffline(true);
  await select(
    page,
    fixture("a.csv", "id,amount\n x,-40.00\ny,40\nz,-0.00"),
    fixture("b.csv", "id,amount\nx,40\ny,-40.00\nz,0"),
  );
  await page.getByLabel("Trim spaces and tabs").check();
  await button(page, "Compare files").click();
  await see(page, "Equal totals hide offsetting differences.");
  const findings = breakdown(page).getByText("Opposite signs", { exact: true });
  assert.equal(await findings.count(), 2);
  await see(page, "Matched");
  await see(page, "Keys reformatted");
  await see(page, "+80.00");
  await see(page, "−80.00");
  const metrics = page.locator("dl.metrics dd");
  assert.deepEqual(await metrics.allTextContents(), ["0.00", "160.00", "160.00", "160.00", "0"]);
  await accessible(page);
  await button(page, "Inspect x").press("Enter");
  await page.getByText(/Check the sign convention in each source/).waitFor();
  await page.getByText(/Raw keys differ/).waitFor();
  for (const ref of ["A1", "B1"]) await see(page, ref);
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  await page.getByLabel("Totals by key").check();
  await button(page, "Compare files").click();
  await see(page, "Value changed");
  assert.equal(await findings.count(), 0);
  assert.deepEqual(await metrics.allTextContents(), ["0.00", "160.00", "160.00", "0.00", "0"]);
});

test("factor evidence shows the exact ratio, precedence and overlapping tolerance at 375px", async (t) => {
  const page = await worksheet(t, 375);
  await page.context().setOffline(true);
  await select(
    page,
    fixture("submitted.csv", "id,amount\n C01,2.00\nC02,4.00\nC03,-6.00\nC04,1.00"),
    fixture("imported.csv", "id,amount\nC01,3.00\nC02,6.00\nC03,-9.00\nC04,-1.00"),
  );
  const tolerance = page.getByRole("textbox", { name: "Rounding tolerance" });
  assert.equal(await tolerance.inputValue(), "0");
  await page.getByLabel("Trim spaces and tabs").check();
  await tolerance.fill("2.00");
  await accessible(page);
  await button(page, "Compare files").click();
  await see(page, "Constant factor");
  await see(page, "Opposite signs");
  await see(page, "Tolerance 2.00");
  await page
    .getByText(/Opposite signs → Constant factor → Possible rounding → Value changed/)
    .waitFor();
  assert.equal(await page.getByText("B/A = 3/2", { exact: true }).count(), 3);
  assert.deepEqual(await page.locator("dl.metrics dd").allTextContents(), [
    "−2.00",
    "8.00",
    "8.00",
    "8.00",
    "0",
  ]);
  await button(page, "Inspect C01").press("Enter");
  const dialog = page.getByRole("dialog");
  assert.match(await dialog.innerText(), /3 comparable keys/);
  assert.match(await dialog.innerText(), /1\.00 ≤ 2\.00/);
  assert.match(await dialog.innerText(), /Raw keys differ/);
  await page.keyboard.press("Escape");
  await button(page, "Inspect C04").press("Enter");
  assert.match(await dialog.innerText(), /2\.00 ≤ 2\.00/);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await accessible(page);
  await button(page, "Edit columns").click();
  await page.getByLabel("Totals by key").check();
  assert.ok(await tolerance.isDisabled());
  await button(page, "Compare files").click();
  await see(page, "Value changed");
  assert.equal(await page.getByText("Constant factor").count(), 0);
  assert.equal(await page.locator("dl.metrics dd").nth(3).innerText(), "0.00");
});

test("rounding tolerance rejects excess precision, survives edits and resets without hiding gaps", async (t) => {
  const page = await worksheet(t);
  await select(
    page,
    fixture("a.csv", "id,amount\nx,10.00\ny,10.00"),
    fixture("b.csv", "id,amount\nx,10.01\ny,10.02"),
  );
  const tolerance = page.getByRole("textbox", { name: "Rounding tolerance" });
  await tolerance.fill("0.001");
  await button(page, "Compare files").click();
  await page.getByRole("alert").waitFor();
  assert.match(await page.getByRole("alert").innerText(), /tolerance.*2 decimal places/i);
  assert.equal(await page.getByText("Grouped gross").count(), 0);
  await tolerance.fill("0.01");
  await button(page, "Compare files").click();
  await see(page, "Possible rounding");
  await see(page, "Value changed");
  const metrics = page.locator("dl.metrics dd");
  assert.deepEqual(await metrics.allTextContents(), ["+0.03", "0.03", "0.03", "0.01", "0"]);
  await button(page, "Inspect x").click();
  assert.match(await page.getByRole("dialog").innerText(), /0\.01 ≤ 0\.01/);
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  assert.equal(await tolerance.inputValue(), "0.01");
  await tolerance.fill("0");
  await button(page, "Compare files").click();
  await see(page, "Tolerance off");
  assert.deepEqual(await metrics.allTextContents(), ["+0.03", "0.03", "0.03", "0.00", "0"]);
  await button(page, "Edit columns").click();
  await tolerance.fill("1e2");
  await page.getByLabel("Totals by key").check();
  await button(page, "Compare files").click();
  await see(page, "Value changed");
  await button(page, "Start over").click();
  await button(page, "Try a sample").click();
  await see(page, "Tolerance off");
});

test("only two matching ratios show a hint on the table and in the evidence", async (t) => {
  const page = await worksheet(t);
  await select(
    page,
    fixture("a.csv", "id,amount\nx,3\ny,6"),
    fixture("b.csv", "id,amount\nx,1\ny,2"),
  );
  await button(page, "Compare files").click();
  await see(page, "Value changed");
  assert.equal(await page.getByText("Ratio hint · 1/3", { exact: true }).count(), 2);
  assert.equal(await page.locator("dl.metrics dd").nth(3).innerText(), "0");
  await button(page, "Inspect y").click();
  assert.match(await page.getByRole("dialog").innerText(), /at least 3 keys/);
});

test("six adjustments cancel, with one cent shared by factor and tolerance counted once", async (t) => {
  const page = await worksheet(t);
  const file = (name) => fixture(name, readFileSync(`fixtures/monetary/overlap/${name}`));
  await select(page, file("submission.csv"), file("staging.csv"));
  await page.getByLabel("Trim spaces and tabs").check();
  const tolerance = page.getByLabel("Rounding tolerance");
  await tolerance.fill("0.01");
  await button(page, "Compare files").click();
  await see(page, "Equal totals hide offsetting differences.");
  const metrics = page.locator("dl.metrics dd");
  assert.deepEqual(await metrics.allTextContents(), ["0.00", "100.08", "100.08", "100.05", "0"]);
  assert.deepEqual(await page.locator("tbody .tag").allTextContents(), [
    "Constant factor",
    "Constant factor",
    "Constant factor",
    "Possible rounding",
    "Opposite signs",
    "Value changed",
  ]);
  await button(page, "Edit columns").click();
  await tolerance.fill("0");
  await button(page, "Compare files").click();
  await see(page, "Tolerance off");
  assert.deepEqual(await metrics.allTextContents(), ["0.00", "100.08", "100.08", "100.04", "0"]);
  await button(page, "Edit columns").click();
  await button(page, "Use raw keys").click();
  await button(page, "Compare files").click();
  await see(page, "Ratio hint · 3/2");
  assert.deepEqual(await metrics.allTextContents(), ["0.00", "100.12", "100.12", "0.02", "0"]);
});

async function contextMetrics(page, expected) {
  await button(page, "Compare files").click();
  await see(page, "Comparison results");
  assert.deepEqual(await page.locator("dl.metrics dd").allTextContents(), expected);
}

test("B09 November needs declared periods and survives malformed input, edits and offline use", async (t) => {
  const page = await worksheet(t);
  await page.context().setOffline(true);
  await select(page, "fixtures/understand/cutoff/a.csv", "fixtures/understand/cutoff/b.csv");
  await contextFields(page, "2");
  const raw = ["−30.00", "130.00", "130.00", "0.00", "0"];
  await contextMetrics(page, raw);
  await see(page, "Only in A");
  await see(page, "Cutoff hint");
  await button(page, "Inspect C01").click();
  await see(
    page,
    "This time falls outside the other file’s observed range. Confirm both reporting windows before attributing the difference.",
  );
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  await november(page);
  await page.getByLabel("Window end A").fill("2026-11-31T00:00:00Z");
  await button(page, "Compare files").click();
  await page.getByRole("alert").filter({ hasText: "Check both reporting windows" }).waitFor();
  assert.equal(await page.locator("dl.metrics").count(), 0);
  await page.getByLabel("Window end A").fill("2026-12-01T00:00:00+07:00");
  await accessible(page);
  await contextMetrics(page, ["−30.00", "130.00", "130.00", "130.00", "0"]);
  assert.equal(await breakdown(page).getByText("Reporting cutoff", { exact: true }).count(), 2);
  await button(page, "Inspect C04").click();
  await see(page, "2026-11-30T17:00:00Z");
  await page
    .getByRole("dialog")
    .getByText(/2026-12-01T00:00:00\+07:00/)
    .waitFor();
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  await page.getByLabel("Use confirmed reporting windows").uncheck();
  await contextMetrics(page, raw);
});

test("R01 matched amounts at an excluded boundary stay in the review list", async (t) => {
  const page = await worksheet(t, 375);
  const csv = "event_id,amount,time\nX,10,2026-12-01T00:00:00Z";
  await select(page, fixture("a.csv", csv), fixture("b.csv", csv));
  await contextFields(page, "3");
  await november(page);
  await contextMetrics(page, ["0", "0", "0", "0", "0"]);
  assert.equal(await page.locator(".finding h2").innerText(), "One entry needs review.");
  await see(page, "Windows declared");
  await page.getByLabel("Needs review only (1)").check();
  await see(page, "Check reporting windows");
  await button(page, "Inspect X").click();
  await see(page, "At least one event has an invalid time or falls outside its declared period.");
  await accessible(page);
});

test("B09 an absent category needs a matched control and three keys", async (t) => {
  const page = await worksheet(t);
  const a = "id,amount,region\ns,42,D\nx,9,C\ny,2,C\nz,-11,C\nw,4,Rare";
  const b = "id,amount,region\ns,42,D";
  await select(page, fixture("a.csv", a), fixture("b.csv", b));
  await contextFields(page, undefined, "3");
  await contextMetrics(page, ["−4", "26", "26", "22", "0"]);
  assert.equal(await breakdown(page).getByText("Absent category", { exact: true }).count(), 3);
  await see(page, "Category hint");
  await button(page, "Inspect w").click();
  await see(page, "1 independent key in this category");
  await page.keyboard.press("Escape");
  await button(page, "Inspect z").click();
  await see(page, "3 independent keys in this category");
  await see(page, "C");
});

test("B09 conflicting date and category patterns stay tentative at 375px", async (t) => {
  const page = await worksheet(t, 375);
  await select(
    page,
    "fixtures/context/claims/submission.csv",
    "fixtures/context/claims/staging.csv",
  );
  await contextFields(page, "4", "3");
  await november(page);
  await accessible(page);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await contextMetrics(page, ["0", "22", "22", "0", "0"]);
  assert.equal(await page.getByText("Conflicting signals", { exact: true }).count(), 3);
  await button(page, "Inspect CL-102").press("Enter");
  await see(
    page,
    "The window and the absent category both fit these rows. Neither contributes to explained gross.",
  );
  await see(page, "3 independent keys in this category");
  await accessible(page);
  assert.ok(await page.locator("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  for (const side of ["A", "B"]) {
    await page.getByLabel(`Category ${side}`, { exact: true }).selectOption("0");
  }
  await contextMetrics(page, ["0", "22", "22", "22", "0"]);
  assert.equal(await breakdown(page).getByText("Reporting cutoff", { exact: true }).count(), 3);
  await button(page, "Edit columns").click();
  await page.getByLabel("Totals by key").check();
  await contextMetrics(page, ["0", "22", "22", "0", "0"]);
  await see(page, "Time and category patterns are off for totals by key.");
});

test("B09 shifts retain zero-gross alerts and changing the date mapping clears confirmations", async (t) => {
  const page = await worksheet(t);
  const data = (h) =>
    `id,amount,event,booked\n${["x", "y", "z"].map((key, i) => `${key},${i},2026-11-15T${h}:00:00Z,2026-11-16T00:00:00Z`).join("\n")}`;
  await select(page, fixture("a.csv", data("01")), fixture("b.csv", data("08")));
  await contextFields(page, "3");
  await november(page);
  await page.getByLabel("Event time A").selectOption("4");
  assert.equal(await page.getByLabel("Use confirmed reporting windows").isChecked(), false);
  await page.getByLabel("Event time A").selectOption("2");
  assert.ok(await button(page, "Compare files").isDisabled());
  await page.getByLabel("Event time A").selectOption("0");
  assert.ok(await button(page, "Compare files").isDisabled());
  await page.getByLabel("Event time A").selectOption("3");
  await contextMetrics(page, ["0", "0", "0", "0", "0"]);
  await see(page, "The amounts balance. Some keys still need review.");
  assert.equal(await breakdown(page).getByText("Time shift", { exact: true }).count(), 3);
  await button(page, "Inspect z").click();
  await see(page, "B − A = +7 h · 3 comparable keys");
});

const bridge = (page) => page.getByRole("table", { name: "Reconciliation waterfall" });
const breakdown = (page) => page.getByRole("table", { name: "Amounts by comparison entry" });
const fitsPage = async (page) =>
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

for (const width of [1280, 375]) {
  test(`B10 TradePulse keyboard walkthrough and equivalent waterfall values at ${width}px`, async (t) => {
    const page = await worksheet(t, width);
    await page.context().setOffline(true);
    await tabTo(page, button(page, "Try a sample"));
    await page.keyboard.press("Enter");
    await see(page, "Comparison results");
    const chart = bridge(page);
    assert.equal(await chart.count(), 1);
    const amounts = await chart
      .locator("tbody tr")
      .evaluateAll((rows) =>
        rows.map((row) =>
          Array.from(row.querySelectorAll("td[data-number]"), (el) => el.textContent),
        ),
      );
    assert.deepEqual(amounts, [
      ["—", "—", "230.00"],
      ["+125.00", "125.00", "355.00"],
      ["−125.00", "125.00", "230.00"],
      ["—", "—", "230.00"],
    ]);
    assert.equal(await chart.locator("svg[data-bar]").count(), 4);
    assert.deepEqual(await page.locator(".coverage").allTextContents(), ["100%", "50%"]);
    await see(page, "Equal totals hide offsetting differences.");
    await fitsPage(page);
    await accessible(page);
    const refs = [];
    for (const key of ["E01, entry 1", "E02", "R03", "E01, entry 4"]) {
      const opener = button(page, `Inspect ${key}`);
      // Include the 3px outline and its 4px offset in the visibility check.
      await tabTo(page, opener, 24, 7);
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.ok(await button(page, "Close").evaluate((el) => el === document.activeElement));
      if (key === "E02") assert.match(await dialog.innerText(), /reason .*unknown/i);
      refs.push(...(await dialog.locator(".record h3").allTextContents()));
      await page.keyboard.press(key === "E02" ? "Enter" : "Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok(
        await opener.evaluate((el) => el === document.activeElement),
        "return to inspected key",
      );
    }
    assert.deepEqual(refs.sort(), ["A1", "A2", "A3", "B1", "B2", "B3"]);
    await button(page, "Show Duplicate copy entries").press("Enter");
    await see(page, "Show all entries");
    assert.equal(await breakdown(page).locator("tbody tr").count(), 1);
    await tabTo(page, button(page, "Inspect E01, entry 4"), 5);
    await page.keyboard.press("Enter");
    await see(page, "B2");
    await page.keyboard.press("Escape");
    await button(page, "Show all entries").press("Enter");
    await button(page, "Inspect R03").waitFor();
    await button(page, "Edit columns").press("Enter");
    await page.getByLabel("Totals by key").check();
    await page.locator(".review-footer .primary:enabled").waitFor();
    await button(page, "Compare files").press("Enter");
    await see(page, "Item-level gross is unknown.");
    assert.equal(await button(page, "Show Duplicate copy entries").count(), 0);
    await button(page, "Show Value changed entries").waitFor();
    assert.equal(await page.locator("dl.metrics dd").nth(3).innerText(), "0.00");
    await fitsPage(page);
  });
}

test("B10 net zero within a cause remains visible, including large exact values past page 1", async (t) => {
  const page = await worksheet(t, 375);
  const common = Array.from({ length: 24 }, (_, i) => `m${i},2.00`).join("\n");
  const file = (name, x, y) => fixture(name, `id,amount\n${common}\nx,${x}\ny,${y}`);
  const credit = "-9007199254740992.01";
  const debit = "9007199254740992.01";
  await select(page, file("A.csv", credit, debit), file("B.csv", debit, credit));
  await button(page, "Compare files").click();
  await see(page, "Comparison results");
  const chart = bridge(page);
  assert.equal(await chart.count(), 1);
  const step = chart.getByRole("row").filter({ hasText: "Opposite signs" });
  assert.deepEqual(await step.locator("td[data-number]").allTextContents(), [
    "0.00",
    "36,028,797,018,963,968.04",
    "48.00",
  ]);
  assert.equal(await step.locator('svg[data-bar="zero"]').count(), 1);
  await button(page, "Show Opposite signs entries").click();
  await button(page, "Inspect y").waitFor();
  await see(page, "−18,014,398,509,481,984.02");
  assert.equal(await breakdown(page).locator("tbody tr").count(), 2);
  await fitsPage(page);
  await button(page, "Show all entries").click();
  await see(page, "1–20 of 26");
});

// Delay selected real replies in the test page so both phases can be cancelled
// deterministically without relying on processor speed or a sleep.
function delayReplies() {
  window.hold = "";
  window.delayed = [];
  window.Worker = class extends Worker {
    constructor(...args) {
      super(...args);
      this.addEventListener("message", (event) => {
        if (event.data.type !== window.hold) return;
        event.stopImmediatePropagation();
        const deliver = this.onmessage;
        window.delayed.push(() => deliver.call(this, event));
      });
    }
  };
}

for (const width of [1280, 375]) {
  test(`B10 empty, reading, comparing, cancelled, invalid, unresolved and clean at ${width}px`, async (t) => {
    const page = await worksheet(t, width, delayReplies);
    await fitsPage(page);
    await accessible(page);
    for (const [reply, title] of [
      ["profiles", "Reading files"],
      ["result", "Comparing rows"],
    ]) {
      await page.evaluate((type) => {
        window.hold = type;
      }, reply);
      await button(page, "Try a sample").press("Enter");
      await page.waitForFunction(() => window.delayed.length > 0);
      assert.equal(await page.locator("h1").innerText(), title);
      await accessible(page);
      await tabTo(page, button(page, "Cancel"), 1);
      await page.keyboard.press("Enter");
      await see(page, "Compare two files");
      assert.match(await page.getByRole("status").innerText(), /cancelled/i);
      await button(page, "Try a sample").waitFor();
      await page.evaluate(() => {
        window.hold = "";
        window.delayed.shift()();
      });
      await fitsPage(page);
      assert.equal(await bridge(page).count(), 0);
    }
    const b = fixture("b.csv", "id,amount\nx,8");
    await select(page, fixture("bad.csv", "id,amount\nx,1,PRIVATE"), b);
    const alert = page.getByRole("alert");
    await alert.waitFor();
    assert.ok(await alert.evaluate((el) => el === document.activeElement));
    assert.doesNotMatch(await page.locator("body").innerText(), /PRIVATE/);
    await accessible(page);
    await fitsPage(page);
    await button(page, "Remove file A").press("Enter");
    const browse = button(page, "Browse for file A");
    await browse.waitFor();
    assert.ok(await browse.evaluate((el) => el === document.activeElement));
    await page
      .getByLabel("Choose file A")
      .setInputFiles(fixture("a.csv", "id,amount,corrected\nx,1,4\nx,3,4"));
    await button(page, "Review columns").press("Enter");
    await page.locator(".review-footer .primary:enabled").waitFor();
    await button(page, "Compare files").press("Enter");
    await see(page, "Unresolved");
    await see(page, "All differences remain unresolved.");
    await accessible(page);
    await fitsPage(page);
    await button(page, "Edit columns").press("Enter");
    await page.getByLabel("Amount column A").selectOption("3");
    await page.getByLabel("Totals by key").check();
    await page.locator(".review-footer .primary:enabled").waitFor();
    await button(page, "Compare files").press("Enter");
    await see(page, "Offset within key");
    assert.deepEqual(await page.locator(".coverage").allTextContents(), ["N/A", "N/A"]);
    await button(page, "Start over").click();
    await select(page, b, b);
    await page.locator(".review-footer .primary:enabled").waitFor();
    await button(page, "Compare files").press("Enter");
    await see(page, "All selected keys and amounts match.");
    await fitsPage(page);
    await accessible(page);
  });
}

test("B10 a delayed page and an old row cannot replace the current selection", async (t) => {
  const page = await worksheet(t, 375, delayReplies);
  await button(page, "Try a sample").click();
  await see(page, "Comparison results");
  await page.evaluate(() => {
    window.hold = "entries";
  });
  await page.getByLabel(/Needs review only/).check();
  await page.waitForFunction(() => window.delayed.length === 1);
  await page.evaluate(() => {
    window.hold = "rows";
  });
  await page.getByLabel(/Needs review only/).uncheck();
  await button(page, "Inspect E02").press("Enter");
  await page.waitForFunction(() => window.delayed.length === 2);
  await button(page, "Edit columns").click();
  await button(page, "Compare files").click();
  await see(page, "Comparison results");
  await page.evaluate(() => {
    window.hold = "";
    for (const send of window.delayed) send();
  });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  assert.equal(await breakdown(page).locator("tbody tr").count(), 4);
  assert.equal(await page.getByRole("dialog").count(), 0);
});

test("B10 grouped evidence pages keep keyboard focus and identify a missing group", async (t) => {
  const page = await worksheet(t, 375);
  await page.setViewportSize({ width: 375, height: 580 });
  const key = "X".repeat(110);
  const a = fixture(`${"a".repeat(120)}.csv`, `id,amount\ns,1\n${(`${key},5\n`).repeat(10)}`);
  await select(page, a, fixture("b.csv", "id,amount\ns,1"));
  await page.getByLabel("Totals by key").check();
  await button(page, "Compare files").click();
  await see(page, "Comparison results");
  await fitsPage(page);
  await button(page, "Show Only in A entries").press("Enter");
  await see(page, "Show all entries");
  const opener = button(page, `Inspect ${key}, entry 2`);
  await tabTo(page, opener, 5);
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await see(page, "1–8 of 10");
  await tabTo(page, button(page, "Next page"), 2);
  await page.keyboard.press("Enter");
  await see(page, "A10");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "A10");
  assert.match(await dialog.innerText(), /group has no counterpart in B/i);
  await tabTo(page, button(page, "Previous page"), 3);
  await page.keyboard.press("Enter");
  await see(page, "A2");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "A2");
  assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.keyboard.press("Escape");
  assert.ok(await opener.evaluate((el) => el === document.activeElement));
});

test("B10 three pages of the same finding stay reachable with full-run totals", async (t) => {
  const page = await worksheet(t);
  const a = fixture(
    "a.csv",
    `id,amount\ns,1\n${Array.from({ length: 41 }, (_, i) => `k${i},-1`).join("\n")}`,
  );
  await select(page, a, fixture("b.csv", "id,amount\ns,1"));
  await button(page, "Compare files").click();
  const chart = bridge(page);
  await see(page, "Comparison results");
  const link = button(page, "Show Only in A entries");
  const row = chart.getByRole("row").filter({ has: link });
  assert.deepEqual(await row.locator("td[data-number]").allTextContents(), ["+41", "41", "1"]);
  const track = await row.locator(".track").boundingBox();
  assert.ok(track);
  await page.mouse.click(track.x + track.width / 2, track.y + track.height / 2);
  await see(page, "1–20 of 41");
  for (const range of ["21–40 of 41", "41–41 of 41"]) {
    await tabTo(page, button(page, "Next page"), 24);
    await page.keyboard.press("Enter");
    await see(page, range);
    assert.equal(await page.evaluate(() => document.activeElement.id), "entries");
    assert.deepEqual(await row.locator("td[data-number]").allTextContents(), ["+41", "41", "1"]);
  }
  await tabTo(page, button(page, "Inspect k40"), 4);
  await page.keyboard.press("Enter");
  await see(page, "A42");
});

test("B10 visible control edges and waterfall marks stay distinct from their backgrounds", async (t) => {
  const page = await worksheet(t);
  const luminance = (rgb) => {
    const channels = rgb
      .match(/\d+/g)
      .slice(0, 3)
      .map((n) => Number(n) / 255);
    return channels.reduce(
      (s, x, i) =>
        s + [0.2126, 0.7152, 0.0722][i] * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
      0,
    );
  };
  const check = async (selector, property, background, minimum) => {
    const pairs = await page
      .locator(selector)
      .evaluateAll(
        (els, [prop, bg]) =>
          els.map((el) => [
            getComputedStyle(el)[prop],
            getComputedStyle(el.closest(bg)).backgroundColor,
          ]),
        [property, background],
      );
    assert.ok(pairs.length);
    for (const [ink, paper] of pairs) {
      assert.ok(paper.startsWith("rgb("), paper);
      const ratio = (luminance(paper) + 0.05) / (luminance(ink) + 0.05);
      assert.ok(ratio >= minimum, `${selector} · ${ink} on ${paper} · ${ratio.toFixed(2)}`);
    }
  };
  await check(".drop", "borderTopColor", ".drop", 3);
  await check(".badge", "color", ".badge", 4.5);
  await button(page, "Try a sample").click();
  await see(page, "Comparison results");
  await check(".axis,.connector", "stroke", ".sheet", 3);
  await check(".track rect", "fill", ".sheet", 3);
  await check(".coverage", "color", ".sheet", 4.5);
  await button(page, "Edit columns").click();
  await see(page, "Review columns");
  await check(".mapping select", "borderTopColor", "select", 3);
});

test("B11 sample downloads use the full ledger despite filtering, offline at 375px", async (t) => {
  const page = await worksheet(t, 375);
  await page.context().setOffline(true);
  const open = button(page, "Export results");
  assert.equal(await open.count(), 0);
  await button(page, "Try a sample").click();
  await button(page, "Show Only in A entries").click();
  await see(page, "Show all entries");
  assert.equal(await open.count(), 1);
  await open.press("Enter");
  await button(page, "Evidence CSV").waitFor();
  await fitsPage(page);
  await accessible(page);
  const json = await downloadReport(page, "Ledger JSON", "gaptrace-ledger.json");
  const cli = cliReport(
    ["fixtures/understand/offset/a.csv", "fixtures/understand/offset/b.csv"],
    "event_id",
    [],
  );
  assert.deepEqual(JSON.parse(json), JSON.parse(cli));
  assert.equal(json, cli);
  const csv = await downloadReport(page, "Evidence CSV", "gaptrace-evidence.csv");
  assert.equal(csv.trimEnd().split("\r\n").length, 7);
  const md = await downloadReport(page, "Markdown report", "gaptrace-report.md");
  assert.match(md, /E02/);
  assert.match(md, /unknown/i);
  assert.equal(await downloadReport(page, "Markdown report", "gaptrace-report.md"), md);
  await page.keyboard.press("Escape");
  assert.ok(await open.evaluate((el) => document.activeElement === el));
});

for (const [folder, key, flags, expected] of [
  ["understand/offset", "event_id", [], ["0", "25000", "25000", "12500"]],
  ["understand/offset", "event_id", ["--grain", "aggregate"], ["0", "25000", "25000", "0"]],
  ["understand/cutoff", "event_id", ["--date", "occurred_at"], ["-3000", "13000", "13000", "0"]],
  [
    "understand/cutoff",
    "event_id",
    ["--date", "occurred_at", ...confirmed],
    ["-3000", "13000", "13000", "13000"],
  ],
  ["understand/collision", "item_id", ["--leading-zeros"], ["500", "500", "0", "0"]],
  ["monetary/overlap", "id", ["--trim", "--tolerance", "0.01"], ["0", "10008", "10008", "10005"]],
  [
    "context/claims",
    "claim_id",
    ["--category", "channel", "--date", "submitted_at", ...confirmed],
    ["0", "22", "22", "0"],
  ],
]) {
  test(`B11 browser and CLI agree on ${folder} ${flags.join(" ")}`, async (t) => {
    const page = await worksheet(t);
    const files = (folder.startsWith("understand/") ? ["a", "b"] : ["submission", "staging"]).map(
      (name) => `fixtures/${folder}/${name}.csv`,
    );
    await select(page, ...files);
    if (flags.includes("--grain")) await page.getByLabel("Totals by key").check();
    if (flags.includes("--leading-zeros")) await page.getByLabel("Remove leading zeros").check();
    if (flags.includes("--trim")) {
      await page.getByLabel("Trim spaces and tabs").check();
      await page.getByLabel("Rounding tolerance").fill("0.01");
    }
    if (flags.includes("--date")) {
      if (flags.includes("--category")) await contextFields(page, "4", "3");
      else await contextFields(page, "2");
    }
    if (flags.includes("--window-a")) await november(page);
    await button(page, "Compare files").click();
    await see(page, "Comparison results");
    const open = button(page, "Export results");
    assert.equal(await open.count(), 1);
    await open.click();
    const output = await downloadReport(page, "Ledger JSON", "gaptrace-ledger.json");
    const report = JSON.parse(output);
    const cli = cliReport(files, key, flags);
    assert.deepEqual(report, JSON.parse(cli));
    assert.equal(output, cli);
    const { net, gross, located, explained } = report.totals;
    assert.deepEqual([net, gross, located, explained], expected);
    for (const side of ["a", "b"]) {
      const ids = report.entries.flatMap((entry) => entry[side]).sort((a, b) => a - b);
      assert.deepEqual(
        ids,
        Array.from({ length: report.sources[side].rows }, (_, i) => i + 1),
      );
    }
    if (flags.includes("--leading-zeros")) {
      assert.equal(report.totals.itemGross, null);
      assert.equal(report.entries[0].cause, "unexplained");
    }
    if (flags.includes("--trim")) assert.equal(report.entries[0].factor.numerator, "3");
    if (flags.includes("--category"))
      assert.ok(report.warnings.some((w) => w.code === "context_conflict"));
  });
}

test("B11 closing a pending export discards its reply and invalid inputs offer no download", async (t) => {
  const page = await worksheet(t, 375, delayReplies);
  const downloads = [];
  page.on("download", (file) => downloads.push(file.suggestedFilename()));
  await button(page, "Try a sample").click();
  await button(page, "Export results").click();
  await page.evaluate(() => {
    window.hold = "report";
  });
  await button(page, "Evidence CSV").press("Enter");
  await page.waitForFunction(() => window.delayed.length === 1);
  await see(page, "Preparing your file…");
  await page.keyboard.press("Escape");
  await button(page, "Export results").click();
  await page.evaluate(() => {
    window.hold = "";
    window.delayed.shift()();
  });
  assert.doesNotMatch(await page.getByRole("dialog").innerText(), /requested|Preparing/);
  await page.keyboard.press("Escape");
  await button(page, "Start over").click();
  await select(page, fixture("a.csv", "id,amount\nx,PRIVATE"), fixture("b.csv", "id,amount\nx,1"));
  // No suggestion is expected for an entirely invalid amount column.
  await page.getByLabel("Key column A").selectOption("1");
  await page.getByLabel("Amount column A").selectOption("2");
  await button(page, "Compare files").click();
  await page.getByRole("alert").waitFor();
  assert.equal(await button(page, "Export results").count(), 0);
  assert.deepEqual(downloads, []);
});

test("B11 an unavailable download leaves the comparison intact for a retry", async (t) => {
  const page = await worksheet(t, 1280);
  await button(page, "Try a sample").click();
  await button(page, "Export results").click();
  await page.evaluate(() => {
    const original = URL.createObjectURL;
    URL.createObjectURL = () => {
      URL.createObjectURL = original;
      throw Error("PRIVATE");
    };
  });
  await button(page, "Evidence CSV").press("Enter");
  await page.getByRole("alert").waitFor();
  assert.doesNotMatch(await page.getByRole("dialog").innerText(), /PRIVATE/);
  const text = await downloadReport(page, "Evidence CSV", "gaptrace-evidence.csv");
  assert.equal(text.trimEnd().split("\r\n").length, 7);
  await page.keyboard.press("Escape");
  await button(page, "Inspect E02").click();
  await see(page, "A2");
});

test("B11 all downloads match CLI files across pages, mixed delimiters and renamed headers", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "gaptrace-exports-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const a = join(root, "PRIVATE-A.csv"),
    b = join(root, "PRIVATE-B.tsv");
  const keys = [...Array.from({ length: 20 }, (_, i) => `A${i}`), "Đà Nẵng", "  =1+1", "<br>`|x"];
  writeFileSync(
    a,
    ["id,amount,memo", ...keys.map((key) => `${key},9007199254740992.01,PRIVATE`)].join("\n"),
  );
  writeFileSync(
    b,
    [
      "value\tcode",
      ...keys.map((key) => `9007199254740992,02\t${key.normalize("NFD").replace(/^A/, "a")}`),
    ].join("\n"),
  );
  const page = await worksheet(t, 375);
  await page.context().setOffline(true);
  await select(page, a, b);
  for (const [label, pos] of [
    ["Key column A", "1"],
    ["Amount column A", "2"],
    ["Key column B", "2"],
    ["Amount column B", "1"],
    ["Number format B", "comma"],
  ]) {
    await page.getByLabel(label).selectOption(pos);
  }
  await page.getByLabel("Ignore ASCII case").check();
  await page.getByLabel("Unicode NFC").check();
  await button(page, "Compare files").click();
  await see(page, "1–20 of 23");
  await button(page, "Export results").click();
  for (const [name, format, filename] of [
    ["Markdown report", "markdown", "gaptrace-report.md"],
    ["Evidence CSV", "csv", "gaptrace-evidence.csv"],
    ["Ledger JSON", "json", "gaptrace-ledger.json"],
  ]) {
    const out = join(root, filename);
    const args = [
      "--key-b",
      "code",
      "--measure-b",
      "value",
      "--decimal-b",
      "comma",
      "--nfc",
      "--ascii-case",
      "--format",
      format,
      "--out",
      out,
    ];
    assert.equal(cliReport([a, b], "id", args), "");
    const output = await downloadReport(page, name, filename);
    assert.doesNotMatch(output, /PRIVATE/);
    assert.equal(output, readFileSync(out, "utf8"));
    if (format === "json") {
      const report = JSON.parse(output);
      assert.equal(report.entries.length, 23);
      assert.equal(report.totals.net, "23");
      assert.doesNotMatch(output, /Đà Nẵng|=1\+1/);
    } else if (format === "markdown") {
      assert.doesNotMatch(output, /<br>/);
      assert.match(output, /A23/);
    } else {
      assert.equal(output.trimEnd().split("\r\n").length, 47);
      assert.match(output, /"' {2}=1\+1"/);
    }
  }
});

test("B12 signed-out replay covers sample, uploads, paste, downloads and CLI parity", async () => {
  await verifyTier1(browser, url);
});

async function openCertificate(page) {
  await button(page, "Export results").click();
  const section = page.getByText("Reconciliation certificate", { exact: true });
  assert.equal(await section.count(), 1, "certificate option in the export dialog");
  await section.press("Enter");
  await button(page, "Download certificate").waitFor();
}

test("B13 offline sample issues the file-bound vector, plus exact source downloads", async (t) => {
  const page = await worksheet(t, 375);
  await page.context().setOffline(true);
  await button(page, "Try a sample").click();
  await button(page, "Show Only in A entries").click();
  await openCertificate(page);
  const dir = "fixtures/certificate/v1/offset";
  await page.getByLabel("Contract file", { exact: true }).setInputFiles(`${dir}/gaptrace.yml`);
  await fitsPage(page);
  await accessible(page);
  for (const side of ["a", "b"]) {
    assert.equal(
      await downloadReport(page, `Save source ${side.toUpperCase()}`, `gaptrace-${side}.txt`),
      readFileSync(`${dir}/${side}.csv`, "utf8"),
    );
  }
  const download = () => downloadReport(page, "Download certificate", "certificate.json");
  assert.equal(await download(), readFileSync(`${dir}/certificate.json`, "utf8"));
  await button(page, "Remove contract").click();
  const adhoc = JSON.parse(await download());
  assert.equal(adhoc.mode, "adhoc");
  assert.equal(adhoc.entries.length, 4);
  await page.keyboard.press("Escape");
  await button(page, "Start over").click();
  await select(page, "fixtures/certificate/v1/equal/a.csv", "fixtures/certificate/v1/equal/b.csv");
  await button(page, "Compare files").click();
  await openCertificate(page);
  assert.equal(await button(page, "Save source A").count(), 0);
  assert.equal(
    await download(),
    readFileSync("fixtures/certificate/v1/equal/certificate.json", "utf8"),
  );
});

test("B13 keyboard focus and contract removal stay inside the mobile dialog", async (t) => {
  const page = await worksheet(t, 375);
  await button(page, "Try a sample").click();
  await button(page, "Export results").click();
  const section = page.getByText("Reconciliation certificate", { exact: true });
  await tabTo(page, section);
  await page.keyboard.press("Enter");
  const file = page.getByLabel("Contract file", { exact: true });
  const download = button(page, "Download certificate");
  await tabTo(page, file);
  await file.setInputFiles(fixture("invalid.yml", ""));
  await page.getByRole("alert").waitFor();
  assert.equal(await download.isDisabled(), true);
  await button(page, "Remove contract").press("Enter");
  assert.ok(await file.evaluate((el) => document.activeElement === el), "return to the file input");
  await tabTo(page, download, 2);
  const inside = await download.evaluate((el) => {
    const dialog = el.closest("dialog").getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return box.bottom + 7 <= dialog.bottom && box.top - 7 >= dialog.top;
  });
  assert.ok(inside, "complete focus ring inside the dialog");
  await accessible(page);
  await page.keyboard.press("Escape");
  assert.ok(await button(page, "Export results").evaluate((el) => document.activeElement === el));
});

test("B13 pasted snapshots match CLI files and a retired certificate never downloads", async (t) => {
  const page = await worksheet(t, 1280, delayReplies);
  await page.context().setOffline(true);
  const root = mkdtempSync(join(tmpdir(), "gaptrace-paste-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const texts = [
    'id\tamount\tmemo\nĐỏ\t1.00\t"line 1\nline 2"\n=1+1\t0\tPRIVATE',
    'id\tamount\tmemo\nĐỏ\t1.02\t"line 1\nline 2"\n=1+1\t0\tPRIVATE',
  ];
  await paste(page, "A", texts[0]);
  await paste(page, "B", texts[1]);
  await button(page, "Review columns").click();
  await button(page, "Compare files").click();
  await openCertificate(page);
  const downloads = [];
  page.on("download", (file) => downloads.push(file.suggestedFilename()));
  await page.evaluate(() => {
    window.hold = "report";
  });
  await button(page, "Download certificate").press("Enter");
  await page.waitForFunction(() => window.delayed.length === 1);
  await page.keyboard.press("Escape");
  await openCertificate(page);
  await page.evaluate(() => {
    window.hold = "";
    window.delayed.shift()();
  });
  const files = [];
  for (const [index, side] of ["a", "b"].entries()) {
    const raw = await downloadBytes(
      page,
      `Save source ${side.toUpperCase()}`,
      `gaptrace-${side}.txt`,
    );
    assert.deepEqual(raw, Buffer.from(texts[index]));
    const path = join(root, `${side}.tsv`);
    files.push(path);
    writeFileSync(path, raw);
  }
  const out = join(root, "certificate.json");
  cliReport(files, "id", ["--format", "certificate", "--out", out]);
  const bytes = await downloadBytes(page, "Download certificate", "certificate.json");
  assert.deepEqual(bytes, readFileSync(out));
  assert.doesNotMatch(bytes.toString(), /PRIVATE|Đỏ|memo|=1\+1|line 1/);
  assert.equal(JSON.parse(bytes.toString()).gap, "2");
  assert.deepEqual(downloads, ["gaptrace-a.txt", "gaptrace-b.txt", "certificate.json"]);
});

test("B13 keeps the mixed upload byte-exact on a short screen", async (t) => {
  const page = await worksheet(t, 320);
  await page.setViewportSize({ width: 320, height: 580 });
  await page.context().setOffline(true);
  const dir = "fixtures/certificate/v1/mixed";
  await select(page, `${dir}/a.csv`, `${dir}/b.tsv`);
  await page.getByLabel("Key column B").selectOption("2");
  await page.getByLabel("Amount column B").selectOption("1");
  await button(page, "Compare files").click();
  await openCertificate(page);
  await tabTo(page, button(page, "Download certificate"), 4);
  await fitsPage(page);
  const certificate = await downloadBytes(page, "Download certificate", "certificate.json");
  assert.deepEqual(certificate, readFileSync(`${dir}/certificate.json`));
});

const original = (name, file) => `fixtures/certificate/v1/${name}/${file}`;
async function loadBundle(page, name) {
  const file = (label, filename) =>
    page
      .getByRole("dialog")
      .getByLabel(label, { exact: true })
      .setInputFiles(original(name, filename));
  await file("Certificate JSON", "certificate.json");
  await file("Source A", "a.csv");
  await file("Source B", name === "mixed" ? "b.tsv" : "b.csv");
  if (name === "offset") await file("Contract", "gaptrace.yml");
}
const digest = (name) => readFileSync(original(name, "trusted.sha256"), "utf8").trim();

test("B14 checks files offline, separates trust and rejects a balanced drop", async (t) => {
  const page = await worksheet(t, 320);
  await page.context().setOffline(true);
  const open = button(page, "Verify certificate");
  await tabTo(page, open);
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Verify certificate" });
  await dialog.waitFor();
  const run = button(page, "Check locally");
  assert.ok(await run.isDisabled());
  const anchor = page.getByLabel("Trusted SHA-256", { exact: true });
  await loadBundle(page, "equal");
  await run.click();
  await see(page, "CONSISTENT");
  await accessible(page);
  await anchor.fill(digest("equal"));
  assert.equal(await page.getByText("CONSISTENT", { exact: true }).count(), 0);
  await run.click();
  await see(page, "VERIFIED");
  const dataTransfer = await page.evaluateHandle(
    (text) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([text], "reassigned.json", { type: "application/json" }));
      return transfer;
    },
    readFileSync(original("equal", "reassigned.json"), "utf8"),
  );
  await page
    .getByLabel("Certificate JSON", { exact: true })
    .dispatchEvent("drop", { dataTransfer });
  await see(page, "reassigned.json");
  assert.equal(await page.getByText("VERIFIED", { exact: true }).count(), 0);
  await run.click();
  await see(page, "INVALID");
  await see(page, "The certificate differs from your trusted SHA-256.");
  await accessible(page);
  assert.equal(
    await dialog.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await anchor.fill("");
  await run.click();
  await see(page, "CONSISTENT");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await open.evaluate((el) => document.activeElement === el));
  await open.click();
  assert.ok(await run.isDisabled());
  assert.equal(await anchor.inputValue(), "");
});

test("B14 requires the original contract and keeps the comparison after closing", async (t) => {
  const page = await worksheet(t);
  await button(page, "Try a sample").click();
  await see(page, "Comparison results");
  await button(page, "Verify certificate").click();
  const run = button(page, "Check locally");
  await loadBundle(page, "offset");
  await page.getByLabel("Trusted SHA-256", { exact: true }).fill(digest("offset"));
  await run.click();
  await see(page, "VERIFIED");
  await accessible(page);
  await button(page, "Remove contract").click();
  await run.click();
  await see(page, "ERROR");
  await page
    .getByLabel("Contract", { exact: true })
    .setInputFiles(fixture("new.yml", "secret field"));
  await run.click();
  await see(page, "INVALID");
  assert.equal(await page.getByText("secret field").count(), 0);
  await button(page, "Close").click();
  await see(page, "Comparison results");
  await button(page, "Export results").click();
  await page.getByText("Reconciliation certificate", { exact: true }).first().waitFor();
});

test("B14 cancels an in-flight worker and ignores its late message", async (t) => {
  const page = await worksheet(t, 375, () => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(script, options) {
        super(script, options);
        if (options?.name === "gaptrace-verification") {
          this.postMessage = () => {
            window.deliverLate = () =>
              this.onmessage({ data: { result: "VERIFIED", reason: "ok" } });
          };
        }
      }
    };
  });
  await button(page, "Verify certificate").click();
  await loadBundle(page, "mixed");
  const anchor = page.getByLabel("Trusted SHA-256", { exact: true });
  await anchor.fill(`${digest("mixed")} `);
  await button(page, "Check locally").click();
  await see(page, "Enter 64 lowercase hex digits or leave the trusted SHA-256 blank.");
  await anchor.fill(digest("mixed"));
  assert.ok(
    await anchor.evaluate(
      (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
    ),
  );
  await button(page, "Check locally").click();
  await button(page, "Cancel check").click();
  await page.evaluate(() => window.deliverLate());
  await button(page, "Check locally").click();
  await button(page, "Cancel check").waitFor();
  await anchor.fill("");
  await page.evaluate(() => window.deliverLate());
  await button(page, "Check locally").waitFor();
  assert.equal(await page.getByText("VERIFIED", { exact: true }).count(), 0);
});

const simulator = (page) => page.getByRole("dialog", { name: "Simulate repairs" });
const simulationRows = (page) =>
  simulator(page)
    .locator("tbody tr")
    .evaluateAll((rows) => rows.map((row) => Array.from(row.cells, (cell) => cell.textContent)));

for (const width of [1280, 375]) {
  test(`B16 TradePulse predicts before replay, preserves exports and works offline at ${width}px`, async (t) => {
    const page = await worksheet(t, width);
    await page.context().setOffline(true);
    await button(page, "Try a sample").click();
    const open = button(page, "Simulate repairs");
    await tabTo(page, open);
    await page.keyboard.press("Enter");
    const dialog = simulator(page);
    const edit = dialog.getByRole("checkbox", { name: /Remove copy/ });
    await edit.waitFor();
    await tabTo(page, edit);
    await page.keyboard.press("Space");
    const run = button(page, "Run on copy");
    await dialog.getByText("−125.00", { exact: true }).waitFor();
    assert.deepEqual(await simulationRows(page), [
      ["B total", "230.00", "105.00", "—"],
      ["Net gap", "0.00", "−125.00", "—"],
      ["Gross", "250.00", "—", "—"],
    ]);
    await tabTo(page, run);
    await page.keyboard.press("Enter");
    await see(page, "Prediction matched");
    assert.deepEqual(await simulationRows(page), [
      ["B total", "230.00", "105.00", "105.00"],
      ["Net gap", "0.00", "−125.00", "−125.00"],
      ["Gross", "250.00", "—", "125.00"],
    ]);
    assert.match(await dialog.innerText(), /1 difference remains/);
    assert.match(await dialog.innerText(), /re-export/i);
    await fitsPage(page);
    await accessible(page);
    await dialog.getByText("SQL templates", { exact: true }).click();
    await dialog.locator("pre").first().waitFor();
    assert.match(await dialog.locator("pre").first().textContent(), /row_id <> :target_id/);
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await edit.uncheck();
    await dialog.getByText("Prediction matched").waitFor({ state: "hidden" });
    assert.ok(await run.isDisabled());
    await page.keyboard.press("Escape");
    assert.ok(await open.evaluate((el) => el === document.activeElement));
    await button(page, "Export results").click();
    const report = await downloadReport(page, "Ledger JSON", "gaptrace-ledger.json");
    assert.equal(
      report,
      cliReport(
        ["fixtures/understand/offset/a.csv", "fixtures/understand/offset/b.csv"],
        "event_id",
        [],
      ),
    );
    await page.keyboard.press("Escape");
    await openCertificate(page);
    const original = "fixtures/certificate/v1/offset";
    await page
      .getByLabel("Contract file", { exact: true })
      .setInputFiles(`${original}/gaptrace.yml`);
    assert.equal(
      await downloadReport(page, "Download certificate", "certificate.json"),
      readFileSync(`${original}/certificate.json`, "utf8"),
    );
    await page.keyboard.press("Escape");
    await open.click();
    await edit.waitFor();
    assert.equal(await edit.isChecked(), false);
  });
}

test("B16 mixed edits, switching sides and SQL templates stay bound to the displayed plan", async (t) => {
  const page = await worksheet(t);
  await select(page, "fixtures/repairs/a.csv", "fixtures/repairs/b.csv");
  await button(page, "Compare files").click();
  await button(page, "Simulate repairs").click();
  const dialog = simulator(page);
  await dialog
    .getByText(/Multiply by 2\/3/)
    .first()
    .waitFor();
  assert.equal(await dialog.getByRole("checkbox").count(), 5);
  await button(page, "Select all").click();
  await button(page, "Run on copy").click();
  await see(page, "Prediction matched");
  assert.deepEqual(await simulationRows(page), [
    ["B total", "114", "97", "97"],
    ["Net gap", "0", "−17", "−17"],
    ["Gross", "94", "—", "17"],
  ]);
  await dialog.getByText("SQL templates", { exact: true }).click();
  const examples = await dialog.locator("pre").allTextContents();
  assert.equal(examples.length, 3);
  assert.match(examples.join(" "), /THEN -amount_units/);
  assert.match(examples.join(" "), /:denominator/);
  await button(page, "Copy of A").click();
  await dialog
    .getByText(/Multiply by 3\/2/)
    .first()
    .waitFor();
  assert.equal(await dialog.getByRole("checkbox").count(), 4);
  assert.equal(await dialog.getByText("Prediction matched").count(), 0);
  assert.ok(await button(page, "Run on copy").isDisabled());
  await button(page, "Select all").click();
  await button(page, "Run on copy").click();
  await see(page, "Prediction matched");
  assert.deepEqual(await simulationRows(page), [
    ["A total", "114", "119", "119"],
    ["Net gap", "0", "−5", "−5"],
    ["Gross", "94", "—", "29"],
  ]);
  await button(page, "Clear all").click();
  await see(page, "0 of 4 selected");
  assert.equal(await dialog.getByText("Prediction matched").count(), 0);
});

test("R01 a sign repair still reports a matched entry outside the declared period", async (t) => {
  const page = await worksheet(t, 375);
  const file = (n) => fixture(`${n}.csv`, `id,amount,time\nx,${n},2025-01-01T00:00:00Z`);
  await select(page, file(1), file(-1));
  await contextFields(page, "3");
  await november(page);
  await button(page, "Compare files").click();
  await button(page, "Simulate repairs").click();
  await simulator(page).getByRole("checkbox").check();
  await button(page, "Run on copy").click();
  await see(page, "Prediction matched");
  const outcome = await simulator(page).locator(".repair-outcome").innerText();
  assert.match(outcome, /0 differences remain/);
  assert.match(outcome, /1 matched entry still has warnings/);
  await fitsPage(page);
});

test("B16 a reporting cutoff offers source guidance and no fabricated replacement", async (t) => {
  const page = await worksheet(t, 375);
  await select(page, "fixtures/understand/cutoff/a.csv", "fixtures/understand/cutoff/b.csv");
  await contextFields(page, "2");
  await november(page);
  await button(page, "Compare files").click();
  await button(page, "Simulate repairs").click();
  const dialog = simulator(page);
  await dialog.getByText(/Re-export both sources/).waitFor();
  assert.equal(await dialog.getByRole("checkbox").count(), 0);
  assert.equal(await button(page, "Run on copy").count(), 0);
  await accessible(page);
});

test("B16 a late rerun cannot leak across dialog close, a fresh comparison or a reset", async (t) => {
  const page = await worksheet(t, 1280, delayReplies);
  await button(page, "Try a sample").click();
  const open = button(page, "Simulate repairs");
  await open.click();
  await simulator(page).getByRole("checkbox").check();
  await see(page, "1 of 1 selected");
  await page.evaluate(() => {
    window.hold = "repairs";
  });
  await button(page, "Run on copy").click();
  await page.waitForFunction(() => window.delayed.length === 1);
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    window.hold = "";
  });
  await button(page, "Edit columns").click();
  await button(page, "Compare files").click();
  await open.click();
  await see(page, "0 of 1 selected");
  await page.evaluate(() => window.delayed.shift()());
  await page.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  assert.equal(await page.getByText("Prediction matched").count(), 0);
  assert.ok(await button(page, "Run on copy").isDisabled());
  await page.keyboard.press("Escape");
  await button(page, "Start over").click();
  assert.equal(await open.count(), 0);
});

test("B16 mobile pages keep visible comparison headers, focus and original row targets", async (t) => {
  const page = await worksheet(t, 375);
  const source = (side, sign) =>
    fixture(
      `${side}.csv`,
      `id,amount\n${Array.from({ length: 7 }, (_, i) => `code${i},${sign * (i + 1)}`).join("\n")}`,
    );
  await select(page, source("a", 1), source("b", -1));
  await button(page, "Compare files").click();
  await button(page, "Simulate repairs").click();
  const dialog = simulator(page);
  await button(page, "Next repairs").click();
  const target = dialog.getByRole("checkbox", { name: /Reverse sign · B6/ });
  await target.waitFor();
  assert.equal(await target.evaluate((el) => el === document.activeElement), true);
  await target.check();
  await button(page, "Run on copy").click();
  await see(page, "Prediction matched");
  assert.deepEqual((await simulationRows(page))[1], ["Net gap", "−56", "−44", "−44"]);
  const headers = dialog.getByRole("columnheader");
  assert.deepEqual(await headers.allTextContents(), ["Amount", "Original", "Predicted", "Rerun"]);
  assert.ok(
    await dialog
      .locator("thead")
      .evaluate((el) => getComputedStyle(el).clipPath === "none" && el.clientWidth > 200),
    "comparison column names must be visible",
  );
  await button(page, "Previous repairs").click();
  await see(page, "1–5 of 7");
  await see(page, "Prediction matched");
});

// Probe real worker messages, including requests unavailable through the masked UI.
function watchMask() {
  window.replies = [];
  window.MessageChannel = class extends MessageChannel {
    constructor() {
      super();
      this.port1.addEventListener("message", ({ data }) => {
        if (data?.token) window.replies.push({ type: "preview", preview: data });
      });
    }
  };
  window.Worker = class extends Worker {
    postMessage(command, transfer) {
      if (window.pausePreview && command.type === "preview" && !command.hideKey) {
        window.releasePreview = () => super.postMessage(command, transfer);
        return;
      }
      super.postMessage(command, transfer);
    }
    constructor(...args) {
      super(...args);
      window.probe = (data) => this.postMessage(data, data.reply ? [data.reply] : []);
      this.addEventListener("message", ({ data }) => window.replies.push(data));
    }
  };
}
const leaks = /b17|public-credit|2037-06|=1\+1/i;
const moneyLeak = /73,?194,?628|146,?389,?(237|257)|7319462853|1463892[35]706/;
async function privateSurface(page, pattern = leaks) {
  assert.doesNotMatch(await page.content(), pattern);
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), pattern);
  const messages = await page.evaluate(() =>
    JSON.stringify(window.replies, (_, v) => (typeof v === "bigint" ? String(v) : v)),
  );
  assert.doesNotMatch(messages, pattern);
}
async function refuseDownloads(page, formats) {
  await page.evaluate((list) => {
    for (const format of list) window.probe({ type: "report", format, request: -1 });
  }, formats);
  await page.waitForFunction(
    (n) => window.replies.filter((r) => r.type === "report" && r.request === -1).length === n,
    formats.length,
  );
  assert.ok(
    await page.evaluate(() =>
      window.replies.filter((r) => r.request === -1).every((r) => r.file === null),
    ),
  );
}

test("B17 masked previews, row evidence, native copy and the repair view stay local", async (t) => {
  const page = await worksheet(t, 375, watchMask);
  const logs = [];
  page.on("console", (m) => logs.push(m.text()));
  await select(
    page,
    ...["a", "b"].map((side) =>
      fixture(`B17-hidden-${side}.csv`, readFileSync(`fixtures/masking/${side}.csv`)),
    ),
  );
  await page.getByLabel("Trim spaces and tabs").check();
  await page.locator(".preview li").first().waitFor();
  assert.match(await page.locator(".preview").innerText(), leaks);
  await button(page, "Mask columns").press("Enter");
  await maskBox(page, "id").press("Space");
  assert.equal(await page.locator(".preview li").count(), 0);
  await page.evaluate(() => {
    window.replies = [];
  });
  for (const name of ["note", "when", "category"]) await maskBox(page, name).check();
  await page.getByLabel("Ignore ASCII case").check();
  await see(page, "4 rows change");
  await privateSurface(page);
  await fitsPage(page);
  await accessible(page);
  await button(page, "Compare files").click();
  await see(page, "146,389,257.06");
  for (const n of [1, 2, 3]) {
    await button(page, `Inspect entry ${n}`).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("[masked]", { exact: true }).first().waitFor();
    await privateSurface(page);
    // Inspect both text and HTML of the selection used by native Copy. Leave
    // the system clipboard untouched.
    const copied = await dialog.evaluate((node) => {
      const selection = getSelection();
      selection.selectAllChildren(node);
      let value;
      window.addEventListener(
        "copy",
        (event) => {
          const div = document.createElement("div");
          div.append(selection.getRangeAt(0).cloneContents());
          const data = event.clipboardData;
          value = {
            selection: [selection.toString(), div.innerHTML],
            fields: Array.from(data.types, (type) => data.getData(type)),
          };
          event.preventDefault();
        },
        { once: true },
      );
      document.execCommand("copy");
      selection.removeAllRanges();
      return value;
    });
    assert.deepEqual(copied.fields, [], "no custom clipboard payload");
    for (const content of copied.selection) {
      assert.match(content, /\[masked\]/);
      assert.doesNotMatch(content, leaks);
    }
    await page.keyboard.press("Escape");
  }
  await button(page, "Simulate repairs").click();
  await page.getByText(/No eligible changes in B/).waitFor();
  await privateSurface(page);
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  await button(page, "Mask columns").click();
  assert.ok(await maskBox(page, "id").isChecked());
  await maskBox(page, "id").uncheck();
  await page.locator(".preview li").first().waitFor();
  assert.match(await page.locator(".preview").innerText(), leaks);
  assert.doesNotMatch(logs.join(" "), leaks);
});

test("B17 masking the measure retires every previous file and financial projection", async (t) => {
  const page = await worksheet(t, 375, watchMask);
  for (const side of ["A", "B"]) await paste(page, side, "id,amount,note\nB17,73194628.53,PRIVATE");
  await button(page, "Review columns").click();
  await button(page, "Mask columns").click();
  await maskBox(page, "id").check();
  await button(page, "Compare files").click();
  await openCertificate(page);
  assert.equal(await page.getByRole("button", { name: /Save source/ }).count(), 0);
  await refuseDownloads(page, ["source-a", "source-b"]);
  await page.keyboard.press("Escape");
  await button(page, "Edit columns").click();
  await button(page, "Mask columns").click();
  await maskBox(page, "amount").check();
  await page.evaluate(() => {
    window.replies = [];
  });
  await button(page, "Compare files").click();
  await see(page, "Amounts hidden");
  await privateSurface(page, moneyLeak);
  assert.equal(await page.locator("dl.metrics, .entry-table, .bridge").count(), 0);
  assert.equal(await button(page, "Export results").count(), 0);
  assert.equal(await button(page, "Simulate repairs").count(), 0);
  await refuseDownloads(page, ["source-a", "source-b", "markdown", "csv", "json", "certificate"]);
  await page.evaluate(() =>
    window.probe({ type: "repairs", request: -2, change: { action: "open", side: "b" } }),
  );
  await page.waitForFunction(() =>
    window.replies.some((r) => r.type === "repairs" && r.view === null),
  );
  await privateSurface(page, moneyLeak);
  await fitsPage(page);
  await accessible(page);
  await button(page, "Start over").click();
  await button(page, "Try a sample").click();
  await button(page, "Inspect E02").waitFor();
});

test("B17 sample labels, aliases and invalid input cannot reveal a masked value", async (t) => {
  const page = await worksheet(t, 1280, watchMask);
  await button(page, "Try a sample").click();
  await button(page, "Edit columns").click();
  await button(page, "Mask columns").click();
  await maskBox(page, "event_id").check();
  await page.evaluate(() => {
    window.replies = [];
  });
  await button(page, "Compare files").click();
  await button(page, "Simulate repairs").click();
  await page.getByRole("checkbox", { name: /Remove copy/ }).check();
  await button(page, "Run on copy").click();
  await see(page, "Prediction matched");
  const sampleLabels = /E01|E02|R03|Distributor submission|Staging export|TradePulse/i;
  await privateSurface(page, sampleLabels);
  await page.keyboard.press("Escape");
  await openCertificate(page);
  await privateSurface(page, sampleLabels);
  await page.getByText("Reconciliation certificate", { exact: true }).press("Enter");
  assert.doesNotMatch(
    await downloadReport(page, "Evidence CSV", "gaptrace-evidence.csv"),
    /E01|E02|R03/,
  );
  await page.keyboard.press("Escape");
  await button(page, "Start over").click();
  const file = (text) => fixture("a.csv", text);
  await select(page, file("id,amount\nB17-KEY,B17-BAD"), file("code,total\nB17-ALIAS,12"));
  await page.getByLabel("Amount column A").selectOption("2");
  await button(page, "Mask columns").click();
  await maskBox(page, "id").check();
  assert.ok(await maskBox(page, "code").isChecked());
  await maskBox(page, "total").check();
  assert.ok(await maskBox(page, "amount").isChecked());
  await button(page, "Compare files").click();
  await page.getByRole("alert").waitFor();
  await privateSurface(page);
  await button(page, "Start over").click();
  await select(page, file('id,amount\n"B17-SECRET,12'), file("code,total\nB17-ALIAS,12"));
  await page.getByRole("alert").waitFor();
  await privateSurface(page);
});

test("R01 Back from a masked sample protects a replacement file with the same header", async (t) => {
  const page = await worksheet(t, 375, watchMask);
  await button(page, "Try a sample").click();
  await button(page, "Edit columns").click();
  await button(page, "Mask columns").click();
  await maskBox(page, "event_id").check();
  await button(page, "Back to files").click();
  const csv = "event_id,amount,note\nSecret-B17,10,open";
  await select(page, fixture("a.csv", csv), fixture("b.csv", csv));
  await button(page, "Mask columns").click();
  assert.ok(await maskBox(page, "event_id").isChecked());
  await button(page, "Compare files").click();
  await button(page, "Inspect entry 1").click();
  await privateSurface(page);
});

test("R01 mask labels distinguish columns when header whitespace collapses", async (t) => {
  const page = await worksheet(t, 375);
  const a = "event_id,amount,agent id,agent  id\nX,10,open,Secret-B17";
  const b = "event_id,amount,agent  id,agent id\nX,10,Secret-B17,open";
  await select(page, fixture("a.csv", a), fixture("b.csv", b));
  for (const side of ["A", "B"]) {
    await page.getByLabel(`Key column ${side}`, { exact: true }).selectOption("1");
    await page.getByLabel(`Amount column ${side}`, { exact: true }).selectOption("2");
  }
  await button(page, "Mask columns").click();
  const fields = page.locator(".mask-fields");
  assert.match(await fields.ariaSnapshot(), /Mask agent id · A3 \+ B4/);
  await page.getByRole("checkbox", { name: "Mask agent id · A4 + B3", exact: true }).press("Space");
  await see(page, "A4 + B3");
  await fitsPage(page);
  await accessible(page);
  await button(page, "Compare files").click();
  await button(page, "Inspect X").click();
  const evidence = await page.getByRole("dialog").innerText();
  assert.match(evidence, /open/);
  assert.doesNotMatch(evidence, /Secret-B17/);
});

test("B17 Back and swap preserve masks and stale preview requests cannot reopen a completed result", async (t) => {
  const page = await worksheet(t, 1280, watchMask);
  for (const side of ["A", "B"])
    await paste(page, side, "id,amount,name\n Secret-B17 ,73194628.53,OPEN");
  await button(page, "Review columns").click();
  await button(page, "Mask columns").click();
  for (const name of ["id", "amount"]) await maskBox(page, name).check();
  await button(page, "Compare files").click();
  await see(page, "Amounts hidden");
  await page.evaluate(() => {
    window.replies = [];
    const channel = new MessageChannel();
    channel.port1.start();
    window.probe({
      reply: channel.port2,
      type: "preview",
      a: 1,
      b: 1,
      hideKey: false,
      rules: { trim: true },
      token: "late",
    });
  });
  await refuseDownloads(page, ["certificate"]);
  const late = await page.evaluate(() => window.replies.some((r) => r.type === "preview"));
  await button(page, "Edit columns").click();
  await button(page, "Back to files").click();
  await button(page, "Swap files").click();
  await button(page, "Review columns").click();
  await button(page, "Mask columns").click();
  const retained = await Promise.all(["id", "amount"].map((n) => maskBox(page, n).isChecked()));
  assert.deepEqual({ late, retained }, { late: false, retained: [true, true] });
  await button(page, "Compare files").click();
  await see(page, "Amounts hidden");
  await privateSurface(page);
  await privateSurface(page, moneyLeak);
  await button(page, "Edit columns").click();
  await button(page, "Back to files").click();
  for (const side of ["A", "B"]) await paste(page, side, "code,total,note\nB17,73194628.53,SECRET");
  await button(page, "Review columns").click();
  await button(page, "Mask columns").click();
  for (const name of ["code", "total", "note"]) assert.ok(await maskBox(page, name).isChecked());
});

test("B17 a pending unmasked key preview loses its reply channel on selection", async (t) => {
  const page = await worksheet(t, 375, watchMask);
  await select(page, "fixtures/masking/a.csv", "fixtures/masking/b.csv");
  await button(page, "Mask columns").click();
  await page.locator(".preview-counts").waitFor();
  await page.evaluate(() => {
    window.pausePreview = true;
    window.replies = [];
  });
  await page.getByLabel("Trim spaces and tabs").check();
  await page.waitForFunction(() => !!window.releasePreview);
  await maskBox(page, "id").check();
  await page.evaluate(() => window.releasePreview());
  await see(page, "1 row changes");
  await privateSurface(page);
  assert.equal(
    await page.evaluate(() => window.replies.filter((r) => r.type === "preview").length),
    1,
  );
});

test("B17 a time mask keeps the finding but omits shifts, windows and raw timestamps", async (t) => {
  const page = await worksheet(t, 375, watchMask);
  const file = (hour) =>
    fixture(
      "nov.csv",
      [
        "id,amount,stamp",
        ...["x", "y", "z"].map((key, i) => `${key},${i},2026-11-15T${hour}:00:00Z`),
      ].join("\n"),
    );
  await select(page, file("01"), file("08"));
  await contextFields(page, "3");
  await november(page);
  await button(page, "Mask columns").click();
  await maskBox(page, "stamp").check();
  await page.evaluate(() => {
    window.replies = [];
  });
  await button(page, "Compare files").click();
  await button(page, "Inspect z").click();
  await see(page, "Time offset hidden.");
  await privateSurface(page, /2026-11|2026-12|25200000000000|\+7 h/);
  await page.keyboard.press("Escape");
  assert.equal(await breakdown(page).getByText("Time shift", { exact: true }).count(), 3);
  await button(page, "Export results").click();
  const json = await downloadReport(page, "Ledger JSON", "gaptrace-ledger.json");
  assert.doesNotMatch(json, /2026-11|2026-12|25200000000000|offsetNs/);
});

test("T01 rejects oversized files and excess rows offline, then accepts a fresh comparison", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gaptrace-limits-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "large.csv");
  writeFileSync(path, "");
  truncateSync(path, 64 * 1024 * 1024 + 1);
  const page = await worksheet(t);
  await page.context().setOffline(true);
  const excess = fixture("rows.csv", `id,amount\n${"x,1\n".repeat(200001)}`);
  for (const [file, expected] of [
    [path, /64 MiB/],
    [excess, /200,000 data rows/],
  ]) {
    await select(page, file, fixture("b.csv", "id,amount\nx,1"));
    const alert = page.getByRole("alert");
    await alert.waitFor();
    assert.match(await alert.innerText(), expected);
    assert.equal(await page.locator("dl.metrics").count(), 0);
    await button(page, "Start over").click();
  }
  await button(page, "Try a sample").click();
  await see(page, "250.00");
});

test("T01 a simulated transfer allocation failure clears the run without leaking the exception", async (t) => {
  const page = await worksheet(t, 1280, () => {
    let fail = true;
    window.Worker = class extends Worker {
      postMessage(command, transfer) {
        if (command.type === "compare" && fail) {
          fail = false;
          throw new RangeError("PRIVATE allocation error");
        }
        super.postMessage(command, transfer);
      }
    };
  });
  await page.context().setOffline(true);
  await select(page, fixture("a.csv", "id,amount\nPRIVATE,1"), fixture("b.csv", "id,amount\nx,1"));
  await button(page, "Compare files").click();
  const error = page.getByRole("alert");
  await error.waitFor();
  assert.match(await error.innerText(), /local worker stopped/);
  assert.doesNotMatch(await page.locator("body").innerText(), /PRIVATE/);
  assert.equal(await page.locator("dl.metrics").count(), 0);
  await accessible(page);
  await button(page, "Start over").click();
  await button(page, "Try a sample").click();
  await see(page, "250.00");
});
