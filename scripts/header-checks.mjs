// List page headers: one paper object each, unfolded once, with a still behind it.
import assert from 'node:assert/strict';
import { groupedReports } from './grouped-reports.mjs';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import AxeBuilder from '../design-package/node_modules/@axe-core/playwright/dist/index.mjs';
import { colours, edges } from './look-checks.mjs';
import { pageObjects } from '../design-package/src/content/page-objects.ts';

const countContexts = () => {
  window.__contexts = [];
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const made = real.call(this, type, ...rest);
    if (made && /webgl/.test(type) && !window.__contexts.includes(made)) window.__contexts.push(made);
    return made;
  };
};
const noWebGL = () => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); };
};
const saveData = () => Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) });

export async function checkHeaders(browser, base, trackCspViolations) {
  const open = async (route, options = {}, init, before) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (/shader|webglprogram/i.test(message.text())) errors.push(message.text().slice(0, 300)); });
    await page.addInitScript(trackCspViolations);
    if (init) await page.addInitScript(init);
    if (before) await before(page);
    await page.goto(new URL(route, base).href);
    const box = page.locator('[data-page-object]');
    const stage = box.locator('[data-stage]');
    const done = async () => {
      if (options.javaScriptEnabled !== false) assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, box, stage, done };
  };
  const settled = (run) => expect(run.stage).toHaveAttribute('data-action', 'done', { timeout: 30000 });
  const frames = async (run) => {
    let last = '';
    await expect.poll(async () => {
      const now = await run.stage.getAttribute('data-frames');
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [600], timeout: 20000 }).toBe(true);
    return last;
  };

  // Reports that arrive in a group: the object rests while it is off screen, and
  // unfolds once it is on.
  const grouped = await open(`/${Object.keys(pageObjects)[0]}/`, { viewport: { width: 390, height: 360 } }, groupedReports);
  await expect(grouped.stage).toHaveAttribute('data-action', 'rest', { timeout: 30000 });
  await grouped.page.waitForTimeout(1500);
  await expect(grouped.stage).toHaveAttribute('data-action', 'rest');
  await grouped.stage.evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await settled(grouped);
  await grouped.done();

  for (const [key, { id, alt, parts }] of Object.entries(pageObjects)) {
    const route = `/${key}/`;
    for (const [options, init] of [[{ javaScriptEnabled: false }], [{}, noWebGL], [{}, saveData]]) {
      const run = await open(route, options, init);
      const still = run.box.getByRole('img', { name: alt });
      await expect(still).toBeVisible();
      await expect.poll(() => still.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(still, `${id}: the still shows the finished object`).toHaveClass(/\bopen\b/);
      await run.page.waitForTimeout(500);
      await expect(run.box.locator('canvas')).toHaveCount(0);
      await run.done();
    }

    // With motion on the way, the still is the closed start, so nothing jumps.
    const waiting = await open(route, {}, undefined, (page) => page.route(/\/_astro\/mount\./, () => {}));
    await expect(waiting.box.getByRole('img', { name: alt })).toHaveClass(/\bclosed\b/);
    await waiting.done();

    // It does not unfold in a background tab, or while most of it is off screen.
    const hidden = await open(route, {}, () => {
      window.__hidden = true;
      Object.defineProperty(Document.prototype, 'hidden', { get: () => window.__hidden });
    });
    await expect(hidden.stage).toHaveAttribute('data-action', 'rest', { timeout: 30000 });
    await hidden.page.waitForTimeout(1500);
    await expect(hidden.stage).toHaveAttribute('data-action', 'rest');
    await hidden.page.evaluate(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
    await settled(hidden);
    await hidden.done();

    // Short enough that less than 0.6 of the object shows under the 56 px header.
    const below = await open(route, { viewport: { width: 390, height: 328 } });
    await expect(below.stage).toHaveAttribute('data-action', 'rest', { timeout: 30000 });
    await below.page.waitForTimeout(1500);
    await expect(below.stage).toHaveAttribute('data-action', 'rest');
    await below.stage.evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await settled(below);
    await below.done();

    const run = await open(route, {}, countContexts);
    await settled(run);
    await expect(run.box.locator('canvas')).toHaveCount(1);
    assert.equal(await run.page.evaluate(() => window.__contexts.filter((gl) => !gl.isContextLost()).length), 1, `${id}: one context`);
    const quiet = await frames(run);
    await run.page.waitForTimeout(700);
    assert.equal(await run.stage.getAttribute('data-frames'), quiet, `${id}: no frames once settled`);
    await run.stage.focus();
    const yaw = await run.stage.getAttribute('data-yaw');
    await run.page.keyboard.press('ArrowRight');
    await expect(run.stage).not.toHaveAttribute('data-yaw', yaw);
    const axe = await new AxeBuilder({ page: run.page }).analyze();
    assert.deepEqual(axe.violations.map((violation) => violation.id), [], `${id}: axe`);

    const area = await run.stage.boundingBox();
    // The object and its shadow end inside the stage.
    await run.page.waitForTimeout(500);
    const off = (await colours(run.page, run.stage, edges(area.width, area.height)))
      .filter((colour) => colour.some((value, i) => Math.abs(value - [237, 243, 252][i]) > 2));
    assert.equal(off.length, 0, `${id}: ${off.length} edge points are shaded, such as ${off[0]}`);
    /** The first point of the stage where the pointer is over the object, or over a part of it. */
    const find = async (part) => {
      for (let y = 0.3; y < 0.8; y += 0.1) {
        for (let x = 0.2; x < 0.82; x += 0.04) {
          await run.page.mouse.move(area.x + area.width * x, area.y + area.height * y);
          await run.page.waitForTimeout(30);
          if (!part || await run.stage.getAttribute('data-part') !== null) return;
        }
      }
      assert.fail(`${id}: nothing under the pointer`);
    };
    if (parts) {
      await find(true);
      await run.page.mouse.down();
      await run.page.mouse.up();
      await expect.poll(() => new URL(run.page.url()).hash).toMatch(new RegExp(`^#row-(${parts.join('|')})$`));
      for (const part of parts) {
        const link = run.box.locator(`[data-part-link="${part}"]`);
        await link.focus();
        await run.page.keyboard.press('Shift+Tab');
        await run.page.keyboard.press('Tab');
        await expect(link).toBeFocused();
        await expect.poll(async () => {
          const size = await link.boundingBox();
          return size.width > 40 && size.height >= 44;
        }, { message: `${part}: the focused link shows` }).toBe(true);
        await run.page.keyboard.press('Enter');
        assert.equal(new URL(run.page.url()).hash, `#row-${part}`);
      }
    } else {
      // A click on the object folds it and opens it again.
      await run.page.evaluate(() => {
        const host = document.querySelector('[data-page-object] [data-stage]');
        window.__actions = [];
        new MutationObserver(() => window.__actions.push(host.dataset.action)).observe(host, { attributeFilter: ['data-action'] });
      });
      for (let y = 0.45; y < 0.8; y += 0.1) {
        await run.page.mouse.click(area.x + area.width / 2, area.y + area.height * y);
        if (await run.page.evaluate(() => window.__actions.length)) break;
      }
      await expect.poll(() => run.page.evaluate(() => window.__actions.includes('rest')), { message: `${id}: replay` }).toBe(true);
      await settled(run);
    }
    await run.done();

    const still = await open(route, { reducedMotion: 'reduce' });
    await expect(still.stage).toHaveAttribute('data-action', 'done', { timeout: 30000 });
    await expect(still.box.locator('img.closed')).toBeHidden();
    await still.done();

    for (const width of [390, 320]) {
      const phone = await open(route, { viewport: { width, height: 844 } });
      await settled(phone);
      const layout = await phone.page.evaluate(() => {
        const box = document.querySelector('[data-page-object]');
        const before = document.querySelector('[data-entry]').getBoundingClientRect().top;
        box.style.display = 'none';
        const without = document.querySelector('[data-entry]').getBoundingClientRect().top;
        return { pushed: before - without, wide: document.documentElement.scrollWidth };
      });
      assert.ok(layout.pushed > 0 && layout.pushed <= 260, `${id} at ${width}: pushes the first project ${layout.pushed}px`);
      assert.equal(layout.wide, width);
      await phone.done();
    }
  }
  return 'page headers';
}
