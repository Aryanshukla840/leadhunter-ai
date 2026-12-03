import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
await mkdir("artifacts", { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
const EXPECTED = /401 \(Unauthorized\)/; // signed-out auth probe
page.on("console", (m) => {
  if (m.type() === "error" && !EXPECTED.test(m.text())) errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(BASE, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__sr?.ready === true, null, { timeout: 25000 });
await page.waitForTimeout(1200);

assert.equal(await page.locator("h1").isVisible(), true);
assert.match(await page.locator("h1").innerText(), /left in the dark/i);
assert.equal(await page.locator("canvas").count(), 1);
assert.deepEqual(errors, []);

await page.screenshot({ path: "artifacts/landing-hero.png" });
await browser.close();
console.log("smoke: hero ok");
