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
    const replay = view.locator('[data-replay]');
    const caption = view.locator('[data-caption]');
    const spoken = view.locator('[aria-live="polite"]');
    const heading = (index) => page.locator(`[data-focus-panel="${index}"] h3 button`);
    // Pressed where it stands, so that the test itself does not scroll first.
    const choose = (index) => heading(index).evaluate((button) => button.click());
    const show = () => page.locator('#focus').evaluate((section) => scrollTo({ top: section.offsetTop, behavior: 'instant' }));
    /** Scroll so that a topic sits on the reading line, as a reader would. */
    const reach = (index) => page.evaluate((index) => {
      const view = document.querySelector('[data-focus-view]');
      const line = (innerHeight + (innerWidth < 800 ? view.offsetHeight : 0)) / 2;
      const box = document.querySelector(`[data-focus-panel="${index}"]`).getBoundingClientRect();
      scrollBy({ top: box.top + box.height / 2 - line, behavior: 'instant' });
    }, index);
    /** Every topic the stage is given from now on. */
    const record = () => page.evaluate(() => {
      const host = document.querySelector('[data-focus-view] [data-stage]');
      window.__topics = [];
      window.__watch?.disconnect();
      window.__watch = new MutationObserver(() => window.__topics.push(host.dataset.topic));
      window.__watch.observe(host, { attributeFilter: ['data-topic'] });
    });
    const topics = () => page.evaluate(() => window.__topics);
    const unfolded = async (index) => {
      await expect(stage).toHaveAttribute('data-topic', String(index), { timeout: 30000 });
      await expect(stage).toHaveAttribute('data-object', focusObjects[index].id, { timeout: 30000 });
      await expect(stage).toHaveAttribute('data-action', 'done', { timeout: 30000 });
      await expect(caption).toHaveText(focusObjects[index].caption);
    };
    const fetched = (chunk) => scripts.some((url) => new RegExp(`/${chunk}\\.[\\w-]+\\.js$`).test(url));
    const live = () => page.evaluate(() => window.__contexts?.filter((gl) => !gl.isContextLost()).length ?? 0);
    const done = async () => {
      if (options.javaScriptEnabled !== false) assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, view, stage, replay, caption, spoken, heading, choose, show, reach, record, topics, unfolded, fetched, live, done };
  };
  // Stills only: the picture follows the chosen or reached topic and there is no Replay.
  const stills = async (run) => {
    await run.show();
    await run.page.waitForTimeout(800);
    for (const index of [1, 2, 3, 4, 5, 0]) {
      await run.choose(index);
      await expect(run.stage.locator('.focus-figure:visible')).toHaveCount(1);
      const picture = run.stage.getByRole('img', { name: focusObjects[index].alt });
      await expect(picture).toBeVisible();
      await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    }
    await run.page.waitForTimeout(1500);
    await run.reach(3);
    await expect(run.stage).toHaveAttribute('data-topic', '3');
    await expect(run.stage.locator('canvas')).toHaveCount(0);
    await expect(run.replay).toBeHidden();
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
  // On paper there is no stage, and every topic is there.
  await saving.page.emulateMedia({ media: 'print' });
  await expect(saving.view).toBeHidden();
  await expect(saving.page.locator('.focus-entry:visible')).toHaveCount(6);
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
  await expect.poll(() => moving.fetched('stream'), { message: 'the next object is fetched ahead' }).toBe(true);
  assert.equal(moving.fetched('phone'), false, 'only the neighbours are fetched ahead');
  await expect(hero.locator('canvas')).toHaveCount(1);
  assert.equal(await hero.locator('canvas').evaluate((canvas) => !!canvas.getContext('2d')), true, 'the hero keeps a still');
  await moving.page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(hero.locator('[data-stage][data-live]')).toHaveCount(1);
  await expect(moving.page.locator('[data-live]')).toHaveCount(1);
  assert.equal(await moving.live(), 1, 'one context back at the top');

  // Scrolling down, then back up: each topic in turn unfolds by itself and is not read out.
  await moving.record();
  for (const index of [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0]) {
    await moving.reach(index);
    await moving.unfolded(index);
    await expect(moving.spoken).toHaveText('');
  }
  assert.deepEqual(await moving.topics(), ['1', '2', '3', '4', '5', '4', '3', '2', '1', '0']);
  assert.equal(await moving.live(), 1);

  // Once it has settled, nothing is drawn.
  const frames = () => moving.stage.getAttribute('data-frames');
  await expect(moving.stage).toHaveAttribute('data-idle', 'true', { timeout: 30000 });
  // Let a late resize or visibility notice draw its one frame first.
  await moving.page.waitForTimeout(700);
  const before = await frames();
  await moving.page.waitForTimeout(1500);
  assert.equal(await frames(), before, 'no frames once settled');

  // A fast scroll lands on the last topic it stops at, with nothing queued.
  await moving.record();
  const plays = async () => Number(await moving.stage.getAttribute('data-plays'));
  const played = await plays();
  for (const index of [1, 2, 3, 4, 5]) {
    await moving.reach(index);
    await moving.page.waitForTimeout(50);
  }
  await moving.unfolded(5);
  await moving.page.waitForTimeout(2500);
  assert.deepEqual(await moving.topics(), ['5'], 'topics passed over are skipped');
  assert.equal(await plays(), played + 1, 'one action for one stop');

  // A click unfolds with nothing more to press, scrolls its topic to the line,
  // and the topics on the way are left alone.
  await moving.record();
  await moving.choose(1);
  await moving.unfolded(1);
  await expect(moving.spoken).toHaveText(focusObjects[1].caption);
  await moving.page.waitForTimeout(1000);
  assert.deepEqual(await moving.topics(), ['1'], 'a click passes the topics between');
  assert.ok(await moving.page.evaluate(() => {
    const box = document.querySelector('[data-focus-panel="1"]').getBoundingClientRect();
    return Math.abs(box.top + box.height / 2 - innerHeight / 2) < 4;
  }), 'the chosen topic is brought to the reading line');

  // The same from the keyboard, from Replay and from the object, which keep the focus.
  for (const press of [
    async () => { await moving.heading(1).focus(); await moving.page.keyboard.press('Enter'); },
    async () => { await moving.replay.click(); await expect(moving.replay).toBeFocused(); },
    () => moving.stage.click(),
  ]) {
    const count = await plays();
    await press();
    await expect.poll(plays, { timeout: 30000 }).toBe(count + 1);
    await expect(moving.spoken).toHaveText(focusObjects[1].caption);
  }
  // Anywhere on the row chooses its topic.
  await moving.page.locator('[data-focus-panel="2"] p').first().click();
  await moving.unfolded(2);

  // Off screen, not even a replay draws; it plays when the stage is back.
  await moving.page.locator('#credentials').evaluate((section) => section.scrollIntoView({ behavior: 'instant' }));
  await moving.page.waitForTimeout(700);
  const away = await frames();
  await moving.replay.evaluate((button) => button.click());
  await moving.page.waitForTimeout(1000);
  assert.equal(await frames(), away, 'no frames off screen');
  await moving.reach(2);
  await moving.unfolded(2);
  await moving.done();

  const reduced = await open({ reducedMotion: 'reduce' });
  await reduced.show();
  await expect(reduced.view).toHaveClass(/is-live/, { timeout: 30000 });
  await reduced.stage.focus();
  await reduced.page.keyboard.press('ArrowRight');
  await expect.poll(async () => Number(await reduced.stage.getAttribute('data-yaw'))).toBeGreaterThan(0.1);
  // No animation: scrolling or choosing shows the end at once.
  for (const index of [1, 2, 3]) {
    await reduced.reach(index);
    await reduced.unfolded(index);
    await expect(reduced.spoken).toHaveText('');
  }
  await reduced.heading(4).focus();
  await reduced.page.keyboard.press('Enter');
  await reduced.unfolded(4);
  await expect(reduced.spoken).toHaveText(focusObjects[4].caption);
  await expect(reduced.heading(4)).toBeFocused();
  await reduced.reach(5);
  await reduced.unfolded(5);
  await expect(reduced.heading(4)).toBeFocused();
  assert.equal(await reduced.stage.evaluate((el) => getComputedStyle(el).touchAction), 'pan-y pinch-zoom');
  const audit = await new AxeBuilder({ page: reduced.page }).include('#focus').analyze();
  assert.deepEqual(audit.violations.map((violation) => violation.id), []);
  await reduced.stage.locator('canvas').evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect(reduced.stage.locator('canvas')).toHaveCount(0);
  await expect(reduced.replay).toBeHidden();
  await expect(reduced.stage.getByRole('img', { name: focusObjects[5].alt })).toBeVisible();
  await reduced.done();

  const small = await open({ viewport: { width: 320, height: 700 } });
  await small.show();
  await expect(small.view).toHaveClass(/is-live/, { timeout: 30000 });
  const height = (await small.view.boundingBox()).height;
  // The stage and what is under it leave most of the screen for reading.
  assert.ok(height <= 700 * 0.42, `stage and controls are ${height}px of 700`);
  for (const [index, object] of focusObjects.entries()) {
    await small.reach(index);
    await small.unfolded(index);
    assert.equal(await small.page.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.ok((await small.replay.boundingBox()).height >= 44);
    assert.ok(Math.abs((await small.view.boundingBox()).height - height) < 0.5, `${object.id}: the caption moves nothing`);
  }
  await small.done();
  return 'focus objects unfolding on click and scroll, one context, idle, fallbacks, print, reduced motion, 320px and axe';
}
