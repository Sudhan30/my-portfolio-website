// The page around the stages when their code never arrives. What each stage does
// by itself is checked in hero-checks.mjs and focus-checks.mjs.
import assert from 'node:assert/strict';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';

/** Geist arrives late: nothing that was already on screen may move. */
async function checkLateFonts(browser, base) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.__shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__shift += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    // Every font is held until the headline has been measured without it. A
    // timer would let them go early on a busy machine.
    const asked = [];
    let release;
    const measured = new Promise((resolve) => { release = resolve; });
    await page.route(/\.woff2?$/, async (route) => {
      asked.push(route.request().url());
      await measured;
      await route.continue();
    });
    const lines = () => page.locator('h1').evaluate((h1) => Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)));
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    // Only what has been painted can be seen to move, so wait for the words to
    // be painted, and a frame more, however long that takes.
    await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(() => [...document.fonts].some((face) => face.family.replace(/"/g, '') === 'Geist' && face.status === 'loaded')), false, 'Geist is still on its way');
    const before = await lines();
    release();
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    assert.equal(await lines(), before, `${viewport.width}: headline lines before and after Geist`);
    const shift = await page.evaluate(() => window.__shift);
    assert.ok(shift < 0.02, `${viewport.width}: layout shift ${shift.toFixed(4)}`);
    assert.equal(new Set(asked).size, asked.length, `a font fetched twice: ${asked.join(' ')}`);
    await context.close();
  }
}

export async function checkReview(browser, base, trackCspViolations) {
  // Only Chromium reports layout shifts.
  if (browser.browserType().name() === 'chromium') await checkLateFonts(browser, base);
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
