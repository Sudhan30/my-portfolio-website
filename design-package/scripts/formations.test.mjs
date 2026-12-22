import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overlaps, settle } from '../src/scripts/stage/formation.ts';
import { faces, formations, makeCast, ORANGE } from '../src/scripts/hero/formations.ts';

for (const [count, compact] of [[96, false], [90, true]]) {
  const cast = makeCast(count);
  const arrange = formations(compact);

  test(`cast of ${count}: exact count and exactly one orange card`, () => {
    assert.equal(cast.length, count);
    assert.equal(cast.filter((card) => card.tone === 'orange').length, 1);
    assert.equal(cast[ORANGE].tone, 'orange');
  });

  for (const state of ['records', 'matched', 'answer']) {
    test(`${state} (${count} cards): every card has a finite pose and a real face`, () => {
      const poses = arrange[state](cast);
      assert.equal(poses.length, count);
      for (let i = 0; i < count; i++) {
        assert.ok(poses[i], `card ${i} has a pose`);
        for (const [key, value] of Object.entries(poses[i])) assert.ok(Number.isFinite(value), `card ${i} ${key}`);
        assert.ok(faces[poses[i].tile], `card ${i} face`);
      }
    });

    test(`${state} (${count} cards): no two cards pass through each other`, () => {
      const poses = arrange[state](cast);
      const clashes = [];
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) if (overlaps(poses[i], poses[j])) clashes.push(`${i}/${j}`);
      }
      assert.deepEqual(clashes, []);
    });
  }
}

test('the overlap check can tell touching from apart', () => {
  const at = (x, z) => ({ x, y: 0, z, rx: 0, ry: 0, rz: 0, scale: 1, fade: 0, tile: 0 });
  assert.equal(overlaps(at(0, 0), at(1, 0)), true);
  assert.equal(overlaps(at(0, 0), at(0, 0.1)), false);
  assert.equal(overlaps(at(0, 0), at(2.1, 0)), false);
});

test('the spring settles without overshoot', () => {
  let last = 0;
  for (let t = 0; t <= 1.2; t += 0.02) {
    const p = settle(t);
    assert.ok(p >= last && p <= 1);
    last = p;
  }
  assert.equal(settle(0.8), 1);
});
