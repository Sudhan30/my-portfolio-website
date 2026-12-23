// Shared geometry of the paper scenes: the resting view, overlaps and framing.
// This module is pure (no three.js), so it can be unit tested.

export const CARD = { width: 2, height: 1.25, depth: 0.14 } as const;

/** The resting view: a three quarter look down on the table through a long lens. */
export const VIEW = { azimuth: 0.47, elevation: 0.5, fov: 24 } as const;

export interface Pose {
  x: number; y: number; z: number;
  rx: number; ry: number; rz: number;
  scale: number;
  /** Which printed face the card shows. */
  tile: number;
}

type Vec = [number, number, number];

/** Rotation columns for Euler order YXZ: turn, then tilt, then spin in the card's own plane. */
function axes({ rx, ry, rz }: Pose): [Vec, Vec, Vec] {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return [
    [c * e + d * f * b, a * f, c * f * b - d * e],
    [d * e * b - c * f, a * e, d * f + c * e * b],
    [a * d, -b, a * c],
  ];
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export interface Size { width: number; height: number; depth: number }

/** Separating axis test for two slabs, cards unless sizes are given. */
export function overlaps(p: Pose, q: Pose, sp: Size = CARD, sq: Size = CARD): boolean {
  const between: Vec = [q.x - p.x, q.y - p.y, q.z - p.z];
  const reach = (Math.hypot(sp.width, sp.height, sp.depth) * p.scale + Math.hypot(sq.width, sq.height, sq.depth) * q.scale) / 2;
  if (dot(between, between) > reach * reach) return false;
  const half = (size: Size, s: number): Vec => [(size.width * s) / 2, (size.height * s) / 2, (size.depth * s) / 2];
  const a = axes(p), b = axes(q), ha = half(sp, p.scale), hb = half(sq, q.scale);
  const candidates = [...a, ...b, ...a.flatMap((u) => b.map((v) => cross(u, v)))];
  return candidates.every((axis) => {
    if (dot(axis, axis) < 1e-8) return true;
    const radius = (box: Vec[], size: Vec) => box.reduce((sum, u, i) => sum + Math.abs(dot(u, axis)) * size[i]!, 0);
    return Math.abs(dot(between, axis)) < radius(a, ha) + radius(b, hb) - 1e-6;
  });
}

export function corners(pose: Pose, size: Size = CARD): Vec[] {
  const [right, up, out] = axes(pose);
  const half = [size.width, size.height, size.depth].map((side) => (side * pose.scale) / 2);
  return [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k): Vec => [0, 1, 2].map((n) =>
    [pose.x, pose.y, pose.z][n]! + i * half[0]! * right[n]! + j * half[1]! * up[n]! + k * half[2]! * out[n]!) as Vec)));
}

/** The camera's right, up and backward directions at the resting view. */
function basis(): [Vec, Vec, Vec] {
  const { azimuth: a, elevation: e } = VIEW;
  return [
    [Math.cos(a), 0, -Math.sin(a)],
    [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)],
    [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)],
  ];
}

export interface Framing { x: number; y: number; z: number; distance: number }

/** The closest camera that holds every point; a wide frame only needs its height and width checked against `aspect`. */
export function framePoints(points: readonly Vec[], margin = 1.12, aspect = 1): Framing {
  const [r, u, v] = basis();
  const seen = points.map((p) => [dot(p, r), dot(p, u), dot(p, v)] as Vec);
  const middle = [0, 1, 2].map((n) => (Math.min(...seen.map((p) => p[n]!)) + Math.max(...seen.map((p) => p[n]!))) / 2) as Vec;
  const spread = Math.tan((VIEW.fov * Math.PI) / 360);
  const distance = Math.max(...seen.map((p) => (Math.max(Math.abs(p[0] - middle[0]) / aspect, Math.abs(p[1] - middle[1])) * margin) / spread + p[2] - middle[2]));
  const at = [0, 1, 2].map((n) => r[n]! * middle[0] + u[n]! * middle[1] + v[n]! * middle[2]);
  return { x: at[0]!, y: at[1]!, z: at[2]!, distance };
}
