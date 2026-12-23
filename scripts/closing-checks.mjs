// The closing band: its picture goes live, watches the mouse over the band and
// the footer, and stays a picture wherever there is no mouse to watch.
import assert from 'node:assert/strict';
import { groupedReports } from './grouped-reports.mjs';
import { fallbacksOnly } from './no-webgl.mjs';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import { read } from './hero-checks.mjs';
import { screenshot } from './screenshot.mjs';

export async function checkClosing(browser, name, base, trackCspViolations) {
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
    const band = page.locator('.closing'), host = band.locator('[data-closing-crew]');
    const loaded = () => scripts.some((url) => /\/closing\.[\w-]+\.js$/.test(url));
    const show = () => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    const done = async () => {
      assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, band, host, loaded, show, done };
  };

  const fallbacks = [
    ['no WebGL', {}, () => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); };
    }],
    ['Save-Data', {}, () => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) })],
    ['reduced motion', { reducedMotion: 'reduce' }],
    // Firefox cannot be a phone here, so the answer a phone gives is given to it.
    name === 'firefox'
      ? ['touch', { hasTouch: true }, () => {
        const real = window.matchMedia.bind(window);
        window.matchMedia = (query) => real(query === '(any-hover: hover)' ? 'not all' : query);
      }]
      : ['touch', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }],
  ];
  for (const [what, options, init] of fallbacks) {
    const run = await open(options, init);
    await run.show();
    await run.page.waitForTimeout(1000);
    await expect(run.host.locator('img')).toBeVisible();
    await expect(run.host.locator('canvas')).toHaveCount(0);
    assert.equal(run.loaded(), false, `${what}: the band's code is not downloaded`);
    await run.done();
  }

  const probe = await browser.newPage();
  const webgl = await probe.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  await probe.close();
  if (!webgl) return fallbacksOnly('closing band');

  // Reports that arrive in a group: the band still goes live, and gives the canvas
  // up to the hero once it has left.
  const grouped = await open({}, groupedReports);
  await grouped.show();
  await expect(grouped.host).toHaveClass(/is-live/, { timeout: 60000 });
  await grouped.page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(grouped.page.locator('[data-crew] [data-stage]')).toHaveAttribute('data-live', '', { timeout: 60000 });
  await expect(grouped.host).not.toHaveAttribute('data-live', '');
  await grouped.show();
  await expect(grouped.host).toHaveAttribute('data-live', '', { timeout: 60000 });
  await grouped.done();

  // The picture first, with the live band held back.
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const run = await open({}, undefined, (page) => page.route(/\/closing\.[\w-]+\.js$/, async (route) => { await held; await route.continue(); }));
  const { page, band, host } = run;
  const eyes = await browser.newPage();
  const layout = () => page.evaluate(() => [...document.querySelectorAll('.closing, .closing-words, .closing-actions a, [data-closing-crew]')]
    .map((element) => { const box = element.getBoundingClientRect(); return [box.x, box.y + scrollY, box.width, box.height].map(Math.round).join(); }));
  await run.show();
  // Not `decode()`: WebKit gives it up if the lazy picture changes source meanwhile.
  await expect.poll(() => host.locator('img').evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  const boxes = await layout();
  const picture = await screenshot(host);
  release();
  await expect(host).toHaveClass(/is-live/, { timeout: 60000 });
  const settled = async () => {
    await page.waitForTimeout(150);
    await expect(host).toHaveAttribute('data-idle', 'true', { timeout: 60000 });
  };
  await settled();
  assert.deepEqual(await layout(), boxes, 'nothing moves as the band goes live');
  // The picture is stored with losses, so only a clear difference counts: a head
  // or an eye out of place is one, the grain of the file is not.
  const look = async (other) => read(eyes, await screenshot(host), other, 0.55, 96);
  const atRest = async (what) => {
    const { changed } = await look(picture);
    assert.ok(changed < 500, `${what}: ${changed} pixels differ from the picture`);
  };
  await atRest('live at rest');
  const rest = await look();
  assert.equal(rest.count, 6, 'all six eyes at rest');

  const around = await band.boundingBox(), box = await host.boundingBox();
  const button = await band.getByRole('link', { name: 'Connect on LinkedIn' }).boundingBox();
  const places = [
    ['the LinkedIn button', button.x + button.width / 2, button.y + button.height / 2, (now, was) => now.x - was.x < -1.5],
    ['above the agents', box.x + box.width / 2, around.y + 8, (now, was) => was.y - now.y > 1.5],
    ['the right edge', around.x + around.width - 4, around.y + around.height / 2, (now, was) => now.x - was.x > 5],
  ];
  for (const [what, x, y, towards] of places) {
    await page.mouse.move(x, y);
    await settled();
    const seen = await look();
    assert.equal(seen.count, 6, `${what}: all six eyes are in view`);
    seen.heads.forEach((head, i) => assert.ok(towards(head, rest.heads[i]), `${what}: head ${i} from ${JSON.stringify(rest.heads[i])} to ${JSON.stringify(head)}`));
  }
  // The footer, right under them, is still theirs.
  const link = await page.locator('.site-footer a').last().boundingBox();
  await page.mouse.move(link.x + link.width / 2, link.y + link.height / 2);
  await settled();
  const down = await look();
  assert.equal(down.count, 6, 'a footer link: all six eyes are in view');
  down.heads.forEach((head, i) => assert.ok(head.y - rest.heads[i].y > 1.5, `a footer link: head ${i} from ${JSON.stringify(rest.heads[i])} to ${JSON.stringify(head)}`));
  const frames = await host.getAttribute('data-frames');
  await page.waitForTimeout(1500);
  assert.equal(await host.getAttribute('data-frames'), frames, 'nothing is drawn while nothing moves');
  await page.mouse.move(around.x + 20, around.y - 40);
  await settled();
  await atRest('the mouse left the band');

  // What stays behind when the canvas goes to the hero is the resting picture,
  // also when the three were looking as it left.
  const ghost = () => host.locator('canvas').evaluate((canvas) => canvas.toDataURL());
  const away = async () => {
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(page.locator('[data-crew] [data-stage]')).toHaveAttribute('data-live', '', { timeout: 60000 });
    await expect(host).not.toHaveAttribute('data-live', '');
    return ghost();
  };
  const back = async () => {
    await run.show();
    await expect(host).toHaveAttribute('data-live', '', { timeout: 60000 });
    await settled();
  };
  await page.mouse.move(0, 0);
  const resting = await away();
  await back();
  await page.mouse.move(around.x + around.width - 4, around.y + around.height / 2);
  await settled();
  const left = await away();
  const { changed } = await read(eyes, Buffer.from(left.split(',')[1], 'base64'), Buffer.from(resting.split(',')[1], 'base64'), 0.55);
  assert.ok(changed < 500, `the band is left behind at rest: ${changed} pixels differ`);
  await run.done();

  // The mouse rests while the page scrolls the band under it: no mouse move.
  const still = await open();
  const spot = await still.page.evaluate(() => {
    const rect = document.querySelector('.closing').getBoundingClientRect();
    const most = document.documentElement.scrollHeight - innerHeight;
    return { x: rect.right - 6, y: rect.top + scrollY - most + rect.height / 2 };
  });
  await still.page.mouse.move(spot.x, spot.y);
  await still.show();
  await expect(still.host).toHaveClass(/is-live/, { timeout: 60000 });
  await expect.poll(async () => (await read(eyes, await screenshot(still.host), picture, 0.55, 96)).changed, { timeout: 30000 }).toBeGreaterThan(500);
  await still.done();
  await eyes.close();
  return 'closing band live equals its picture, watches the mouse, also after scrolling, rests idle, and stays a picture without a mouse, motion, data or WebGL';
}
