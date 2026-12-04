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

// ----- Task 4: drag / pause -----

const browser2 = await chromium.launch();
const page2 = await browser2.newPage({ viewport: { width: 1440, height: 900 } });
const errors2 = [];

await page2.goto(BASE, { waitUntil: "networkidle" });
await page2.waitForFunction(() => window.__sr?.ready === true, null, { timeout: 25000 });
await page2.waitForTimeout(1200);

// Get initial rotation
const r0 = await page2.evaluate(() => window.__sr.rotation);
await page2.mouse.move(760, 430);
await page2.mouse.down();
await page2.mouse.move(980, 430, { steps: 12 });
await page2.mouse.up();
await page2.waitForTimeout(700);
const r1 = await page2.evaluate(() => window.__sr.rotation);
assert.ok(Math.abs(r1 - r0) > 0.05, "drag should rotate the globe");
await page2.locator(".sr-pause").click();
await page2.waitForTimeout(500);
const paused = await page2.evaluate(() => window.__sr.paused);
assert.equal(paused, true, "pause button should toggle paused state");

// ----- Task 5: scroll/phase assertions -----

// Set progress at various phases and verify
for (const [p, phase] of [[0.2, 1], [0.4, 2], [0.6, 3], [0.8, 4]]) {
  await page2.evaluate(p => window.__sr.setProgress(p), p);
  await page2.waitForTimeout(600);
  const gotPhase = await page2.evaluate(() => window.__sr.phase);
  const gotDataset = await page2.evaluate(() => document.querySelector(".sr-root").dataset.phase);
  console.log(`progress=${p} -> phase=${gotPhase}, dataset=${gotDataset}`);
  assert.equal(gotPhase, phase, `phase at ${p}`);
  assert.equal(gotDataset, String(phase), `dataset.phase at ${p}`);
  await page2.screenshot({ path: `artifacts/landing-${Math.round(p * 100)}.png` });
}
// Resize and verify phase 2 still works
// Scroll a tiny amount first so readScroll doesn't reset target to 0
await page2.evaluate(() => { document.documentElement.scrollTop = 1; });
await page2.setViewportSize({ width: 1100, height: 800 });
await page2.evaluate(() => window.__sr.setProgress(0.4));
await page2.waitForTimeout(600);
const phaseAfterResize = await page2.evaluate(() => window.__sr.phase);
const datasetAfterResize = await page2.evaluate(() => document.querySelector(".sr-root").dataset.phase);
console.log(`phase after resize: ${phaseAfterResize}, dataset: ${datasetAfterResize}`);
assert.equal(phaseAfterResize, 2, "phase 2 after resize");
assert.equal(datasetAfterResize, "2", "dataset.phase after resize");

await browser2.close();

console.log("smoke: all checks ok");