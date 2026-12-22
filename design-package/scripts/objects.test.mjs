import { test } from 'node:test';
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import assert from 'node:assert/strict';
import { corners, overlaps, VIEW } from '../src/scripts/stage/formation.ts';
import { build, framing } from '../src/scripts/focus/model.ts';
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

// Seen from the resting camera, the late file, its pole and flag stand beside the
// path and in front of neither the shop nor the parcel.
test('path: the late file covers nothing it arrives beside', async () => {
  const { object } = await import('../src/scripts/objects/path.ts');
  const model = build(object);
  model.set(length(object));
  model.group.updateMatrixWorld(true);
  const late = new Set(['late', 'pole', 'flag']);
  const beside = model.meshes.filter((mesh) => /^(fold-\d|store|awning|parcel|seal)$/.test(mesh.name));
  assert.equal(beside.length, 8);
  const ray = new Raycaster();
  const { azimuth: a, elevation: e } = VIEW;
  // The stage's shapes, wide screens to narrow, framed at rest and after the action.
  for (const aspect of [1.25, 1.35, 1.75]) {
    for (const at of [0, length(object)]) {
      const view = framing(object, aspect, at);
      const camera = new PerspectiveCamera(VIEW.fov, aspect, 1, 120);
      camera.position.set(view.x + Math.sin(a) * Math.cos(e) * view.distance, view.y + Math.sin(e) * view.distance, view.z + Math.cos(a) * Math.cos(e) * view.distance);
      camera.lookAt(view.x, view.y, view.z);
      camera.updateMatrixWorld();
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
      assert.deepEqual([...covered], [], `aspect ${aspect} at ${at} s`);
    }
  }
});
