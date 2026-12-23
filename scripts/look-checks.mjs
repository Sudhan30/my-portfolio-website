// How the focus rooms look and move: no jump from a still to the live object, no
// blank beat when the canvas moves, shadows that end inside the stage, real time
// on a slow device, lean and lift under a pointer, and whole strips.
import { screenshot } from './screenshot.mjs';
import assert from 'node:assert/strict';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from '../design-package/node_modules/three/build/three.module.js';
import { fit, roomFraming } from '../design-package/src/scripts/focus/frame.ts';
import { buildRoom } from '../design-package/src/scripts/focus/room-model.ts';
import { VIEW } from '../design-package/src/scripts/stage/formation.ts';
import { object as records } from '../design-package/src/scripts/objects/records.ts';
import { object as path } from '../design-package/src/scripts/objects/path.ts';
import { length } from '../design-package/src/scripts/objects/types.ts';

const IDS = ['answer', 'phone', 'stream', 'signals', 'records', 'path'];
/** The band the rooms stand on. */
const PAPER = [237, 243, 252];

/** Every frame arrives late, as on a device that can barely keep up. */
const slowDevice = () => {
  const real = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => setTimeout(() => real(callback), 140);
  window.cancelAnimationFrame = clearTimeout;
};

/** Holds every room on its first live frame until it is let go. */
const firstFrame = () => {
  const real = requestAnimationFrame.bind(window);
  window.__held = [];
  window.__hold = true;
  window.requestAnimationFrame = (callback) => real((now) => {
    if (window.__hold && document.querySelector('[data-room] .is-drawn[data-action="playing"]')) window.__held.push(callback);
    else callback(now);
  });
};

/** Points along each strip's upper face where nothing stands in front of it, on screen. */
function stripPoints(width, height) {
  const model = buildRoom(records);
  const { framing, wide } = roomFraming(model);
  model.set(length(records));
  model.group.updateMatrixWorld(true);
  const { azimuth: a, elevation: e } = VIEW;
  const camera = new PerspectiveCamera(VIEW.fov, width / height, 1, 120);
  camera.position.set(framing.x + Math.sin(a) * Math.cos(e) * framing.distance, framing.y + Math.sin(e) * framing.distance, framing.z + Math.cos(a) * Math.cos(e) * framing.distance);
  camera.lookAt(framing.x, framing.y, framing.z);
  fit(camera, wide, width, height);
  camera.updateMatrixWorld();
  const ray = new Raycaster();
  return model.meshes.filter((mesh) => mesh.name.startsWith('strip-')).map((strip) => {
    const long = records.pieces.find((piece) => piece.id === strip.name).size[0];
    const points = [];
    for (let i = 1; i < 60; i++) {
      const on = strip.localToWorld(new Vector3((i / 60 - 0.5) * long, 0, 0.0295)).project(camera);
      ray.setFromCamera(new Vector2(on.x, on.y), camera);
      const [first] = ray.intersectObject(model.group, true);
      if (first?.object === strip) points.push([(on.x + 1) / 2, (1 - on.y) / 2]);
    }
    return { name: strip.name, points };
  });
}

/** Colours at points (fractions of the picture) of a screenshot of an element. */
export async function colours(page, element, points) {
  const shot = (await screenshot(element)).toString('base64');
  return page.evaluate(async ({ shot, points }) => {
    const bytes = Uint8Array.from(atob(shot), (letter) => letter.charCodeAt(0));
    const picture = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = picture.width;
    canvas.height = picture.height;
    const draw = canvas.getContext('2d');
    draw.drawImage(picture, 0, 0);
    return points.map(([x, y]) => [...draw.getImageData(Math.min(picture.width - 1, Math.floor(x * picture.width)), Math.min(picture.height - 1, Math.floor(y * picture.height)), 1, 1).data].slice(0, 3));
  }, { shot, points });
}

/** Points just inside the four sides of the stage, clear of its rounded corners. */
export const edges = (width, height) => Array.from({ length: 41 }, (_, i) => i / 40).flatMap((t) => {
  const across = (20 + t * (width - 40)) / width, down = (20 + t * (height - 40)) / height;
  return [[across, 1.5 / height], [across, 1 - 1.5 / height], [1.5 / width, down], [1 - 1.5 / width, down]];
});

/** Points across the 12 px inside each side of a room's stage, and along its top and floor. */
const margins = (width, height) => Array.from({ length: 81 }, (_, i) => 0.01 + (i / 80) * 0.98).flatMap((t) => [
  ...[1.5, 6, 11.5].flatMap((in_) => [[in_ / width, t], [1 - in_ / width, t]]),
  [t, 1.5 / height], [t, 1 - 1.5 / height],
]);

/** Where an element's picture is painted, and how two pictures of it differ. */
// `slack`: how many device pixels the second picture may sit higher or lower.
async function compare(page, one, two, slack = 0) {
  return page.evaluate(async ({ shots, paper, slack }) => {
    const read = async (shot) => {
      const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(shot), (letter) => letter.charCodeAt(0))], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(picture.width, picture.height);
      const draw = canvas.getContext('2d');
      draw.drawImage(picture, 0, 0);
      return draw.getImageData(0, 0, picture.width, picture.height);
    };
    const [a, b] = await Promise.all(shots.map(read));
    const box = ({ data, width }) => {
      const at = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < data.length; i += 4) {
        // Solid paint, not the soft shadow.
        if (Math.max(...paper.map((value, n) => Math.abs(data[i + n] - value))) < 48) continue;
        const x = (i / 4) % width, y = Math.floor(i / 4 / width);
        at[0] = Math.min(at[0], x); at[1] = Math.min(at[1], y); at[2] = Math.max(at[2], x); at[3] = Math.max(at[3], y);
      }
      return at;
    };
    let painted = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      if (Math.max(...paper.map((value, n) => Math.abs(a.data[i + n] - value))) > 16) painted++;
    }
    let off = Infinity;
    for (let shift = -slack; shift <= slack; shift++) {
      let apart = 0;
      for (let i = 0; i < a.data.length; i += 4) {
        const j = Math.min(b.data.length - 4 + (i % 4), Math.max(i % 4, i + shift * a.width * 4));
        if (Math.max(...[0, 1, 2].map((n) => Math.abs(a.data[i + n] - b.data[j + n]))) > 48) apart++;
      }
      off = Math.min(off, apart);
    }
    return { boxes: [box(a), box(b)], differs: off / Math.max(1, painted) };
  }, { shots: [one.toString('base64'), two.toString('base64')], paper: PAPER, slack });
}

export async function checkLook(browser, base, trackCspViolations) {
  const open = async (init, options = {}) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(trackCspViolations);
    if (init) await page.addInitScript(init);
    await page.goto(base);
    const stage = (id) => page.locator(`[data-room="${id}"] [data-stage]`);
    const reach = (id) => stage(id).evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const settled = async (id) => {
      await expect(stage(id)).toHaveAttribute('data-action', 'done', { timeout: 60000 });
      await page.waitForTimeout(600);
    };
    const done = async () => {
      assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, stage, reach, settled, done };
  };

  // The still that waits and the first frame drawn over it are the same picture.
  for (const [width, ratio] of [[1440, 2], [390, 2]]) {
    const jump = await open(firstFrame, { viewport: { width, height: 900 }, deviceScaleFactor: ratio });
    for (const id of IDS) {
      await jump.reach(id);
      await expect.poll(() => jump.stage(id).locator('img.start').evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      // A reader's pause: the observers have to have seen the scroll.
      await jump.page.waitForTimeout(500);
      // Chosen, so that reading order does not matter, and held on its first frame.
      await jump.page.locator(`[data-room="${id}"]`).evaluate((article) => article.click());
      await expect(jump.stage(id)).toHaveClass(/is-drawn/, { timeout: 60000 });
      await expect(jump.stage(id)).toHaveAttribute('data-action', 'playing');
      const live = await screenshot(jump.stage(id));
      // The same stage as it waited: the still, and no canvas.
      await jump.stage(id).evaluate((element) => {
        element.querySelectorAll('canvas').forEach((canvas) => { canvas.style.visibility = 'hidden'; });
        element.classList.remove('is-pictured');
      });
      const still = await screenshot(jump.stage(id));
      await jump.stage(id).evaluate((element) => {
        element.querySelectorAll('canvas').forEach((canvas) => { canvas.style.visibility = ''; });
        element.classList.add('is-pictured');
      });
      // WebKit puts the canvas half a CSS pixel above the still it covers: one
      // device pixel here, which nobody sees and which alone differs by over 4%.
      const { boxes: [a, b], differs } = await compare(jump.page, still, live, browser.browserType().name() === 'webkit' ? 1 : 0);
      a.forEach((value, i) => assert.ok(Math.abs(value - b[i]) <= 2 * ratio, `${id} at ${width}: the object jumps from ${a} to ${b}`));
      assert.ok(differs < 0.04, `${id} at ${width}: ${(differs * 100).toFixed(1)}% of the picture changes`);
      // Let it run on and leave the screen, so that the next one is alone.
      await jump.page.evaluate(() => {
        window.__hold = false;
        for (const callback of window.__held.splice(0)) requestAnimationFrame(callback);
        scrollTo({ top: 0, behavior: 'instant' });
      });
      await expect(jump.stage(id)).toHaveAttribute('data-action', 'rest');
      await jump.page.evaluate(() => { window.__hold = true; });
    }
    await jump.done();
  }

  // Shadows are gone before the sides of every stage, waiting and finished.
  for (const width of [1440, 1024, 390]) {
    const run = await open(undefined, { viewport: { width, height: 900 } });
    for (const id of IDS) {
      await run.reach(id);
      await run.settled(id);
      await run.page.mouse.move(0, 0);
      const box = await run.stage(id).boundingBox();
      for (const state of ['finish', 'start']) {
        if (state === 'start') {
          await run.stage(id).evaluate((element) => {
            element.querySelectorAll('canvas').forEach((canvas) => { canvas.style.visibility = 'hidden'; });
            element.classList.remove('is-pictured');
            element.dataset.action = 'rest';
          });
        }
        const off = (await colours(run.page, run.stage(id), margins(box.width, box.height)))
          .filter((colour) => colour.some((value, i) => Math.abs(value - PAPER[i]) > 3));
        assert.equal(off.length, 0, `${id} at ${width}, ${state}: ${off.length} points by an edge are shaded, such as ${off[0]}`);
      }
      await run.stage(id).evaluate((element) => {
        element.querySelectorAll('canvas').forEach((canvas) => { canvas.style.visibility = ''; });
        element.classList.add('is-pictured');
        element.dataset.action = 'done';
      });
    }
    await run.done();
  }

  // As the canvas moves from room to room, no room is ever blank.
  const run = await open(undefined, { viewport: { width: 1440, height: 1800 } });
  await run.stage('answer').evaluate((element) => scrollTo({ top: element.getBoundingClientRect().top + scrollY - 300, behavior: 'instant' }));
  // Pictures still downloading are not a canvas moving.
  await expect.poll(() => run.page.locator('[data-room] [data-stage] img').evaluateAll((all) => all.every((img) => img.complete))).toBe(true);
  await run.page.evaluate(() => {
    window.__blank = [];
    const look = () => {
      for (const stage of document.querySelectorAll('[data-room] [data-stage]')) {
        const still = [...stage.querySelectorAll('img')].some((img) => img.complete && getComputedStyle(img).opacity === '1');
        const drawn = [...stage.querySelectorAll('canvas')].some((canvas) => getComputedStyle(canvas).visibility === 'visible');
        const box = stage.getBoundingClientRect();
        if (!still && !drawn && box.top < innerHeight && box.bottom > 0) window.__blank.push(stage.closest('[data-room]').dataset.room);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  for (const id of IDS) await run.settled(id);
  assert.deepEqual(await run.page.evaluate(() => [...new Set(window.__blank)]), [], 'every room always shows something');
  // A fine pointer on a finished room brings the canvas back to it.
  await run.stage('records').hover();
  await expect(run.stage('records')).toHaveAttribute('data-live', '');

  // Every connected system's strip is whole wherever nothing stands before it.
  await run.page.mouse.move(0, 0);
  await run.page.waitForTimeout(1500);
  const area = await run.stage('records').boundingBox();
  for (const { name, points } of stripPoints(area.width, area.height)) {
    assert.ok(points.length >= 8, `${name}: only ${points.length} points in view`);
    const pale = (await colours(run.page, run.stage('records'), points)).filter(([r, g, b]) => b > r + 25 && g > 130);
    assert.ok(pale.length >= points.length - 1, `${name}: ${pale.length} of ${points.length} points show the strip`);
  }

  // Under a fine pointer the object leans and the part beneath lifts, then both settle back.
  const over = async (x, y) => {
    await run.page.mouse.move(area.x + area.width * x, area.y + area.height * y);
    await run.page.waitForTimeout(600);
    return { tilt: Number(await run.stage('records').getAttribute('data-tilt')), raised: await run.stage('records').getAttribute('data-raised') };
  };
  let lifted = null;
  for (let y = 0.3; !lifted && y < 0.8; y += 0.05) {
    for (let x = 0.55; !lifted && x < 0.8; x += 0.05) {
      await run.page.mouse.move(area.x + area.width * x, area.y + area.height * y);
      await run.page.waitForTimeout(80);
      if (await run.stage('records').getAttribute('data-raised')) lifted = [x, y];
    }
  }
  assert.ok(lifted, 'a part lifts under the pointer');
  assert.ok((await over(...lifted)).tilt > 0.01, 'leans to the right');
  assert.ok((await over(0.05, 0.5)).tilt < -0.05, 'leans to the left');
  await run.page.mouse.move(0, 0);
  await expect(run.stage('records')).toHaveAttribute('data-raised', '');
  await expect(run.stage('records')).toHaveAttribute('data-tilt', /^-?0\.000$/);
  await run.done();

  // A device that draws few frames drops frames: the action still takes its own time.
  const slow = await open(slowDevice);
  await slow.reach('path');
  await expect(slow.stage('path')).toHaveClass(/is-drawn/, { timeout: 60000 });
  await slow.page.evaluate(() => {
    const host = document.querySelector('[data-room="path"] [data-stage]');
    window.__from = { at: performance.now(), frames: Number(host.dataset.frames) };
    new MutationObserver(() => { window.__to ??= { at: performance.now(), frames: Number(host.dataset.frames) }; })
      .observe(host, { attributeFilter: ['data-action'] });
  });
  await expect(slow.stage('path')).toHaveAttribute('data-action', 'done', { timeout: 60000 });
  const { from, to } = await slow.page.evaluate(() => ({ from: window.__from, to: window.__to }));
  const took = (to.at - from.at) / 1000, frames = to.frames - from.frames;
  assert.ok(frames <= 24, `the device was slow: ${frames} frames`);
  assert.ok(took < length(path) + 0.6, `a ${length(path)} s action took ${took.toFixed(1)} s`);
  await slow.done();
  return 'focus look: no jump, no blank beat, clear edges, strips, lean and lift, real time on a slow device';
}
