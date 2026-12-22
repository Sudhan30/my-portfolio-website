// What a paper object does under a fine pointer: it leans a few degrees towards
// it and the part beneath lifts a little.
import { Raycaster, Vector2 } from 'three';
import type { createStage } from '../stage/stage.ts';
import type { build } from './model.ts';

export type At = { x: number; y: number };
type Model = ReturnType<typeof build>;

export function pointing(host: HTMLElement, current: () => { model: Model; turn: number } | null, stage: () => ReturnType<typeof createStage>) {
  const ray = new Raycaster();
  const point = new Vector2();
  const tilt = { x: 0, y: 0, toX: 0, toY: 0 };
  let hovered = -1;

  /** Which piece is under a point of the stage, or -1. */
  function under(at: At) {
    const now = current();
    if (!now) return -1;
    ray.setFromCamera(point.set(at.x, at.y), stage().camera);
    for (const { object: hit } of ray.intersectObject(now.model.group, true)) {
      const mesh = hit.parent === now.model.group ? hit : hit.parent!;
      if (mesh.visible) return now.model.meshes.indexOf(mesh as Model['meshes'][number]);
    }
    return -1;
  }

  return {
    under,
    move(at: At | null) {
      tilt.toY = at ? at.x * 0.12 : 0;
      tilt.toX = at ? -at.y * 0.035 : 0;
      hovered = at ? under(at) : -1;
    },
    /** Raise a piece without a pointer, as when its link has the focus. */
    pick(index: number) { hovered = index; },
    reset() {
      tilt.x = tilt.y = tilt.toX = tilt.toY = 0;
      hovered = -1;
    },
    /** True while anything is still easing. Nothing is raised while `acting`. */
    update(dt: number, acting: boolean) {
      const now = current();
      if (!now) return false;
      let moving = false;
      const ease = 1 - Math.exp(-8 * dt);
      for (const axis of ['x', 'y'] as const) {
        const to = axis === 'x' ? tilt.toX : tilt.toY;
        if (tilt[axis] === to) continue;
        tilt[axis] = Math.abs(to - tilt[axis]) < 0.001 ? to : tilt[axis] + (to - tilt[axis]) * ease;
        moving = true;
      }
      now.model.group.rotation.set(tilt.x, now.turn + tilt.y, 0);
      if (now.model.lift(acting ? -1 : hovered, dt)) moving = true;
      // Where the lean and the raised part have got to, for the tests.
      host.dataset.tilt = tilt.y.toFixed(3);
      host.dataset.raised = now.model.raised().join(' ');
      return moving;
    },
  };
}
