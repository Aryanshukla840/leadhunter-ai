import { chromium } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const ROUTES = ["/", "/login", "/signup"];
const VIEWPORTS = [[390, 844], [768, 1024], [1280, 800], [1440, 900]];

const browser = await chromium.launch();
for (const [width, height] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.ok(overflow <= 1, `${route} @${width}px overflows by ${overflow}px`);
    assert.equal(await page.locator("h1").count() > 0, true, `${route} @${width} has no h1`);
  }
  assert.deepEqual(errors, [], `console errors @${width}`);
  await ctx.close();
}

// reduced motion must leave content visible
const rm = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
const rmPage = await rm.newPage();
await rmPage.goto(BASE + "/login", { waitUntil: "networkidle" });
const opacity = await rmPage.evaluate(() => getComputedStyle(document.querySelector("h1")).opacity);
assert.equal(opacity, "1", "reduced-motion h1 is not fully opaque");
await rm.close();
await browser.close();
console.log("smoke: responsive ok");
