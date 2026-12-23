// The three watching a pointer: how far each has turned to it, eased frame by
// frame. The hero and the closing band share it.
import { Vector3, type Camera, type Object3D } from 'three';
import type { Pose } from './argument.ts';
import { ahead, follow, KINDS, PACE, READER, sight } from './gaze.ts';

/** Ease a value towards another; true while it moves. */
export function ease<K extends string>(held: Record<K, number>, part: K, to: number, rate: number, dt: number) {
  if (held[part] === to) return false;
  held[part] = Math.abs(to - held[part]) < 0.002 ? to : held[part] + (to - held[part]) * (1 - Math.exp(-rate * dt));
  return true;
}

export function watching(crew: Object3D, camera: Camera, reach?: Parameters<typeof follow>[2]) {
  const gazes = { finder: ahead(), writer: ahead(), checker: ahead() };
  const heads = KINDS.map((kind) => [kind, crew.getObjectByName(`${kind} head`)!] as const);
  const middle = new Vector3();

  /** Turn all three towards `at`, or back to their own poses; true while any moves. */
  function turn(at: { x: number; y: number } | 'reader' | null, posed: Pose, dt: number) {
    let moving = false;
    for (const [kind, head] of heads) {
      const gaze = gazes[kind];
      let towards = { turn: 0, nod: 0 };
      if (at) {
        const to = at === 'reader' ? READER : sight(at, head.getWorldPosition(middle).project(camera));
        towards = follow(to, posed[kind], reach);
        if (ease(gaze, 'yaw', to.yaw, 14, dt)) moving = true;
        if (ease(gaze, 'pitch', to.pitch, 14, dt)) moving = true;
      }
      if (ease(gaze, 'turn', towards.turn, PACE[kind], dt)) moving = true;
      if (ease(gaze, 'nod', towards.nod, PACE[kind], dt)) moving = true;
    }
    return moving;
  }

  return { gazes, turn };
}
