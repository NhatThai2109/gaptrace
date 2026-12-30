// Opt-in laptop measurement. Build first. No engine imports or private inputs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { arch, cpus, platform, release, tmpdir, totalmem } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { preview } from "vite";

const hash = (data) => createHash("sha256").update(data).digest("hex");
const abs = (n) => (n < 0n ? -n : n);
function decimal(n, display = false, signed = false) {
  const sign = n < 0n ? (display ? "−" : "-") : signed && n > 0n ? "+" : "";
  const whole = abs(n) / 100n;
  const fraction = String(abs(n) % 100n).padStart(2, "0");
  return `${sign}${display ? whole.toLocaleString("en-US") : whole}.${fraction}`;
}

// Every block replaces posting 1 with another 0, edits 2 and reverses 3.
// Compute the answers in integer cents directly from the four known operations.
function fixture(rows, dir) {
  assert.equal(rows % 100, 0);
  const a = [],
    b = [];
  let left = 0n,
    right = 0n,
    gross = 0n,
    explained = 0n;
  const value = (i) => (10000n + 37n * BigInt(i)) * (i % 7 === 0 ? -1n : 1n);
  const line = (i, n) => `tx-${i},${decimal(n)},"Đối soát, group ${i % 17}"`;
  for (let i = 0; i < rows; i++) {
    const pos = i % 100;
    const x = value(i);
    const y = pos === 1 ? value(i - 1) : pos === 2 ? x + 17n : pos === 3 ? -x : x;
    a.push(line(i, x));
    b.push(line(pos === 1 ? i - 1 : i, y));
    left += x;
    right += y;
    if (pos === 0) {
      const supported = abs(x) + 2n * abs(value(i + 3));
      gross += supported + abs(value(i + 1)) + 17n;
      explained += supported;
    }
  }
  function write(name, records) {
    const body = `id,amount,note\n${records.join("\n")}\n`;
    writeFileSync(join(dir, name), body);
    return { bytes: Buffer.byteLength(body), sha256: hash(body) };
  }
  return {
    rowsPerSide: rows,
    a: write("a.csv", a),
    b: write("b.csv", b.reverse()),
    expected: {
      totals: [decimal(left, true), decimal(right, true)],
      metrics: [
        decimal(right - left, true, true),
        decimal(gross, true),
        decimal(gross, true),
        decimal(explained, true),
        "0",
      ],
      page: `1–20 of ${rows + rows / 100}`,
    },
  };
}

// Run both clicks and both timestamps in the same page. Include key preview,
// the automatic 80 ms delay, worker round trips and a frame after DOM commit.
function measure(review) {
  return new Promise((resolve, reject) => {
    let compared;
    const timeout = setTimeout(() => {
      observer.disconnect();
      reject(Error("summary timeout"));
    }, 60000);
    const observer = new MutationObserver(() => {
      if (document.querySelector('[role="alert"]')) {
        observer.disconnect();
        clearTimeout(timeout);
        reject(Error("worksheet error"));
        return;
      }
      if (compared === undefined) {
        const compare = document.querySelector(".review-footer .primary:enabled");
        if (compare) {
          compared = performance.now();
          compare.click();
        }
        return;
      }
      const all = (selector) =>
        Array.from(document.querySelectorAll(selector), (el) => el.textContent);
      if (
        document.querySelectorAll(".entry-table tbody tr").length !== 20 ||
        document.querySelectorAll("dl.metrics dd").length !== 5
      )
        return;
      observer.disconnect();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const end = performance.now();
          clearTimeout(timeout);
          const ms = (n) => Math.round(n * 10) / 10;
          const balances = all('.waterfall [data-number="Balance"]');
          resolve({
            reviewMs: ms(compared - start),
            compareMs: ms(end - compared),
            totalMs: ms(end - start),
            observed: {
              totals: [balances[0], balances.at(-1)],
              metrics: all("dl.metrics dd"),
              page: document.querySelector(".pager span")?.textContent,
            },
          });
        }),
      );
    });
    observer.observe(document.body, { childList: true, attributes: true, subtree: true });
    const start = performance.now();
    review.click();
  });
}

async function series(url, dir, rows) {
  const input = fixture(rows, dir);
  const browser = await chromium.launch({ channel: "chrome" });
  const samples = [];
  let localWorkerScripts = 0,
    requests = 0,
    errors = 0;
  try {
    const context = await browser.newContext({
      serviceWorkers: "block",
      viewport: { width: 1280, height: 870 },
    });
    const page = await context.newPage();
    page.on("pageerror", () => errors++);
    page.on("websocket", () => requests++);
    const button = (name) => page.getByRole("button", { name, exact: true });
    await page.goto(url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    // Start over creates a fresh inline worker. Chrome can report this as
    // a local blob script request. Count it separately from network traffic.
    context.on("request", (request) => {
      if (request.url().startsWith("blob:") && request.resourceType() === "script") {
        localWorkerScripts++;
      } else requests++;
    });
    await context.setOffline(true);
    for (let i = 0; i < 6; i++) {
      if (i) await button("Start over").click();
      await button("Try a sample").waitFor();
      await page.getByLabel("Choose file A").setInputFiles(join(dir, "a.csv"));
      await page.getByLabel("Choose file B").setInputFiles(join(dir, "b.csv"));
      const review = button("Review columns");
      await review.click({ trial: true });
      const { observed, ...timing } = await review.evaluate(measure);
      assert.deepEqual(observed, input.expected);
      assert.equal(requests, 0);
      assert.equal(errors, 0);
      samples.push({ run: i === 0 ? "cold" : `warm-${i}`, ...timing });
      console.error(rows, samples.at(-1));
    }
    const warm = samples
      .slice(1)
      .map((s) => s.totalMs)
      .sort((a, b) => a - b);
    return {
      ...input,
      chrome: browser.version(),
      samples,
      warmMedianMs: warm[2],
      localWorkerScripts,
      requests,
      errors,
    };
  } finally {
    await browser.close();
  }
}

const server = await preview({
  root: "apps/web",
  base: "/gaptrace/",
  logLevel: "error",
  preview: { host: "127.0.0.1", port: 0 },
});
const dir = mkdtempSync(join(tmpdir(), "gaptrace-measure-"));
try {
  const results = [];
  for (const rows of [10000, 100000]) {
    results.push(await series(server.resolvedUrls.local[0], dir, rows));
  }
  console.log(
    JSON.stringify(
      {
        node: process.version,
        platform: platform(),
        kernel: release(),
        arch: arch(),
        cpu: cpus()[0].model,
        logicalCpus: cpus().length,
        ramBytes: totalmem(),
        indexSha256: hash(readFileSync("apps/web/dist/index.html")),
        results,
      },
      null,
      2,
    ),
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
  await server.close();
}
