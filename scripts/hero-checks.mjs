// The 3D hero: it plays once by itself, answers a press, the keyboard and a
// drag, rests without drawing, and leaves its still wherever it cannot run.
import assert from 'node:assert/strict';
import { groupedReports } from './grouped-reports.mjs';
import { fallbacksOnly } from './no-webgl.mjs';
import { screenshot } from './screenshot.mjs';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';

/**
 * In a screenshot of a stage, whose eyes start no lower than `top` of it: the middle of each head's pair of eyes, left to
 * right, and how many pixels differ from a second screenshot.
 */
export async function read(page, shot, other, top = 0.34, apart = 24) {
  return page.evaluate(async ([first, second, top, apart]) => {
    const pixels = async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height), pen = canvas.getContext('2d', { willReadFrequently: true });
      pen.drawImage(image, 0, 0);
      return { d: pen.getImageData(0, 0, image.width, image.height).data, w: image.width, h: image.height };
    };
    const { d, w, h } = await pixels(first);
    let changed = 0;
    if (second) {
      const b = await pixels(second);
      for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - b.d[i]) + Math.abs(d[i + 1] - b.d[i + 1]) + Math.abs(d[i + 2] - b.d[i + 2]) > apart) changed++;
    }
    // An eye is a patch of white with the dark plate all round it.
    const white = (i) => d[i * 4] > 180 && d[i * 4 + 1] > 180 && d[i * 4 + 2] > 180;
    const dark = (i) => d[i * 4] < 70 && d[i * 4 + 2] < 120;
    const seen = new Uint8Array(w * h), eyes = [];
    for (let start = 0; start < w * h * top; start++) {
      if (seen[start] || !white(start)) continue;
      const patch = [start];
      seen[start] = 1;
      let edge = 0, ringed = 0;
      for (let n = 0; n < patch.length && patch.length < 3000; n++) {
        for (const step of [-1, 1, -w, w]) {
          const next = patch[n] + step;
          if (white(next)) { if (!seen[next]) { seen[next] = 1; patch.push(next); } continue; }
          edge++;
          if ([1, 2, 3, 4].some((far) => dark(patch[n] + step * far))) ringed++;
        }
      }
      const across = patch.map((i) => i % w), down = patch.map((i) => Math.floor(i / w));
      // Taller than wide, which the sheet in the writer's slot is not.
      const upright = Math.max(...down) - Math.min(...down) > Math.max(...across) - Math.min(...across);
      if (upright && patch.length > 60 && patch.length < 3000 && ringed / edge > 0.8) {
        eyes.push({ x: patch.reduce((sum, i) => sum + (i % w), 0) / patch.length, y: patch.reduce((sum, i) => sum + Math.floor(i / w), 0) / patch.length });
      }
    }
    eyes.sort((a, b) => a.x - b.x);
    const heads = [0, 2, 4].map((i) => eyes[i + 1] && { x: (eyes[i].x + eyes[i + 1].x) / 2, y: (eyes[i].y + eyes[i + 1].y) / 2 });
    return { count: eyes.length, heads, changed };
  }, [shot.toString('base64'), other?.toString('base64'), top, apart]);
}

export async function checkHero(browser, name, base, trackCspViolations) {
  const open = async (options = {}, init, before) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const errors = [], scripts = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => { if (request.url().endsWith('.js')) scripts.push(request.url()); });
    await page.addInitScript(trackCspViolations);
    if (init) await page.addInitScript(init);
    await before?.(page);
    await page.goto(base);
    const hero = page.locator('[data-crew]');
    const stage = hero.locator('[data-stage]');
    const button = hero.locator('[data-play]');
    const press = page.locator('[data-crew-press]');
    const scene = () => scripts.some((url) => /\/(live|stage)\.[\w-]+\.js$/.test(url));
    const done = async () => {
      if (options.javaScriptEnabled !== false) assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, hero, stage, button, press, scene, done };
  };
  const still = async ({ page, hero, button, press }) => {
    await expect(hero.locator('img')).toBeVisible();
    await expect.poll(() => hero.locator('img').evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    assert.match(await hero.locator('img').getAttribute('alt'), /^Three paper agents/);
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(button).toBeHidden();
    await expect(press).toBeHidden();
  };
  const live = async ({ hero }) => expect(hero).toHaveClass(/is-live/, { timeout: 60000 });
  const attribute = async ({ stage }, key) => stage.getAttribute(`data-${key}`);
  const away = (page) => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  const back = (page) => page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));

  // Fallbacks work in every engine, with or without a GPU.
  const plain = await open({ javaScriptEnabled: false });
  await still(plain);
  await plain.done();

  const fallbacks = [
    ['no WebGL', {}, () => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); };
    }],
    ['Save-Data', {}, () => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) })],
    ['reduced motion', { reducedMotion: 'reduce' }],
  ];
  for (const [what, options, init] of fallbacks) {
    const run = await open(options, init);
    await run.page.waitForTimeout(1000);
    await still(run);
    assert.equal(run.scene(), false, `${what}: the 3D code is not downloaded`);
    await run.done();
  }

  const probe = await browser.newPage();
  const webgl = await probe.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  await probe.close();
  if (!webgl) return fallbacksOnly('hero');

  // Reports of what is on screen that arrive in a group: it still goes live and
  // plays, and still rests once it has left. A pause never ends by itself.
  const grouped = await open({}, groupedReports);
  await live(grouped);
  await expect(grouped.stage).toHaveAttribute('data-argument', 'done', { timeout: 60000 });
  await grouped.stage.click({ position: { x: 200, y: 200 } });
  await expect.poll(async () => Number(await attribute(grouped, 'time'))).toBeGreaterThan(0.5);
  await grouped.stage.click({ position: { x: 200, y: 200 } });
  await expect(grouped.stage).toHaveAttribute('data-argument', 'paused');
  await away(grouped.page);
  await expect(grouped.stage).toHaveAttribute('data-argument', 'done');
  await expect(grouped.stage).not.toHaveAttribute('data-live', '');
  await back(grouped.page);
  await expect(grouped.stage).toHaveAttribute('data-live', '');
  await grouped.done();

  // It plays once by itself, and never again.
  const first = await open();
  const size = await first.stage.boundingBox();
  await live(first);
  assert.deepEqual(await first.stage.boundingBox(), size, 'no layout shift when the scene arrives');
  await expect(first.button).toHaveAccessibleName('Play the argument again');
  await expect(first.press).toBeVisible();
  await expect(first.stage).toHaveAttribute('data-argument', 'done', { timeout: 60000 });
  await expect(first.stage).toHaveAttribute('data-plays', '1');
  await expect(first.stage).toHaveAttribute('data-time', '0.00');
  await expect(first.stage).toHaveAttribute('data-idle', 'true');
  const frames = await attribute(first, 'frames');
  await first.page.waitForTimeout(1500);
  assert.equal(await attribute(first, 'frames'), frames, 'nothing is drawn while nothing moves');

  // All three watch the pointer, and go back when it leaves.
  const eyes = await browser.newPage();
  const settled = async (run) => {
    await run.page.waitForTimeout(150);
    await expect(run.stage).toHaveAttribute('data-idle', 'true', { timeout: 60000 });
  };
  const resting = await screenshot(first.stage);
  const area = await first.stage.boundingBox();
  const gazed = [];
  for (const x of [area.x + 40, area.x + area.width - 40]) {
    await first.page.mouse.move(x, area.y + area.height * 0.3);
    await settled(first);
    gazed.push(await read(eyes, await screenshot(first.stage)));
  }
  for (const { count } of gazed) assert.equal(count, 6, 'all six eyes are in view');
  gazed[0].heads.forEach((head, i) => assert.ok(gazed[1].heads[i].x - head.x >= 5, `head ${i}: eyes moved ${(gazed[1].heads[i].x - head.x).toFixed(1)} px`));
  await first.page.mouse.move(0, 0);
  await settled(first);
  const { changed } = await read(eyes, await screenshot(first.stage), resting);
  assert.ok(changed < 200, `${changed} pixels differ from the resting picture`);
  await eyes.close();
  await away(first.page);
  await first.page.waitForTimeout(400);
  await back(first.page);
  await first.page.waitForTimeout(1800);
  await expect(first.stage).toHaveAttribute('data-plays', '1');

  // A press plays it, the next stops it where it is, the next carries it on.
  const at = async () => Number(await attribute(first, 'time'));
  const spot = { position: { x: 200, y: 200 } };
  await first.stage.click(spot);
  await expect(first.stage).toHaveAttribute('data-argument', 'playing');
  await expect(first.button).toHaveAccessibleName('Pause the argument');
  await expect.poll(at).toBeGreaterThan(0.5);
  await first.stage.click(spot);
  await expect(first.stage).toHaveAttribute('data-argument', 'paused');
  await expect(first.button).toHaveAccessibleName('Continue the argument');
  await settled(first);
  const stopped = { time: await attribute(first, 'time'), frames: await attribute(first, 'frames') };
  await first.page.waitForTimeout(1500);
  assert.deepEqual({ time: await attribute(first, 'time'), frames: await attribute(first, 'frames') }, stopped, 'paused, time stands still and nothing is drawn');
  await first.stage.click(spot);
  await expect(first.stage).toHaveAttribute('data-argument', 'playing');
  await expect.poll(at).toBeGreaterThan(Number(stopped.time));
  await expect(first.stage).toHaveAttribute('data-argument', 'done', { timeout: 60000 });
  await expect(first.stage).toHaveAttribute('data-plays', '2');
  await expect(first.button).toHaveAccessibleName('Play the argument again');
  // A double click plays it, and leaving while paused lands on the resting pose.
  await first.stage.dblclick(spot);
  await expect(first.stage).toHaveAttribute('data-plays', '3');
  await expect(first.stage).toHaveAttribute('data-argument', 'playing');
  await expect.poll(at).toBeGreaterThan(0.5);
  await first.stage.click(spot);
  await expect(first.stage).toHaveAttribute('data-argument', 'paused');
  await away(first.page);
  await expect(first.stage).toHaveAttribute('data-argument', 'done');
  await back(first.page);
  await expect(first.stage).toHaveAttribute('data-time', '0.00');
  await first.page.mouse.move(0, 0);

  // The keyboard reaches it once, plays it, stops it and carries it on.
  await first.button.focus();
  await first.page.keyboard.press('Enter');
  await expect(first.stage).toHaveAttribute('data-plays', '4');
  await expect.poll(at).toBeGreaterThan(0.5);
  await first.page.keyboard.press('Enter');
  await expect(first.stage).toHaveAttribute('data-argument', 'paused');
  await first.page.keyboard.press(' ');
  await expect(first.stage).toHaveAttribute('data-argument', 'done', { timeout: 60000 });
  await first.page.keyboard.press(' ');
  await expect(first.stage).toHaveAttribute('data-plays', '5');
  await expect(first.stage).toHaveAttribute('data-argument', 'done', { timeout: 60000 });

  // A sideways drag turns the stage, which swings back; it is not a press.
  const box = await first.stage.boundingBox();
  const yaw = async () => Number(await attribute(first, 'yaw'));
  await first.page.mouse.move(box.x + 100, box.y + 200);
  await first.page.mouse.down();
  await first.page.mouse.move(box.x + 500, box.y + 200, { steps: 8 });
  await expect.poll(yaw).toBeGreaterThan(0.2);
  assert.ok(await yaw() <= 0.27, 'turning stops at 15 degrees');
  await first.page.mouse.up();
  await expect.poll(yaw).toBe(0);
  await expect(first.stage).toHaveAttribute('data-plays', '5');
  assert.equal(await first.stage.evaluate((el) => getComputedStyle(el).touchAction), 'pan-y pinch-zoom');
  await first.stage.locator('canvas').evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await still(first);
  await first.done();

  const chunk = /\/live\.[\w-]+\.js$/;

  // Code that arrives late takes over from the still without a jump.
  let asked = false;
  const late = await open({}, undefined, (page) => page.route(chunk, async (route) => {
    asked = true;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  }));
  const waiting = await late.stage.boundingBox();
  await expect.poll(() => asked).toBe(true);
  await still(late);
  await live(late);
  assert.deepEqual(await late.stage.boundingBox(), waiting, 'no jump when late code takes over');
  await expect(late.stage).toHaveAttribute('data-argument', 'done', { timeout: 60000 });
  await expect(late.stage).toHaveAttribute('data-plays', '1');
  await late.done();

  // Code that never arrives, or cannot start, leaves the still and nothing else.
  let lost = false;
  const never = await open({}, undefined, (page) => page.route(chunk, (route) => { lost = true; return route.abort(); }));
  const throwing = await open({}, () => {
    // The probe gets its context; the stage, asking next, gets none.
    const real = HTMLCanvasElement.prototype.getContext;
    let asked = 0;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) && asked++ ? null : real.call(this, type, ...rest); };
  });
  // The renderer reports the refused context on the console, not as a page error.
  for (const run of [never, throwing]) {
    await expect(run.hero).toHaveAttribute('data-failed', '', { timeout: 60000 });
    await still(run);
    await run.done();
  }
  assert.equal(lost, true, 'the chunk was asked for and refused');

  // A context lost in the middle of the argument goes back to the still.
  const cut = await open();
  await live(cut);
  await expect(cut.stage).toHaveAttribute('data-argument', 'playing', { timeout: 60000 });
  await cut.stage.locator('canvas').evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await still(cut);
  await cut.done();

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
    await live(run);
    return run;
  };
  const slow = await paced(40);
  const quality = async () => Number(await attribute(slow, 'quality'));
  const again = async () => {
    if (await attribute(slow, 'argument') !== 'playing') await slow.button.dispatchEvent('click');
    return quality();
  };
  await expect.poll(again, { timeout: 90000 }).toBe(4);
  // Longer frames from here on: still too slow, and the story takes fewer of them.
  await slow.page.evaluate(() => { window.__step = 100; });
  // Motion is drawn with one device pixel per CSS pixel, the picture that stays
  // with all of them. Every frame is looked at in the task that drew it.
  await expect(slow.stage).toHaveAttribute('data-argument', 'done', { timeout: 60000 });
  await expect(slow.stage).toHaveAttribute('data-idle', 'true');
  await expect(slow.stage).toHaveAttribute('data-ratio', '2');
  await slow.stage.evaluate((stage) => {
    window.__frames = [];
    const copy = document.createElement('canvas');
    copy.width = copy.height = 32;
    const pen = copy.getContext('2d', { willReadFrequently: true });
    new MutationObserver(() => {
      const canvas = stage.querySelector('canvas');
      pen.clearRect(0, 0, 32, 32);
      pen.drawImage(canvas, 0, 0, 32, 32);
      window.__frames.push({
        argument: stage.dataset.argument,
        ratio: Number(stage.dataset.ratio),
        drawn: canvas.width / canvas.clientWidth,
        painted: pen.getImageData(0, 0, 32, 32).data.some((value, i) => i % 4 === 3 && value > 0),
      });
    }).observe(stage, { attributes: true, attributeFilter: ['data-frames'] });
  });
  await slow.button.dispatchEvent('click');
  await expect(slow.stage).toHaveAttribute('data-argument', 'done', { timeout: 60000 });
  await expect(slow.stage).toHaveAttribute('data-idle', 'true');
  const seen = await slow.page.evaluate(() => window.__frames);
  for (const frame of seen) {
    assert.ok(frame.painted, 'no frame is blank');
    assert.ok(Math.abs(frame.drawn - frame.ratio) < 0.01, `data-ratio ${frame.ratio} for a canvas at ${frame.drawn}`);
  }
  const playing = seen.filter((frame) => frame.argument === 'playing');
  assert.ok(playing.length > 1 && playing.every((frame) => frame.ratio === 1), 'the next press starts at the lower ratio');
  assert.equal(seen.at(-1).ratio, 2, 'the picture that stays is sharp');
  await slow.page.evaluate(() => { window.__step = 16.7; });
  await expect.poll(again, { timeout: 90000 }).toBeLessThan(4);
  await slow.done();

  const capped = await paced(33.4);
  // Enough frames to have been judged several times over.
  await expect.poll(async () => Number(await attribute(capped, 'frames')), { timeout: 90000 }).toBeGreaterThan(80);
  await expect(capped.stage).toHaveAttribute('data-quality', '0');
  await capped.done();

  if (name === 'chromium') {
    const phone = await open({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    await phone.stage.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await live(phone);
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
  return 'hero plays once, gaze, press, pause, keyboard, drag, leaving early, idle, quality down and up, late, missing and broken code, lost context, touch and fallbacks';
}
