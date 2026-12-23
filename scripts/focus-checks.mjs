// Engineering focus: the six rooms, one conductor, one WebGL context, and every
// fallback. How a room looks while it moves is checked in look-checks.mjs.
import assert from 'node:assert/strict';
import { groupedReports } from './grouped-reports.mjs';
import { fallbacksOnly } from './no-webgl.mjs';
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
const noWebGL = () => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); };
};
const saveData = () => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) });
/**
 * Every change of every room's action, in the order it happens. Noted as the page
 * writes it: an observer hears of it only once the frame that wrote it has been
 * drawn, which in software WebGL can take up much of the beat between two rooms.
 */
const logActions = () => {
  window.__log = [];
  addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-room] [data-stage]').forEach((stage, room) => {
      const real = stage.dataset;
      const noted = new Proxy(real, {
        get: (data, key) => Reflect.get(data, key),
        set: (data, key, value) => {
          if (key === 'action') window.__log.push({ room, action: value, at: performance.now() });
          return Reflect.set(data, key, value);
        },
      });
      Object.defineProperty(stage, 'dataset', { get: () => noted });
    });
  });
};

/** The rooms in reading order: the two floors of the building, left before right. */
const ROOMS = ['answer', 'phone', 'stream', 'signals', 'records', 'path'].map((id) => focusObjects.find((object) => object.id === id));

/** A window tall enough for the whole building, so that all six are on screen together. */
const TALL = { width: 1440, height: 1800 };

export async function checkFocus(browser, name, base, trackCspViolations) {
  const open = async (options = {}, init, before) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const errors = [], scripts = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // A shader that fails to compile only says so in the console.
    page.on('console', (message) => { if (/shader|webglprogram/i.test(message.text())) errors.push(message.text().slice(0, 300)); });
    page.on('request', (request) => { if (request.url().endsWith('.js')) scripts.push(request.url()); });
    await page.addInitScript(trackCspViolations);
    await page.addInitScript(logActions);
    if (init) await page.addInitScript(init);
    if (before) await before(page);
    await page.goto(base);
    const rooms = page.locator('[data-room]');
    assert.deepEqual(await rooms.evaluateAll((all) => all.map((article) => article.dataset.room)), ROOMS.map((object) => object.id));
    const room = (i) => rooms.nth(i);
    const stage = (i) => room(i).locator('[data-stage]');
    const button = (i) => room(i).locator('[data-play]');
    const result = (i) => room(i).locator('[aria-live="polite"]');
    const plays = async (i) => Number(await stage(i).getAttribute('data-plays') ?? 0);
    const played = (i, times) => expect.poll(() => plays(i), { timeout: 60000 }).toBe(times);
    /** Scroll so that the building's first room is near the top. */
    const show = () => room(0).evaluate((article) => scrollTo({ top: article.getBoundingClientRect().top + scrollY - 40, behavior: 'instant' }));
    const top = () => page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const reach = (i) => stage(i).evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    /** Which picture a room shows, by its class, or `live` once the canvas has taken over. */
    const picture = (i) => stage(i).evaluate((element) => {
      const shown = [...element.querySelectorAll('img')].filter((img) => getComputedStyle(img).opacity === '1');
      return shown.length ? shown.map((img) => img.className.split(' ')[0]).join(' ') : element.querySelector('canvas') ? 'live' : 'nothing';
    });
    const fetched = (chunk) => scripts.some((url) => new RegExp(`/${chunk}\\.[\\w-]+\\.js$`).test(url));
    const log = () => page.evaluate(() => window.__log.splice(0));
    const live = () => page.evaluate(() => window.__contexts.filter((gl) => !gl.isContextLost()).length);
    const done = async () => {
      if (options.javaScriptEnabled !== false) assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, room, stage, button, result, plays, played, show, top, reach, picture, fetched, log, live, done };
  };

  /** The hero shares the stage and has a chunk of its own, so only a page without any 3D can rule those out. */
  const no3d = (run, why, also = ['live', 'stage', 'room']) => {
    for (const chunk of [...also, ...ROOMS.map((object) => object.id)]) assert.equal(run.fetched(chunk), false, `${why}: ${chunk} is not downloaded`);
  };
  /** Every room shows its finished picture, named, with nothing to press. */
  const finished = async (run, scripted = true) => {
    for (const [i, { alt }] of ROOMS.entries()) {
      await run.reach(i);
      const named = run.stage(i).getByRole('img', { name: alt });
      await expect.poll(() => named.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      if (scripted) assert.equal(await run.picture(i), 'done', `room ${i}`);
      await expect(run.button(i)).toBeHidden();
    }
    await expect(run.page.locator('[data-room] canvas')).toHaveCount(0);
  };

  for (const [why, options, init] of [['no scripting', { javaScriptEnabled: false }], ['no WebGL', {}, noWebGL], ['Save-Data', {}, saveData], ['reduced motion', { reducedMotion: 'reduce' }]]) {
    const run = await open(options, init);
    await finished(run, options.javaScriptEnabled !== false);
    await run.page.waitForTimeout(500);
    no3d(run, why);
    await run.done();
  }

  const probe = await browser.newPage();
  const webgl = await probe.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  await probe.close();
  if (!webgl) return fallbacksOnly('focus');

  // Far from the building, none of its code is fetched.
  const above = await open();
  await above.page.waitForTimeout(800);
  no3d(above, 'before the building is near', ['room']);
  await above.done();

  // Reports that arrive in a group: a room still plays, one that is still partly
  // on screen keeps its finish, and one that has left folds back.
  const grouped = await open({}, groupedReports);
  await grouped.reach(0);
  await expect(grouped.stage(0)).toHaveAttribute('data-action', 'done', { timeout: 60000 });
  const reports = () => grouped.page.evaluate(() => window.__reports);
  const before = await reports();
  await grouped.stage(0).evaluate((stage) => {
    const box = stage.getBoundingClientRect();
    scrollBy({ top: box.top + box.height / 2, behavior: 'instant' });
  });
  await expect.poll(reports).toBeGreaterThan(before);
  await grouped.page.waitForTimeout(300);
  await expect(grouped.stage(0)).toHaveAttribute('data-action', 'done');
  await grouped.top();
  await expect(grouped.stage(0)).toHaveAttribute('data-action', 'rest');
  await grouped.done();

  // Every waiting room shows its start.
  const tall = await open({ viewport: TALL }, countContexts);
  assert.equal(await tall.picture(0), 'start');
  await expect(tall.button(0)).toHaveAccessibleName('Play again: Agents in production');

  // Due rooms play one after the other, in reading order.
  await tall.show();
  for (let i = 0; i < 6; i++) await tall.played(i, 1);
  const order = await tall.log();
  assert.deepEqual(order.map(({ room, action }) => `${room} ${action}`), [0, 1, 2, 3, 4, 5].flatMap((i) => [`${i} playing`, `${i} done`]), 'one at a time');
  for (let i = 2; i < order.length; i += 2) assert.ok(order[i].at - order[i - 1].at >= 90, `room ${order[i].room} waits a beat`);
  for (let i = 0; i < 6; i++) await expect(tall.result(i)).toHaveText('');
  assert.equal(await tall.live(), 1, 'one WebGL context');
  await expect(tall.page.locator('[data-room] [data-live]')).toHaveCount(1);
  for (let i = 0; i < 5; i++) assert.equal(await tall.picture(i), 'live', `room ${i} keeps its last frame`);

  // Once they have all played, nothing is drawn.
  const frames = () => tall.page.locator('[data-stage]').evaluateAll((all) => all.map((stage) => stage.dataset.frames).join());
  await tall.page.waitForTimeout(1500);
  const quiet = await frames();
  await tall.page.waitForTimeout(1500);
  assert.equal(await frames(), quiet, 'no frames once settled');

  // A click anywhere in a room plays it at once, and tells the result.
  await tall.room(2).locator('p').first().click();
  await expect(tall.stage(2)).toHaveAttribute('data-action', 'playing');
  await tall.played(2, 2);
  await expect(tall.result(2)).toHaveText(ROOMS[2].caption);
  // Another chosen meanwhile: the first jumps to its end.
  await tall.log();
  await tall.stage(4).click();
  await expect(tall.stage(4)).toHaveAttribute('data-action', 'playing');
  await tall.room(3).locator('h4').click();
  await tall.played(3, 2);
  assert.deepEqual((await tall.log()).map(({ room, action }) => `${room} ${action}`), ['4 playing', '4 done', '3 playing', '3 done']);
  assert.equal(await tall.picture(4), 'done', 'a room that was jumped shows its finish');

  // Selecting words, and turning the object, are not clicks.
  const words = await tall.room(0).locator('p').first().boundingBox();
  await tall.page.mouse.move(words.x + 2, words.y + 8);
  await tall.page.mouse.down();
  await tall.page.mouse.move(words.x + 160, words.y + 8, { steps: 4 });
  await tall.page.mouse.up();
  assert.ok((await tall.page.evaluate(() => getSelection().toString())).length > 4);
  const turn = await tall.stage(3).boundingBox();
  await tall.page.mouse.move(turn.x + turn.width / 2, turn.y + turn.height / 2);
  await tall.page.mouse.down();
  await tall.page.mouse.move(turn.x + turn.width / 2 + 90, turn.y + turn.height / 2, { steps: 4 });
  await tall.page.mouse.up();
  await tall.page.evaluate(() => getSelection().removeAllRanges());
  await tall.page.waitForTimeout(600);
  assert.equal(await tall.plays(0), 1);
  assert.equal(await tall.plays(3), 2);

  // Words selected somewhere else do not swallow a click or a key.
  await tall.room(1).locator('p').first().evaluate((words) => getSelection().selectAllChildren(words));
  await tall.stage(3).click();
  await tall.played(3, 3);
  assert.ok((await tall.page.evaluate(() => getSelection().toString())).length > 4, 'the words are still selected');
  await tall.button(4).focus();
  await tall.page.keyboard.press('Enter');
  await tall.played(4, 3);
  // This room's own words, once copied, hold back a click on the words and not on the picture.
  await tall.room(3).locator('p').first().evaluate((words) => getSelection().selectAllChildren(words));
  await tall.room(3).locator('h4').evaluate((heading) => {
    // Sent by hand: a real press on words would clear the selection before the click.
    for (const type of ['pointerdown', 'click']) heading.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 5 }));
  });
  await tall.page.waitForTimeout(300);
  assert.equal(await tall.plays(3), 3);
  await tall.stage(3).click();
  await tall.played(3, 4);
  await tall.page.evaluate(() => getSelection().removeAllRanges());

  // The button answers the keyboard, once for one press.
  await tall.button(5).focus();
  await tall.page.keyboard.press('Enter');
  await tall.played(5, 2);
  await tall.page.keyboard.press(' ');
  await tall.played(5, 3);
  await tall.page.waitForTimeout(600);
  assert.equal(await tall.plays(5), 3);
  await expect(tall.button(5)).toBeFocused();

  // A room that has left the screen folds back and plays again.
  await tall.top();
  for (let i = 0; i < 6; i++) await expect(tall.stage(i)).toHaveAttribute('data-action', 'rest');
  await tall.page.waitForTimeout(300);
  await expect(tall.page.locator('[data-room] canvas')).toHaveCount(0);
  assert.equal(await tall.picture(2), 'start');
  await tall.log();
  await tall.show();
  await tall.played(0, 2);

  // Printed, every room shows its finish and there is nothing to press.
  await tall.page.emulateMedia({ media: 'print' });
  for (let i = 0; i < 6; i++) {
    assert.equal(await tall.stage(i).locator('img.done').evaluate((img) => getComputedStyle(img).opacity), '1');
    await expect(tall.button(i)).toBeHidden();
  }
  await expect(tall.page.locator('[data-room] canvas:visible')).toHaveCount(0);
  await tall.page.emulateMedia({ media: 'screen' });
  const audit = await new AxeBuilder({ page: tall.page }).include('#focus').analyze();
  assert.deepEqual(audit.violations.map((violation) => violation.id), []);

  // With the context gone, every room is back to its finished picture.
  await tall.page.locator('[data-room] [data-live] canvas:last-child').evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect(tall.page.locator('[data-room] canvas')).toHaveCount(0);
  for (let i = 0; i < 6; i++) {
    assert.equal(await tall.picture(i), 'done');
    await expect(tall.button(i)).toBeHidden();
  }
  await tall.done();

  // Rooms passed in a fast scroll are dropped, not queued.
  const fast = await open();
  await fast.show();
  await fast.played(0, 1);
  await fast.top();
  await fast.page.waitForTimeout(300);
  await fast.log();
  for (let i = 0; i < 6; i += 2) {
    await fast.reach(i);
    await fast.page.waitForTimeout(40);
  }
  await fast.page.locator('.site-footer').evaluate((footer) => footer.scrollIntoView({ behavior: 'instant' }));
  await fast.page.waitForTimeout(3000);
  for (let i = 0; i < 6; i++) assert.equal(await fast.stage(i).getAttribute('data-action'), 'rest', `room ${i} waits to be read`);
  await fast.done();

  // A failed download leaves that room its finished picture; the rest play.
  const failed = await open({ viewport: TALL }, undefined, (page) => page.route(/\/_astro\/stream\.[\w-]+\.js$/, (route) => route.abort()));
  await failed.show();
  for (const i of [0, 1, 3, 4, 5]) await failed.played(i, 1);
  assert.equal(await failed.picture(2), 'done');
  await expect(failed.button(2)).toBeHidden();
  await failed.done();

  const all = [0, 1, 2, 3, 4, 5];
  const chunkOf = (id) => new RegExp(`/_astro/${id}\\.[\\w-]+\\.js$`);
  const order2 = async (run) => (await run.log()).filter(({ action }) => action === 'playing').map(({ room }) => room);

  /** Open with one room's code held back until the check lets it go, so that no check races a clock. */
  const holding = async (id) => {
    let release, ask;
    const gate = new Promise((resolve) => { release = resolve; });
    const asked = new Promise((resolve) => { ask = resolve; });
    const run = await open({ viewport: TALL }, undefined, (page) => page.route(chunkOf(id), async (route) => {
      ask();
      await gate;
      await route.continue();
    }));
    // The hero fills the first screen, so the building's code is only asked for
    // once the reader comes near. Near, with no room on screen yet: the two
    // seconds a room is waited for start only when the check shows the building.
    await run.room(0).evaluate((article) => scrollTo({ top: article.getBoundingClientRect().top + scrollY - innerHeight - 100, behavior: 'instant' }));
    await asked;
    return { ...run, release };
  };

  // Code a little late: the start stays, the room keeps its turn and plays when it arrives.
  const slow = await holding('answer');
  await slow.show();
  // Long enough for a beat to pass, well short of the two seconds a room is waited for.
  await slow.page.waitForTimeout(300);
  assert.equal(await slow.picture(0), 'start');
  assert.equal(await slow.stage(0).getAttribute('data-action'), 'rest');
  slow.release();
  for (const i of all) await slow.played(i, 1);
  assert.deepEqual(await order2(slow), all);
  await slow.done();

  // Code very late: the others stop waiting for it, and it plays once it is there.
  // The first room, so that little time goes by before the next one overtakes it.
  const held = await holding('answer');
  await held.show();
  await held.played(1, 1);
  assert.equal(await held.plays(0), 0);
  assert.equal(await held.picture(0), 'start');
  held.release();
  for (const i of all) await held.played(i, 1);
  await held.done();

  // Code that never arrives: the finished picture, nothing to press, and the rest play.
  const hung = await open({ viewport: TALL }, undefined, (page) => page.route(chunkOf('stream'), () => {}));
  await hung.show();
  for (const i of [0, 1, 3, 4, 5]) await hung.played(i, 1);
  await expect(hung.stage(2)).toHaveAttribute('data-action', 'done', { timeout: 20000 });
  assert.equal(await hung.picture(2), 'done');
  await expect(hung.button(2)).toBeHidden();
  await hung.done();

  // The context lost while a room plays: every room shows its finished picture.
  const lost = await open({ viewport: TALL });
  await lost.show();
  await expect(lost.stage(1)).toHaveAttribute('data-action', 'playing', { timeout: 60000 });
  await lost.page.locator('[data-room] [data-live] canvas:last-child').evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect(lost.page.locator('[data-room] canvas')).toHaveCount(0);
  await lost.page.waitForTimeout(1000);
  for (const i of all) {
    assert.equal(await lost.stage(i).getAttribute('data-action'), 'done');
    assert.equal(await lost.picture(i), 'done', `room ${i}`);
    await expect(lost.button(i)).toBeHidden();
  }
  await lost.done();

  const small = await open({ viewport: { width: 320, height: 700 }, hasTouch: true });
  for (let i = 0; i < 6; i++) {
    await small.reach(i);
    await expect(small.stage(i)).toHaveAttribute('data-action', 'done', { timeout: 60000 });
    assert.equal(await small.page.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.ok((await small.button(i).boundingBox()).height >= 44);
    assert.equal(await small.stage(i).evaluate((el) => getComputedStyle(el).touchAction), 'pan-y pinch-zoom');
  }
  await small.done();
  return 'focus rooms: order, click and keyboard, selection, fold, fast scroll, late and missing code, one context, idle, fallbacks, print, lost context, 320px and axe';
}
