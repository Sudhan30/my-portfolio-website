import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overlaps } from '../src/scripts/stage/formation.ts';

test('the overlap check can tell touching from apart', () => {
  const at = (x, z) => ({ x, y: 0, z, rx: 0, ry: 0, rz: 0, scale: 1, tile: 0 });
  assert.equal(overlaps(at(0, 0), at(1, 0)), true);
  assert.equal(overlaps(at(0, 0), at(0, 0.17)), false);
  assert.equal(overlaps(at(0, 0), at(2.1, 0)), false);
});
