// Engineering focus: the paper objects and their actions, one WebGL context,
// and every fallback.
import assert from 'node:assert/strict';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import AxeBuilder from '../design-package/node_modules/@axe-core/playwright/dist/index.mjs';
import { focusObjects } from '../design-package/src/content/focus-objects.ts';

// Every WebGL context the page ever asks for.
const countContexts = () => {
  window.__contexts = [];
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const made = real.call(this, type, ...rest);
    if (made && /webgl/.test(type) && !window.__contexts.includes(made)) window.__contexts.push(made);
    return made;
  };
};

export async function checkFocus(browser, name, base, trackCspViolations) {
  const open = async (options = {}, init) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const errors = [], scripts = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // A shader that fails to compile only says so in the console.
    page.on('console', (message) => { if (/shader|webglprogram/i.test(message.text())) errors.push(message.text().slice(0, 300)); });
    page.on('request', (request) => { if (request.url().endsWith('.js')) scripts.push(request.url()); });
    await page.addInitScript(trackCspViolations);
    if (init) await page.addInitScript(init);
    await page.goto(base);
    const view = page.locator('[data-focus-view]');
    const stage = view.locator('[data-stage]');
    const button = view.locator('[data-act]');
    const caption = view.locator('[aria-live="polite"]');
    const choose = (index) => page.locator(`[data-focus-panel="${index}"] h3 button`).click();
    const show = () => page.locator('#focus').evaluate((section) => scrollTo({ top: section.offsetTop, behavior: 'instant' }));
    const fetched = (chunk) => scripts.some((url) => new RegExp(`/${chunk}\\.[\\w-]+\\.js$`).test(url));
    const live = () => page.evaluate(() => window.__contexts?.filter((gl) => !gl.isContextLost()).length ?? 0);
    const done = async () => {
      if (options.javaScriptEnabled !== false) assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, view, stage, button, caption, choose, show, fetched, live, done };
  };
  // Stills only: the picture follows the chosen topic and there is nothing to press.
  const stills = async (run) => {
    await run.show();
    await run.page.waitForTimeout(800);
    for (const index of [0, 1, 5, 3]) {
      await run.choose(index);
      await expect(run.stage.locator('.focus-figure:visible')).toHaveCount(1);
      if (focusObjects[index]) {
        const picture = run.stage.getByRole('img', { name: focusObjects[index].alt });
        await expect(picture).toBeVisible();
        await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      } else await expect(run.stage.locator('svg:visible')).toHaveCount(1);
    }
    await expect(run.stage.locator('canvas')).toHaveCount(0);
    await expect(run.button).toBeHidden();
  };

  const plain = await open({ javaScriptEnabled: false });
  await expect(plain.view).toBeHidden();
  await expect(plain.page.locator('.focus-entry .focus-figure:visible')).toHaveCount(6);
  await plain.done();

  const noWebgl = await open({}, () => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); };
  });
  await stills(noWebgl);
  assert.equal(noWebgl.fetched('board'), false, 'no WebGL: the 3D code is not downloaded');
  await noWebgl.done();

  const saving = await open({}, () => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) }));
  await stills(saving);
  assert.equal(saving.fetched('board'), false, 'Save-Data: the 3D code is not downloaded');
  await saving.done();

  const probe = await browser.newPage();
  const webgl = await probe.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  await probe.close();
  if (!webgl) return 'focus fallbacks only: this engine has no WebGL here';

  // One context, handed between the hero and the focus stage.
  const moving = await open({}, countContexts);
  const hero = moving.page.locator('[data-hero-cards]');
  await expect(hero).toHaveClass(/is-live/, { timeout: 30000 });
  assert.equal(await moving.live(), 1);
  assert.equal(moving.fetched('answer'), false, 'no object is fetched before it is near');
  await moving.show();
  await expect(moving.view).toHaveClass(/is-live/, { timeout: 30000 });
  assert.equal(await moving.live(), 1, 'one context once the focus stage is live');
  assert.equal(moving.fetched('stream'), false, 'only the chosen object is fetched');
  await expect(hero.locator('canvas')).toHaveCount(1);
  assert.equal(await hero.locator('canvas').evaluate((canvas) => !!canvas.getContext('2d')), true, 'the hero keeps a still');
  await moving.page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(hero.locator('[data-stage][data-live]')).toHaveCount(1);
  await expect(moving.page.locator('[data-live]')).toHaveCount(1);
  assert.equal(await moving.live(), 1, 'one context back at the top');
  await moving.show();
  await expect(moving.stage).toHaveAttribute('data-live', '');
  await expect(moving.stage).toHaveAttribute('data-idle', 'true', { timeout: 30000 });
  const frames = () => moving.stage.getAttribute('data-frames');
  // Let a late resize or visibility notice draw its one frame first.
  await moving.page.waitForTimeout(700);
  const before = await frames();
  await moving.page.waitForTimeout(1500);
  assert.equal(await frames(), before, 'no frames while idle');

  // Each object and its action, replayed, with its caption.
  for (const [index, object] of focusObjects.entries()) {
    if (!object) continue;
    await moving.choose(index);
    await expect(moving.stage).toHaveAttribute('data-object', object.id, { timeout: 30000 });
    await expect(moving.button).toHaveText(object.action);
    await expect(moving.caption).toHaveText('');
    // Play, go back, and play again: the button keeps the focus throughout.
    for (let time = 0; time < 2; time++) {
      await moving.button.click();
      await expect(moving.stage).toHaveAttribute('data-action', 'playing');
      await expect(moving.stage).toHaveAttribute('data-action', 'done', { timeout: 30000 });
      await expect(moving.caption).toHaveText(object.caption);
      await expect(moving.button).toHaveText('Reset');
      await expect(moving.button).toBeFocused();
      await moving.button.click();
      await expect(moving.stage).toHaveAttribute('data-action', 'rest', { timeout: 30000 });
      await expect(moving.button).toHaveText(object.action);
      await expect(moving.button).toBeFocused();
      await expect(moving.caption).toHaveText('');
    }
    assert.equal(await moving.live(), 1);
  }
  // A click on the object itself plays it too.
  await moving.choose(0);
  await moving.choose(5);
  await expect(moving.stage).toHaveAttribute('data-action', 'rest');
  await expect(moving.stage).toHaveAttribute('data-idle', 'true', { timeout: 30000 });
  await moving.stage.click();
  await expect(moving.stage).toHaveAttribute('data-action', 'done', { timeout: 30000 });

  // Off screen, not even a pressed action draws.
  await moving.page.locator('#credentials').evaluate((section) => section.scrollIntoView({ behavior: 'instant' }));
  await moving.page.waitForTimeout(700);
  const away = await frames();
  await moving.button.evaluate((el) => el.click());
  await moving.page.waitForTimeout(1000);
  assert.equal(await frames(), away, 'no frames off screen');
  await moving.show();
  // The press was Reset: it plays out once the stage is back on screen.
  await expect(moving.stage).toHaveAttribute('data-action', 'rest', { timeout: 30000 });

  // A topic without an object shows its drawing and gives the canvas back.
  await moving.choose(3);
  await expect(moving.stage.locator('svg:visible')).toHaveCount(1);
  await expect(moving.stage.locator('canvas')).toHaveCount(0);
  await expect(moving.button).toBeHidden();
  await moving.choose(1);
  await expect(moving.stage).toHaveAttribute('data-object', 'stream');
  await expect(moving.stage).toHaveAttribute('data-live', '', { timeout: 30000 });
  await expect(moving.button).toBeVisible();
  await moving.done();

  const reduced = await open({ reducedMotion: 'reduce' });
  await reduced.show();
  await expect(reduced.view).toHaveClass(/is-live/, { timeout: 30000 });
  await reduced.stage.focus();
  await reduced.page.keyboard.press('ArrowRight');
  await expect.poll(async () => Number(await reduced.stage.getAttribute('data-yaw'))).toBeGreaterThan(0.1);
  await reduced.button.focus();
  await reduced.page.keyboard.press('Enter');
  // No animation: the end state arrives with the press.
  await expect(reduced.stage).toHaveAttribute('data-action', 'done', { timeout: 3000 });
  await expect(reduced.caption).toHaveText(focusObjects[0].caption);
  await reduced.page.keyboard.press('Enter');
  await expect(reduced.stage).toHaveAttribute('data-action', 'rest', { timeout: 3000 });
  await expect(reduced.button).toHaveText(focusObjects[0].action);
  assert.equal(await reduced.stage.evaluate((el) => getComputedStyle(el).touchAction), 'pan-y');
  const audit = await new AxeBuilder({ page: reduced.page }).include('#focus').analyze();
  assert.deepEqual(audit.violations.map((violation) => violation.id), []);
  await reduced.stage.locator('canvas').evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect(reduced.stage.locator('canvas')).toHaveCount(0);
  await expect(reduced.button).toBeHidden();
  await expect(reduced.stage.getByRole('img', { name: focusObjects[0].alt })).toBeVisible();
  await reduced.done();

  const small = await open({ viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' });
  await small.show();
  await expect(small.view).toHaveClass(/is-live/, { timeout: 30000 });
  const height = (await small.view.boundingBox()).height;
  for (const [index, object] of focusObjects.entries()) {
    await small.choose(index);
    assert.equal(await small.page.evaluate(() => document.documentElement.scrollWidth), 320);
    if (!object) {
      const label = await small.stage.locator('svg:visible').evaluate((svg) => parseFloat(getComputedStyle(svg.querySelector('text')).fontSize) * svg.getScreenCTM().a);
      assert.ok(label >= 12, `drawing labels at 320px are ${label}px`);
      continue;
    }
    await expect(small.stage).toHaveAttribute('data-object', object.id);
    assert.ok((await small.button.boundingBox()).height >= 44);
    await small.button.click();
    await expect(small.caption).toHaveText(object.caption);
    // The stage and its button leave most of the screen for reading.
    assert.ok(height <= 700 * 0.42, `stage and button are ${height}px of 700`);
    assert.equal((await small.view.boundingBox()).height, height, `${object.id}: the caption moves nothing`);
  }
  await small.done();
  return 'focus objects, actions, one context, idle, fallbacks, reduced motion, 320px and axe';
}
