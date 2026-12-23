import { test } from 'node:test';
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import assert from 'node:assert/strict';
import { corners, overlaps, VIEW } from '../src/scripts/stage/formation.ts';
import { buildRoom } from '../src/scripts/focus/room-model.ts';
import { FILL, fit, roomFraming, shrink, solids } from '../src/scripts/focus/frame.ts';
import { length, poseAt, poseOf, sizeOf, visible } from '../src/scripts/objects/types.ts';
import { focusObjects } from '../src/content/focus-objects.ts';
import { pageObjects } from '../src/content/page-objects.ts';

for (const { id } of [...focusObjects, ...Object.values(pageObjects)]) {
  const { object } = await import(`../src/scripts/objects/${id}.ts`);
  // What can be seen before the action, and after it.
  const states = [
    ['start', object.pieces.filter((piece) => visible(piece, 0)), (piece) => piece.keys[0]],
    ['end', object.pieces.filter((piece) => visible(piece, length(object))), (piece) => piece.keys.at(-1)],
  ];

  test(`${id}: every pose is finite and every piece has a way to travel`, () => {
    assert.equal(new Set(object.pieces.map((piece) => piece.id)).size, object.pieces.length);
    for (const piece of object.pieces) {
      assert.ok(piece.keys.length >= 2, piece.id);
      for (const value of [...piece.size, ...piece.keys.flatMap((key) => Object.values(poseOf(key)))]) assert.ok(Number.isFinite(value), piece.id);
    }
  });

  for (const [state, pieces, key] of states) {
    test(`${id}: at the ${state} nothing overlaps and nothing is below the table`, () => {
      const problems = [];
      pieces.forEach((piece, i) => {
        const low = Math.min(...corners(poseOf(key(piece)), sizeOf(piece)).map((corner) => corner[1]));
        if (low < -1e-6) problems.push(`${piece.id} is ${(-low).toFixed(3)} below`);
        for (const other of pieces.slice(i + 1)) {
          if (overlaps(poseOf(key(piece)), poseOf(key(other)), sizeOf(piece), sizeOf(other))) problems.push(`${piece.id} overlaps ${other.id}`);
        }
      });
      assert.deepEqual(problems, []);
    });
  }

  test(`${id}: the action unfolds in about two seconds`, () => {
    assert.ok(length(object) >= 1.4 && length(object) <= 2, `${length(object)} s`);
  });

  test(`${id}: the action starts at the first pose and ends at the last`, () => {
    for (const piece of object.pieces) {
      assert.deepEqual(poseAt(object, piece, 0), poseOf(piece.keys[0]), piece.id);
      const end = poseAt(object, piece, length(object)), last = poseOf(piece.keys.at(-1));
      for (const part of Object.keys(last)) assert.ok(Math.abs(end[part] - last[part]) < 1e-9, `${piece.id} ${part}`);
    }
    assert.ok(object.pieces.some((piece) => JSON.stringify(piece.keys[0]) !== JSON.stringify(piece.keys.at(-1))), 'something moves');
  });
}

/** The room stages at 1440, 1024 and 390, and one upright tablet shape. */
const ROOMS = [[636, 314], [449, 260], [390, 176], [720, 314]];

/** The camera a room of this size holds, as the engine sets it up. */
function roomCamera({ framing, wide }, width, height) {
  const { azimuth: a, elevation: e } = VIEW;
  const camera = new PerspectiveCamera(VIEW.fov, width / height, 1, 120);
  camera.position.set(framing.x + Math.sin(a) * Math.cos(e) * framing.distance, framing.y + Math.sin(e) * framing.distance, framing.z + Math.cos(a) * Math.cos(e) * framing.distance);
  camera.lookAt(framing.x, framing.y, framing.z);
  fit(camera, wide, width, height);
  camera.updateMatrixWorld();
  return camera;
}

/** Where everything solid falls on the stage, in pixels from its top left. */
function falls(model, camera, width, height) {
  const at = solids(model.group).map((point) => point.project(camera));
  const xs = at.map((p) => ((p.x + 1) / 2) * width), ys = at.map((p) => ((1 - p.y) / 2) * height);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

// How wide each object is seen at 1440, as parts of its height (final-stage.md, section 7).
const SEEN = { answer: 393 / 251, stream: 559 / 251, signals: 494 / 251, records: 442 / 251, path: 491 / 251, phone: 240 / 251 };

for (const { id } of focusObjects) {
  const { object } = await import(`../src/scripts/objects/${id}.ts`);
  const model = buildRoom(object);
  const framed = roomFraming(model);
  const under = object.under ?? FILL.under, most = FILL.height - (under - FILL.under);

  test(`${id}: has the designed shape`, () => {
    const shape = framed.wide * FILL.width / most;
    assert.ok(Math.abs(shape / SEEN[id] - 1) < 0.03, `${shape.toFixed(3)} for ${SEEN[id].toFixed(3)}`);
  });

  test(`${id}: fills its box at both ends and never leaves its stage`, () => {
    for (const [width, height] of ROOMS) {
      const camera = roomCamera(framed, width, height);
      const ends = [0, model.seconds].map((at) => { model.set(at); return falls(model, camera, width, height); });
      const box = {
        left: Math.min(ends[0].left, ends[1].left), right: Math.max(ends[0].right, ends[1].right),
        top: Math.min(ends[0].top, ends[1].top), bottom: Math.max(ends[0].bottom, ends[1].bottom),
      };
      const size = `${width} by ${height}`;
      const high = box.bottom - box.top, across = box.right - box.left;
      assert.ok(high <= most * height + 0.5 && across <= FILL.width * width + 0.5, `${size}: ${across} by ${high}`);
      assert.ok(Math.max(high / (most * height), across / (FILL.width * width)) > 0.995, `${size}: one side is filled`);
      assert.ok(Math.abs((box.left + box.right) / 2 - width / 2) < 1, `${size}: centred`);
      // As the still does it: a picture scaled by `by`, 91% of the way down its box.
      const by = shrink(framed.wide, width, height), gap = (FILL.under * (1 - by) + under * by) * height;
      assert.ok(Math.abs(height - box.bottom - gap) < 1, `${size}: ${height - box.bottom} px above the slab`);
      for (let i = 0; i <= 60; i++) {
        model.set((i / 60) * model.seconds);
        const now = falls(model, camera, width, height);
        assert.ok(now.left >= 0 && now.top >= 0 && now.right <= width && now.bottom <= height, `${size} at step ${i}: ${JSON.stringify(now)}`);
      }
    }
  });
}

// Seen from the room's camera, the late file, its pole and flag stand beside the
// path and in front of neither the shop nor the parcel.
test('path: the late file covers nothing it arrives beside', async () => {
  const { object } = await import('../src/scripts/objects/path.ts');
  const model = buildRoom(object);
  const framed = roomFraming(model);
  model.set(length(object));
  model.group.updateMatrixWorld(true);
  const late = new Set(['late', 'pole', 'flag']);
  const beside = model.meshes.filter((mesh) => /^(fold-\d|store|awning|parcel|seal)$/.test(mesh.name));
  assert.equal(beside.length, 8);
  const ray = new Raycaster();
  const camera = roomCamera(framed, 636, 314);
  const covered = new Set();
  for (const mesh of beside) {
    const [w, h, d] = object.pieces.find((piece) => piece.id === mesh.name).size;
    // Points over the face that looks up or towards the viewer.
    for (let i = 0; i <= 20; i++) {
      for (let j = 0; j <= 10; j++) {
        const point = mesh.localToWorld(new Vector3((i / 20 - 0.5) * w * 0.96, (j / 10 - 0.5) * h * 0.96, d / 2)).project(camera);
        ray.setFromCamera(new Vector2(point.x, point.y), camera);
        const first = ray.intersectObject(model.group, true)[0]?.object;
        const piece = first && (first.parent === model.group ? first : first.parent);
        if (piece && late.has(piece.name)) covered.add(`${piece.name} covers ${mesh.name}`);
      }
    }
  }
  assert.deepEqual([...covered], []);
});

test('answer: the card is edge on when its tab appears, and filed with the cross to the front', async () => {
  const { object } = await import('../src/scripts/objects/answer.ts');
  const [card, tab] = object.pieces;
  const middle = poseAt(object, card, tab.from);
  // Edge on is a quarter turn from facing the camera.
  assert.ok(Math.abs(middle.ry + object.turn - VIEW.azimuth - Math.PI / 2) < 0.1, `${middle.ry}`);
  assert.equal(poseAt(object, card, length(object)).ry, Math.PI);
});

test('answer: the held card casts nothing on the table until it has left the slot', async () => {
  const { object } = await import('../src/scripts/objects/answer.ts');
  const model = buildRoom(object);
  const layers = (seconds) => {
    model.set(seconds);
    const masks = new Set();
    model.meshes[0].traverse((mesh) => masks.add(mesh.layers.mask));
    return [...masks];
  };
  assert.deepEqual(layers(0), [2], 'the card and all its marks are on layer 1 alone');
  assert.deepEqual(layers(object.pieces[0].held), [1]);
  assert.deepEqual(layers(model.seconds), [1]);
  assert.deepEqual(layers(0), [2], 'held again when played again');
  assert.ok(model.meshes.slice(1).every((mesh) => mesh.layers.mask === 1), 'nothing else moves layer');
});

test('signals: the folder never moves and each line is drawn after its card lands', async () => {
  const { object } = await import('../src/scripts/objects/signals.ts');
  for (const piece of object.pieces.filter((piece) => /^(back|cut|spine|cover)$/.test(piece.id))) {
    assert.deepEqual(poseAt(object, piece, 0.9), poseAt(object, piece, 0), piece.id);
  }
  for (let n = 0; n < 4; n++) {
    const card = object.pieces.find((piece) => piece.id === `signal-${n}`), line = object.pieces.find((piece) => piece.id === `line-${n}`);
    assert.ok(Math.abs(line.from - (card.delay + 0.8 * object.seconds)) < 1e-9, line.id);
    assert.equal(line.seconds, 0.35);
    assert.equal(poseAt(object, line, length(object)).rz, 0, 'level at the end');
  }
});
