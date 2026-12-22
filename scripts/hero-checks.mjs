// The 3D hero: states, keyboard, motion settings, touch and every fallback.
import assert from 'node:assert/strict';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';

const CAPTIONS = {
  records: 'The same buyer, under three names.',
  matched: 'Linked into one account.',
  answer: 'Now the agent has someone to call.',
};

export async function checkHero(browser, name, base, trackCspViolations) {
  const open = async (options = {}, init) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const errors = [], scripts = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => { if (request.url().endsWith('.js')) scripts.push(request.url()); });
    await page.addInitScript(trackCspViolations);
    if (init) await page.addInitScript(init);
    await page.goto(base);
    const hero = page.locator('[data-hero-cards]');
    const stage = hero.locator('[data-stage]');
    const scene = () => scripts.some((url) => /\/scene\.[\w-]+\.js$/.test(url));
    const done = async () => {
      if (options.javaScriptEnabled !== false) assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, hero, stage, scene, done };
  };
  const still = async ({ page, hero }) => {
    await expect(hero.locator('img')).toBeVisible();
    await expect.poll(() => hero.locator('img').evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(hero.locator('canvas')).toHaveCount(0);
    await expect(hero.locator('[data-controls]')).toBeHidden();
    await expect(hero.locator('[data-captions] p')).toHaveText(Object.values(CAPTIONS));
    for (const line of await hero.locator('[data-captions] p').all()) await expect(line).toBeVisible();
  };

  // Fallbacks work in every engine, with or without a GPU.
  const plain = await open({ javaScriptEnabled: false });
  await still(plain);
  await plain.done();

  const noWebgl = await open({}, () => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); };
  });
  await noWebgl.page.waitForTimeout(1000);
  await still(noWebgl);
  assert.equal(noWebgl.scene(), false, 'no WebGL: the 3D code is not downloaded');
  await noWebgl.done();

  const saving = await open({}, () => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) }));
  await saving.page.waitForTimeout(1000);
  await still(saving);
  assert.equal(saving.scene(), false, 'Save-Data: the 3D code is not downloaded');
  await saving.done();

  const probe = await browser.newPage();
  const webgl = await probe.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  await probe.close();
  if (!webgl) return 'hero fallbacks only: this engine has no WebGL here';

  const reduced = await open({ reducedMotion: 'reduce' });
  const size = await reduced.stage.boundingBox();
  await expect(reduced.hero).toHaveClass(/is-live/, { timeout: 30000 });
  assert.deepEqual(await reduced.stage.boundingBox(), size, 'no layout shift when the scene arrives');
  await reduced.page.waitForTimeout(2500);
  await expect(reduced.stage).toHaveAttribute('data-state', 'records');
  await expect(reduced.stage).toHaveAttribute('data-idle', 'true');
  await expect(reduced.stage).toHaveAttribute('data-quality', '0');
  for (const [state, label] of [['matched', 'Matched'], ['answer', 'Answer'], ['records', 'Records']]) {
    await reduced.hero.getByRole('button', { name: label }).click();
    await expect(reduced.stage).toHaveAttribute('data-state', state);
    await expect(reduced.hero.locator('[aria-live="polite"]')).toHaveText(CAPTIONS[state]);
    await expect(reduced.hero.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
  }
  await reduced.stage.focus();
  const yaw = async () => Number(await reduced.stage.getAttribute('data-yaw'));
  assert.equal(await yaw(), 0);
  await reduced.page.keyboard.press('ArrowRight');
  await expect.poll(yaw).toBeGreaterThan(0.1);
  for (let i = 0; i < 12; i++) await reduced.page.keyboard.press('ArrowLeft');
  await expect.poll(yaw).toBeLessThan(-0.3);
  assert.ok(await yaw() >= -0.43, 'turning stops at its limit');
  const box = await reduced.stage.boundingBox();
  await reduced.page.mouse.move(box.x + 100, box.y + 200);
  await reduced.page.mouse.down();
  await reduced.page.mouse.move(box.x + 500, box.y + 200, { steps: 5 });
  await reduced.page.mouse.up();
  await expect.poll(yaw).toBeGreaterThan(0.3);
  assert.equal(await reduced.stage.evaluate((el) => getComputedStyle(el).touchAction), 'pan-y pinch-zoom');
  await reduced.stage.locator('canvas').evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await still(reduced);
  await reduced.done();

  const playing = await open();
  await expect(playing.hero).toHaveClass(/is-live/, { timeout: 30000 });
  await expect(playing.stage).toHaveAttribute('data-state', 'matched', { timeout: 15000 });
  await expect(playing.hero.locator('[aria-live="polite"]')).toHaveText(CAPTIONS.matched);
  await expect(playing.stage).toHaveAttribute('data-idle', 'true', { timeout: 15000 });
  await playing.done();

  // Crossing the phone width rebuilds the other composition and keeps the state.
  const resized = await open({ reducedMotion: 'reduce' });
  await expect(resized.hero).toHaveClass(/is-live/, { timeout: 30000 });
  await expect(resized.stage).toHaveAttribute('data-cards', '44');
  await resized.hero.getByRole('button', { name: 'Matched' }).click();
  for (const [width, cards] of [[390, '30'], [1440, '44']]) {
    await resized.page.setViewportSize({ width, height: 900 });
    await expect(resized.stage).toHaveAttribute('data-cards', cards, { timeout: 30000 });
    await expect(resized.stage).toHaveAttribute('data-state', 'matched');
    await expect(resized.stage.locator('canvas')).toHaveCount(1);
  }
  await resized.done();

  // A device that cannot keep up gets fewer pixels, then smaller shadows, and
  // gets them back once it does. A display capped at thirty frames is not slow.
  // Frame timestamps are dictated, so the result does not depend on this machine.
  const paced = async (step) => {
    const run = await open({ deviceScaleFactor: 2 }, `{
      window.__step = ${step};
      const real = window.requestAnimationFrame.bind(window);
      let seen = -1, time = 0;
      window.requestAnimationFrame = (callback) => real((now) => {
        if (now !== seen) { seen = now; time += window.__step; }
        callback(time);
      });
    }`);
    await expect(run.hero).toHaveClass(/is-live/, { timeout: 60000 });
    // Keep the cards drifting: taking control cancels the step to Matched.
    await run.stage.focus();
    await run.page.keyboard.press('ArrowLeft');
    return run;
  };
  const frames = async ({ stage }) => Number(await stage.getAttribute('data-frames'));

  const slow = await paced(40);
  await expect(slow.stage).toHaveAttribute('data-quality', '4', { timeout: 60000 });
  await expect(slow.stage).toHaveAttribute('data-ratio', '1');
  const drawn = await slow.stage.locator('canvas').evaluate((canvas) => [canvas.width, canvas.clientWidth]);
  assert.ok(Math.abs(drawn[0] - drawn[1]) <= 1, `one device pixel per CSS pixel, got ${drawn}`);
  await slow.page.evaluate(() => { window.__step = 16.7; });
  await expect.poll(async () => Number(await slow.stage.getAttribute('data-quality')), { timeout: 90000 }).toBeLessThan(4);
  await slow.done();

  const capped = await paced(33.4);
  await expect.poll(() => frames(capped), { timeout: 60000 }).toBeGreaterThan(90);
  await expect(capped.stage).toHaveAttribute('data-quality', '0');
  await capped.done();

  const taken = await open();
  await expect(taken.hero).toHaveClass(/is-live/, { timeout: 30000 });
  await taken.stage.focus();
  await taken.page.keyboard.press('ArrowLeft');
  await taken.page.waitForTimeout(3000);
  await expect(taken.stage).toHaveAttribute('data-state', 'records');
  await taken.done();

  if (name === 'chromium') {
    const phone = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await phone.stage.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(phone.hero).toHaveClass(/is-live/, { timeout: 30000 });
    const area = await phone.stage.boundingBox();
    const before = await phone.page.evaluate(() => scrollY);
    const input = await phone.page.context().newCDPSession(phone.page);
    const x = area.x + area.width / 2, y = area.y + area.height / 2;
    const touch = (type, at) => input.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x, y: at }] });
    await touch('touchStart', y);
    for (let step = 1; step <= 8; step++) await touch('touchMove', y - 25 * step);
    await touch('touchEnd');
    // A vertical swipe that starts on the stage still moves the page.
    await expect.poll(() => phone.page.evaluate(() => scrollY)).toBeGreaterThan(before + 100);
    await phone.done();
  }
  return 'hero states, keyboard, drag, resize, motion settings, quality down and up, touch and fallbacks';
}
