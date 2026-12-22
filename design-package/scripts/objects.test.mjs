import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corners, overlaps } from '../src/scripts/stage/formation.ts';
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
