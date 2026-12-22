import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corners, frame, overlaps, screenBox, settle, VIEW } from '../src/scripts/stage/formation.ts';
import { faces, formations, makeCast, NAMED, ORANGE } from '../src/scripts/hero/formations.ts';

for (const [compact, count] of [[false, 44], [true, 30]]) {
  const cast = makeCast(compact);
  const arrange = formations(compact);

  test(`cast of ${count}: exact count, one orange card, Northwind in blue`, () => {
    assert.equal(cast.length, count);
    assert.equal(cast.filter((card) => card.tone === 'orange').length, 1);
    assert.equal(cast[ORANGE].tone, 'orange');
    for (const card of cast) assert.equal(card.company === 'northwind', ['blue', 'pale', 'orange'].includes(card.tone));
  });

  for (const state of ['records', 'matched', 'answer']) {
    test(`${state} (${count} cards): finite poses, real faces, nothing under the table`, () => {
      const poses = arrange[state](cast);
      assert.equal(poses.length, count);
      for (let i = 0; i < count; i++) {
        assert.ok(poses[i], `card ${i} has a pose`);
        for (const [key, value] of Object.entries(poses[i])) assert.ok(Number.isFinite(value), `card ${i} ${key}`);
        assert.ok(faces[poses[i].tile], `card ${i} face`);
        assert.ok(Math.min(...corners(poses[i]).map((point) => point[1])) >= -0.001, `card ${i} is above the table`);
      }
      const view = frame(poses);
      assert.ok(Object.values(view).every(Number.isFinite) && view.distance > 5);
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

  test(`records (${count} cards): no named card is hidden, and the orange card shows its back`, () => {
    const poses = arrange.records(cast);
    const boxes = poses.map(screenBox);
    const hidden = [];
    for (let named = 1; named < NAMED; named++) {
      for (let other = 0; other < count; other++) {
        const a = boxes[named], b = boxes[other];
        if (other === named || b.near <= a.near) continue;
        if (b.left < a.right && b.right > a.left && b.bottom < a.top && b.top > a.bottom) hidden.push(`${named} by ${other}`);
      }
    }
    assert.deepEqual(hidden, []);
    const { rx, ry } = poses[ORANGE];
    const facing = Math.cos(rx) * Math.cos(ry - VIEW.azimuth) * Math.cos(VIEW.elevation) - Math.sin(rx) * Math.sin(VIEW.elevation);
    assert.ok(facing < 0);
  });
}

test('on a phone no card with words on it is covered', () => {
  const cast = makeCast(true);
  const arrange = formations(true);
  for (const [state, named] of [['matched', [1, 2, 3, 4, 5]], ['answer', [ORANGE, 1, 2, 3, 4, 5]]]) {
    const boxes = arrange[state](cast).map(screenBox);
    const covered = [];
    for (const index of named) {
      for (let other = 0; other < cast.length; other++) {
        const a = boxes[index], b = boxes[other];
        if (other === index || b.near <= a.near) continue;
        if (b.left < a.right && b.right > a.left && b.bottom < a.top && b.top > a.bottom) covered.push(`${index} by ${other}`);
      }
    }
    assert.deepEqual(covered, [], state);
  }
});

test('the overlap check can tell touching from apart', () => {
  const at = (x, z) => ({ x, y: 0, z, rx: 0, ry: 0, rz: 0, scale: 1, tile: 0 });
  assert.equal(overlaps(at(0, 0), at(1, 0)), true);
  assert.equal(overlaps(at(0, 0), at(0, 0.17)), false);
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
