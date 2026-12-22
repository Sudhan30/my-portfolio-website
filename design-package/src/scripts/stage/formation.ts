// A formation arranges one cast of cards. This module is pure (no three.js), so
// every arrangement can be unit tested.

export const CARD = { width: 2, height: 1.25, depth: 0.06 } as const;

export interface Pose {
  x: number; y: number; z: number;
  rx: number; ry: number; rz: number;
  scale: number;
  /** 0 is solid; towards 1 the card dissolves into the page colour. */
  fade: number;
  /** Which printed face the card shows. */
  tile: number;
}

/** Target pose for every card, in cast order. */
export type Formation<Card> = (cast: readonly Card[]) => Pose[];

type Vec = [number, number, number];

/** Rotation columns for Euler order XYZ, the three.js default. */
function axes({ rx, ry, rz }: Pose): [Vec, Vec, Vec] {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return [
    [c * e, a * f + b * e * d, b * f - a * e * d],
    [-c * f, a * e - b * f * d, b * e + a * f * d],
    [d, -b * c, a * c],
  ];
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Separating axis test for two card slabs. */
export function overlaps(p: Pose, q: Pose): boolean {
  const between: Vec = [q.x - p.x, q.y - p.y, q.z - p.z];
  const reach = (Math.hypot(CARD.width, CARD.height, CARD.depth) / 2) * (p.scale + q.scale);
  if (dot(between, between) > reach * reach) return false;
  const half = (s: number): Vec => [(CARD.width * s) / 2, (CARD.height * s) / 2, (CARD.depth * s) / 2];
  const a = axes(p), b = axes(q), ha = half(p.scale), hb = half(q.scale);
  const candidates = [...a, ...b, ...a.flatMap((u) => b.map((v) => cross(u, v)))];
  return candidates.every((axis) => {
    if (dot(axis, axis) < 1e-8) return true;
    const radius = (box: Vec[], size: Vec) => box.reduce((sum, u, i) => sum + Math.abs(dot(u, axis)) * size[i]!, 0);
    return Math.abs(dot(between, axis)) < radius(a, ha) + radius(b, hb) - 1e-6;
  });
}

/** Deterministic pseudo random numbers, so every visit sees the same arrangement. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Critically damped progress from 0 to 1: springs in without overshoot. */
export function settle(seconds: number): number {
  if (seconds <= 0) return 0;
  const t = seconds * 10;
  const p = 1 - (1 + t) * Math.exp(-t);
  return p > 0.995 ? 1 : p;
}

export function mix(a: Pose, b: Pose, p: number): Pose {
  const at = (from: number, to: number) => from + (to - from) * p;
  return {
    x: at(a.x, b.x), y: at(a.y, b.y), z: at(a.z, b.z),
    rx: at(a.rx, b.rx), ry: at(a.ry, b.ry), rz: at(a.rz, b.rz),
    scale: at(a.scale, b.scale), fade: at(a.fade, b.fade),
    tile: p < 0.4 ? a.tile : b.tile,
  };
}
