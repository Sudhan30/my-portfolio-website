// The page around the stages when their code never arrives. What each stage does
// by itself is checked in hero-checks.mjs and focus-checks.mjs.
import assert from 'node:assert/strict';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';

export async function checkReview(browser, base, trackCspViolations) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 664 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(trackCspViolations);
    await page.route(/\/_astro\/[^/]+\.js$/, (route) => route.abort());
    await page.goto(base);
    const pictures = page.locator('[data-crew] img, [data-room] img');
    const stages = await page.locator('[data-crew], [data-room]').count();
    assert.equal(stages, 7, 'the hero and six rooms');
    for (const stage of await page.locator('[data-crew], [data-room]').all()) {
      await stage.scrollIntoViewIfNeeded();
      const picture = stage.locator('img').filter({ visible: true }).first();
      await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    }
    assert.ok(await pictures.count() >= stages);
    await expect(page.locator('main canvas')).toHaveCount(0);
    await expect(page.locator('[data-play]:visible')).toHaveCount(0);
    assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
    assert.deepEqual(errors, []);
    await context.close();
  }
  return 'every stage keeps its picture when no code arrives';
}
