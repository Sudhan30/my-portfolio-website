// How the Engineering focus stage looks and moves: no blank beat between
// objects, real time on a slow device, lean and lift under a pointer, whole
// strips, and shadows that end inside the stage.
import assert from 'node:assert/strict';
import { expect } from '../design-package/node_modules/@playwright/test/index.mjs';
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from '../design-package/node_modules/three/build/three.module.js';
import { focusObjects } from '../design-package/src/content/focus-objects.ts';
import { build, framing } from '../design-package/src/scripts/focus/model.ts';
import { VIEW } from '../design-package/src/scripts/stage/formation.ts';
import { object as records } from '../design-package/src/scripts/objects/records.ts';
import { object as path } from '../design-package/src/scripts/objects/path.ts';
import { length } from '../design-package/src/scripts/objects/types.ts';

/** Every frame arrives late, as on a device that can barely keep up. */
const slowDevice = () => {
  const real = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => setTimeout(() => real(callback), 140);
  window.cancelAnimationFrame = clearTimeout;
};

/** The camera the stage holds once an object has acted. */
function endCamera(object, aspect) {
  const rest = framing(object, aspect, 0), end = framing(object, aspect, length(object));
  const distance = Math.max(rest.distance * 0.84, Math.min(rest.distance * 1.04, end.distance));
  const camera = new PerspectiveCamera(VIEW.fov, aspect, 1, 120);
  const { azimuth: a, elevation: e } = VIEW;
  camera.position.set(end.x + Math.sin(a) * Math.cos(e) * distance, end.y + Math.sin(e) * distance, end.z + Math.cos(a) * Math.cos(e) * distance);
  camera.lookAt(end.x, end.y, end.z);
  camera.updateMatrixWorld();
  return camera;
}

/** Points along each strip's upper face where nothing stands in front of it, on screen. */
function stripPoints(aspect) {
  const model = build(records);
  model.set(length(records));
  model.group.updateMatrixWorld(true);
  const camera = endCamera(records, aspect);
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
  const shot = (await element.screenshot()).toString('base64');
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

export async function checkLook(browser, base, trackCspViolations) {
  const open = async (init, options = {}) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(trackCspViolations);
    if (init) await page.addInitScript(init);
    await page.goto(base);
    await page.locator('#focus').evaluate((section) => scrollTo({ top: section.offsetTop, behavior: 'instant' }));
    const view = page.locator('[data-focus-view]');
    const stage = view.locator('[data-stage]');
    await expect(view).toHaveClass(/is-live/, { timeout: 30000 });
    const choose = (index) => page.locator(`[data-focus-panel="${index}"] h3 button`).evaluate((button) => button.click());
    const unfolded = async (index) => {
      await expect(stage).toHaveAttribute('data-object', focusObjects[index].id, { timeout: 30000 });
      await expect(stage).toHaveAttribute('data-action', 'done', { timeout: 30000 });
      await expect(stage).toHaveAttribute('data-idle', 'true', { timeout: 30000 });
    };
    const done = async () => {
      assert.deepEqual(await page.evaluate(() => window.__cspViolations), []);
      assert.deepEqual(errors, []);
      await context.close();
    };
    return { page, stage, choose, unfolded, done };
  };

  const run = await open();
  await run.unfolded(0);

  // One object fades in over the last: at no moment is the stage faint.
  await run.page.evaluate(() => {
    const host = document.querySelector('[data-focus-view] [data-stage]');
    window.__seen = { least: 1, copies: 0, samples: 0 };
    const sample = () => {
      const canvases = [...host.querySelectorAll('canvas')];
      window.__seen.least = Math.min(window.__seen.least, Math.max(...canvases.map((canvas) => Number(getComputedStyle(canvas).opacity))));
      window.__seen.copies = Math.max(window.__seen.copies, canvases.length - 1);
      if (++window.__seen.samples < 90) requestAnimationFrame(sample);
    };
    sample();
  });
  await run.choose(1);
  await run.unfolded(1);
  await expect.poll(() => run.page.evaluate(() => window.__seen.samples), { timeout: 30000 }).toBe(90);
  const seen = await run.page.evaluate(() => window.__seen);
  assert.equal(seen.copies, 1, 'the last picture fades out over the next');
  assert.ok(seen.least > 0.45, `the stage falls to ${seen.least}`);
  await expect(run.stage.locator('canvas')).toHaveCount(1);

  // Shadows are gone before the sides of the stage, for every object.
  const paper = [237, 243, 252];
  for (const [index, object] of focusObjects.entries()) {
    await run.choose(index);
    await run.unfolded(index);
    await run.page.mouse.move(0, 0);
    const box = await run.stage.boundingBox();
    const sides = await colours(run.page, run.stage, edges(box.width, box.height));
    const off = sides.filter((colour) => colour.some((value, i) => Math.abs(value - paper[i]) > 2));
    assert.equal(off.length, 0, `${object.id}: ${off.length} edge points are shaded, such as ${off[0]}`);
  }

  // Every connected system's strip is whole wherever nothing stands before it.
  const index = focusObjects.findIndex((object) => object.id === 'records');
  await run.choose(index);
  await run.unfolded(index);
  await run.page.waitForTimeout(1500);
  const area = await run.stage.boundingBox();
  for (const { name, points } of stripPoints(area.width / area.height)) {
    assert.ok(points.length >= 8, `${name}: only ${points.length} points in view`);
    const pale = (await colours(run.page, run.stage, points)).filter(([r, g, b]) => b > r + 25 && g > 130);
    assert.ok(pale.length >= points.length - 1, `${name}: ${pale.length} of ${points.length} points show the strip`);
  }

  // Under a fine pointer the object leans and the part beneath lifts, then both settle back.
  const over = async (x, y) => {
    await run.page.mouse.move(area.x + area.width * x, area.y + area.height * y);
    await run.page.waitForTimeout(500);
    return { tilt: Number(await run.stage.getAttribute('data-tilt')), raised: await run.stage.getAttribute('data-raised') };
  };
  let lifted = null;
  for (let y = 0.4; !lifted && y < 0.75; y += 0.05) {
    for (let x = 0.55; !lifted && x < 0.85; x += 0.05) {
      await run.page.mouse.move(area.x + area.width * x, area.y + area.height * y);
      await run.page.waitForTimeout(80);
      if (await run.stage.getAttribute('data-raised')) lifted = [x, y];
    }
  }
  assert.ok(lifted, 'a part lifts under the pointer');
  assert.ok((await over(...lifted)).tilt > 0.02, 'leans to the right');
  assert.ok((await over(0.05, 0.5)).tilt < -0.05, 'leans to the left');
  await run.page.mouse.move(0, 0);
  await expect(run.stage).toHaveAttribute('data-raised', '');
  await expect(run.stage).toHaveAttribute('data-tilt', /^-?0\.000$/);
  await run.done();

  // A device that draws few frames drops frames: the action still takes its own time.
  const slow = await open(slowDevice);
  const last = focusObjects.findIndex((object) => object.id === 'path');
  await slow.choose(last);
  await expect(slow.stage).toHaveAttribute('data-object', 'path', { timeout: 30000 });
  await slow.page.evaluate(() => {
    const host = document.querySelector('[data-focus-view] [data-stage]');
    window.__times = {};
    const note = () => {
      window.__times[host.dataset.action] ??= { at: performance.now(), frames: Number(host.dataset.frames) };
    };
    note();
    new MutationObserver(note).observe(host, { attributeFilter: ['data-action'] });
  });
  await slow.unfolded(last);
  const { playing, done } = await slow.page.evaluate(() => window.__times);
  const took = (done.at - playing.at) / 1000, frames = done.frames - playing.frames;
  assert.ok(frames <= 20, `the device was slow: ${frames} frames`);
  assert.ok(took < length(path) + 0.6, `a ${length(path)} s action took ${took.toFixed(1)} s`);
  await slow.done();
  return 'focus look: cross fade, edge, strips, lean and lift, real time on a slow device';
}
