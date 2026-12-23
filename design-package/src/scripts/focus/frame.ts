// How a room frames its object. One camera holds the first and the last frame.
// A narrow stage shows the very same picture smaller, so that one still, fitted
// by its box, matches the live object at every size.
import { Mesh, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import { VIEW, type Framing } from '../stage/formation.ts';

/** The most of its stage an object fills, and the room under its lowest point, as parts of the stage. */
export const FILL = { width: 0.88, height: 0.8, under: 0.09 } as const;

/** The lens, as picture heights per unit of the tangent. */
const LENS = 1 / (2 * Math.tan((VIEW.fov * Math.PI) / 360));

const { azimuth: a, elevation: e } = VIEW;
const RIGHT = new Vector3(Math.cos(a), 0, -Math.sin(a));
const UP = new Vector3(-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e));
const BACK = new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));

/** Every corner of everything that can be seen. */
export function solids(group: Object3D) {
  group.updateMatrixWorld(true);
  const points: Vector3[] = [];
  group.traverseVisible((object) => {
    if (!(object instanceof Mesh)) return;
    const at = object.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) points.push(new Vector3().fromBufferAttribute(at, i).applyMatrix4(object.matrixWorld));
  });
  return points;
}

/** Where `low` and `high` cross zero, for a function that falls. */
function root(fall: (at: number) => number, low: number, high: number) {
  for (let i = 0; i < 48; i++) {
    const middle = (low + high) / 2;
    if (fall(middle) > 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export interface RoomFraming {
  framing: Framing;
  /** The narrowest stage, as width over height, that shows the object at its full size. */
  wide: number;
}

export function roomFraming(model: { group: Object3D; set(seconds: number): void; seconds: number; under?: number }): RoomFraming {
  // Room made under an object comes out of its height, so the top stays put.
  const under = model.under ?? FILL.under, height = FILL.height - (under - FILL.under);
  const points = [0, model.seconds].flatMap((at) => {
    model.set(at);
    return solids(model.group);
  });
  model.set(0);
  const seen = points.map((point) => [point.dot(RIGHT), point.dot(UP), point.dot(BACK)] as const);
  const across = seen.map((p) => p[0]), back = seen.map((p) => p[2]);
  const middle = (Math.min(...back) + Math.max(...back)) / 2;
  const floor = 0.5 - under;
  const depth = (p: (typeof seen)[number], distance: number) => distance - (p[2] - middle);
  /** The height the camera aims at, which stands the lowest point on its line. */
  const lift = (distance: number) => Math.min(...seen.map((p) => p[1] + (floor * depth(p, distance)) / LENS));
  const distance = root((d) => {
    const up = lift(d);
    return Math.max(...seen.map((p) => (LENS * (p[1] - up)) / depth(p, d))) + floor - height;
  }, Math.max(...back) - middle + 1, 200);
  const up = lift(distance);
  const spread = (side: number) => seen.map((p) => (LENS * (p[0] - side)) / depth(p, distance));
  const side = root((at) => {
    const xs = spread(at);
    return Math.max(...xs) + Math.min(...xs);
  }, Math.min(...across), Math.max(...across));
  const xs = spread(side);
  const target = new Vector3().addScaledVector(RIGHT, side).addScaledVector(UP, up).addScaledVector(BACK, middle);
  return { framing: { x: target.x, y: target.y, z: target.z, distance }, wide: (Math.max(...xs) - Math.min(...xs)) / FILL.width };
}

/** How much smaller than its full size a stage of this shape shows the object. */
export const shrink = (wide: number, width: number, height: number) => Math.min(1, width / height / wide);

/** Fit the camera to a stage: a narrow one zooms out, and the object stays on its line. */
export function fit(camera: PerspectiveCamera, wide: number, width: number, height: number) {
  const by = shrink(wide, width, height);
  camera.zoom = by;
  camera.setViewOffset(width, height, 0, -(0.5 - FILL.under) * (1 - by) * height, width, height);
}
