// Failure paths and phone behaviour of the 3D stages.
import assert from 'node:assert/strict';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import { focusObjects } from '../design-package/src/content/focus-objects.ts';

const chunk = (name) => new RegExp(`/_astro/${name}\\.[\\w-]+\\.js$`);

export async function checkReview(browser, base, trackCspViolations, only) {
  const open = async ({ init, routes, ...options } = {}) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(trackCspViolations);
    if (init) await page.addInitScript(init);
    await routes?.(page);
    await page.goto(base);
    const view = page.locator('[data-focus-view]');
    const stage = view.locator('[data-stage]');
    const replay = view.locator('[data-replay]');
    const heading = (index) => page.locator(`[data-focus-panel="${index}"] h3 button`);
    const choose = (index) => heading(index).evaluate((button) => button.click());
    const show = () => page.locator('#focus').evaluate((section) => scrollTo({ top: section.offsetTop, behavior: 'instant' }));
    /** The topic keeps its still, with nothing of the 3D stage over it. */
    const still = async (index) => {
      await expect(view).not.toHaveClass(/is-live/);
      const picture = stage.getByRole('img', { name: focusObjects[index].alt });
      await expect(picture).toBeVisible();
      await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(replay).toBeHidden();
      await expect(stage.locator('canvas')).toHaveCount(0);
    };
    const done = async () => {
      assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { context, page, view, stage, replay, heading, choose, show, still, done };
  };

  const checks = {
    async delayed() {
      let release;
      const held = new Promise((resolve) => { release = resolve; });
      const run = await open({ routes: (page) => page.route(chunk('answer'), async (route) => { await held; await route.continue(); }) });
      await run.show();
      await run.page.waitForTimeout(1500);
      await run.still(0);
      release();
      await expect(run.view).toHaveClass(/is-live/, { timeout: 30000 });
      await expect(run.stage).toHaveAttribute('data-object', 'answer');
      await run.done();
    },
    async firstFails() {
      const run = await open({ routes: (page) => page.route(chunk('answer'), (route) => route.abort()) });
      await run.show();
      await expect(run.view).toHaveAttribute('data-failed', '', { timeout: 30000 });
      await run.still(0);
      // The next choice brings the stage up.
      await run.choose(1);
      await expect(run.stage).toHaveAttribute('data-object', 'stream', { timeout: 30000 });
      await expect(run.view).toHaveClass(/is-live/);
      await run.done();
    },
    async laterFails() {
      // The first address asked for never answers, as if the failure were remembered.
      let dead;
      const asked = [];
      const run = await open({ routes: (page) => page.route(chunk('signals'), (route) => {
        const url = route.request().url();
        dead ??= url;
        asked.push(url);
        return url === dead ? route.abort() : route.continue();
      }) });
      await run.show();
      await expect(run.view).toHaveClass(/is-live/, { timeout: 30000 });
      await run.choose(2);
      await expect(run.view).not.toHaveClass(/is-live/);
      await run.still(2);
      await expect(run.view.locator('[data-caption]')).toHaveText('');
      await run.choose(2);
      await expect(run.stage).toHaveAttribute('data-object', 'signals', { timeout: 30000 });
      await expect(run.stage).toHaveAttribute('data-action', 'done', { timeout: 30000 });
      await expect(run.view).toHaveClass(/is-live/);
      await expect(run.replay).toBeVisible();
      await expect(run.stage.locator('canvas')).not.toHaveCount(0);
      assert.equal(new Set(asked).size, 2, 'the retry uses a second address');
      await run.done();
    },
    async noRoundRect() {
      const run = await open({ init: () => { delete CanvasRenderingContext2D.prototype.roundRect; } });
      await expect(run.page.locator('[data-hero-cards]')).toHaveClass(/is-live/, { timeout: 30000 });
      // Drawn with cards on it, not merely revealed.
      await expect(run.page.locator('[data-hero-cards] [data-stage]')).toHaveAttribute('data-cards', /\d+/);
      await run.done();
    },
    async mountThrows() {
      const run = await open({ init: () => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === '2d' ? null : real.call(this, type, ...rest); };
      } });
      const hero = run.page.locator('[data-hero-cards]');
      await expect(hero).toHaveAttribute('data-failed', '', { timeout: 30000 });
      await run.page.waitForTimeout(500);
      await expect(hero).not.toHaveClass(/is-live/);
      await expect(hero.locator('[data-stage] img')).toHaveCSS('opacity', '1');
      await expect(hero.locator('canvas')).toHaveCount(0);
      await expect(hero.locator('[data-controls]')).toBeHidden();
      await run.done();
    },
    async toolbar() {
      for (const [width, heights] of [[375, [629, 639, 640, 712]], [390, [636, 663, 750]]]) {
        const run = await open({ viewport: { width, height: heights[0] } });
        await run.show();
        for (const height of [...heights, ...heights.toReversed()]) {
          await run.page.setViewportSize({ width, height });
          await expect(run.view).toHaveCSS('position', 'sticky');
          assert.ok(await run.page.locator('[data-focus-panel="5"]').evaluate((el) => parseFloat(getComputedStyle(el).minHeight) > 0), `${width}x${height}: entries keep their height`);
        }
        await run.done();
      }
      // A phone on its side has no room for a fixed stage.
      const flat = await open({ viewport: { width: 844, height: 390 } });
      await expect(flat.view).toHaveCSS('position', 'static');
      await flat.done();
    },
    async selectedText() {
      const run = await open();
      await run.show();
      // Without scrolling, which would choose the topic by itself.
      await run.heading(3).evaluate((button) => button.focus({ preventScroll: true }));
      await run.page.evaluate(() => getSelection().selectAllChildren(document.querySelector('h1')));
      assert.notEqual(await run.page.evaluate(() => String(getSelection())), '');
      await run.page.keyboard.press('Enter');
      await expect(run.stage).toHaveAttribute('data-topic', '3');
      await run.done();
    },
    async named() {
      const run = await open();
      await run.show();
      for (const index of [0, 3]) {
        await run.choose(index);
        await expect(run.stage).toHaveAttribute('aria-label', `${focusObjects[index].alt} Arrow keys turn it.`, { timeout: 30000 });
      }
      await run.page.evaluate(() => scrollTo(0, 0));
      const hero = run.page.locator('[data-hero-cards] [data-stage]');
      await expect(hero).toHaveAttribute('aria-label', /Arrow keys turn the cards\.$/, { timeout: 30000 });
      await run.page.locator('[data-hero-cards] button[value="answer"]').click();
      await expect(hero).toHaveAttribute('aria-label', 'Now the agent has someone to call. Arrow keys turn the cards.');
      await run.done();
    },
  };
  const failed = [];
  for (const [key, check] of Object.entries(checks)) {
    try { await check(); if (only) console.log(`ok ${key}`); }
    catch (error) {
      if (!only) throw error;
      failed.push(key);
      console.log(`FAIL ${key}: ${error.message.slice(0, 600)}`);
    }
  }
  return 'slow and failed downloads, mount failure, toolbar heights, selection and stage names';
}
