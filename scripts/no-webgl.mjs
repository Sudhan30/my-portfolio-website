import assert from 'node:assert/strict';

/**
 * What a part answers when the engine has no WebGL and it could try only the
 * fallbacks. On a developer's machine that is a pass. Under CI it is a failure:
 * an image that lost WebGL would otherwise pass with no 3D tested.
 */
export function fallbacksOnly(part) {
  const said = `${part} fallbacks only: this engine has no WebGL here`;
  assert.ok(!process.env.CI, said);
  return said;
}
