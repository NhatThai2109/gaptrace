// Manual opt-in only. The test suite always uses a local production preview.
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import { verifyTier1 } from "./tier1.mjs";

const url = "https://nhatthai2109.github.io/gaptrace/";
const output = mkdtempSync(join(tmpdir(), "gaptrace-pages-"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const report = await verifyTier1(browser, url, output);
  writeFileSync(
    join(output, "observations.json"),
    `${JSON.stringify({ url, ...report }, null, 2)}\n`,
  );
  console.log(
    `Verified ${url} with ${report.comparisons.length} Tier 1 comparisons and the masked Build checks. Evidence in ${output}`,
  );
} finally {
  await browser.close();
}
