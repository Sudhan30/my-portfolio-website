// Revenue attribution: a folded paper path from a partner's storefront past a
// visit marker to an order parcel. A marker travels it, the orange seal lands on
// the parcel, and a late file arrives with its flag.
import { VIEW } from '../stage/formation.ts';
import { FLAT, type At, type PaperObject, type Piece } from './types.ts';

// Laid out as seen: `u` runs across the view and `w` comes towards the viewer.
const COS = Math.cos(VIEW.azimuth), SIN = Math.sin(VIEW.azimuth);
const at = (u: number, w: number, y: number, more: Partial<At> = {}): At =>
  ({ x: u * COS + w * SIN, y, z: w * COS - u * SIN, ry: VIEW.azimuth, ...more });
const still = (id: string, ink: Piece['ink'], size: Piece['size'], place: At, more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [place, place], ...more });

/** The corners of the folds, from the shop round to the parcel. */
const TURNS: [number, number][] = [[-1.78, -1.1], [-0.45, -0.7], [-0.65, 0.45], [0.65, 0.55], [1.0, 1.65]];

// Folds alternate in height, so each lies over the one before.
const fold = (n: number): Piece => {
  const a = at(...TURNS[n]!, 0), b = at(...TURNS[n + 1]!, 0);
  const place = { x: (a.x + b.x) / 2, y: 0.043 + (n % 2) * 0.064, z: (a.z + b.z) / 2, rx: FLAT, ry: Math.atan2(a.z - b.z, b.x - a.x) };
  return still(`fold-${n}`, 'pale', [Math.hypot(b.x - a.x, b.z - a.z) + 0.2, 0.74, 0.06], place, { radius: 0.05 });
};

const DOT = 0.5;
const marker: Piece = {
  id: 'marker', ink: 'blue', size: [DOT, DOT, DOT], shape: 'drum', seconds: 1.05, light: true,
  keys: TURNS.map(([u, w]) => at(u * 0.98, w, 0.15 + DOT / 2)),
  marks: [{ x: 0, y: 0, w: 0.2, h: 0.2, ink: 'warm', round: true }],
};

const BOX = 1.2;
const PARCEL = { u: 2.15, w: 1.65 };
const seal: Piece = {
  id: 'seal', ink: 'orange', size: [0.9, 0.9, 0.16], shape: 'drum', from: 0.95, delay: 0.95, seconds: 0.4, light: true,
  keys: [at(PARCEL.u, PARCEL.w, BOX + 1.3, { rx: FLAT }), at(PARCEL.u, PARCEL.w, BOX + 0.083, { rx: FLAT })],
  marks: [{ x: 0, y: 0, w: 0.36, h: 0.36, ink: 'warm', round: true }],
};

// The file that was late: it drops into its place, its flag standing.
const FILE = { u: -2.3, w: 1.6 };
/** How far above its place it appears. From the side, the room would cut it. */
const DROP = 0.9;
const late = (id: string, ink: Piece['ink'], size: Piece['size'], du: number, dw: number, y: number, more: Partial<Piece> = {}): Piece => ({
  id, ink, size, from: 1.2, delay: 1.2, seconds: 0.55, light: true,
  keys: [at(FILE.u + du, FILE.w + dw, y + DROP, { rx: more.radius === 0.08 ? FLAT : 0 }), at(FILE.u + du, FILE.w + dw, y, { rx: more.radius === 0.08 ? FLAT : 0 })],
  ...more,
});

const part = (name: string, piece: Piece): Piece => ({ ...piece, part: name });

export const object: PaperObject = {
  turn: 0,
  margin: 1.04,
  seconds: 1,
  pieces: [
    ...[0, 1, 2, 3].map(fold),
    // The partner's storefront and its awning.
    part('shop', still('store', 'warm', [1.7, 1.6, 0.9], at(-1.7, -1.95, 0.801), {
      radius: 0.06,
      marks: [{ x: -0.35, y: -0.35, w: 0.48, h: 0.86, ink: 'blue' }, { x: 0.38, y: -0.2, w: 0.56, h: 0.46, ink: 'pale' }],
    })),
    part('shop', still('awning', 'blue', [1.95, 0.66, 0.12], at(-1.7, -1.25, 1.62, { rx: -1.15 }), { radius: 0.08 })),
    // The visit marker.
    part('visit', still('stake', 'blue', [0.12, 1.3, 0.12], at(0.45, -0.4, 0.65))),
    part('visit', still('pin', 'blue', [0.78, 0.78, 0.2], at(0.45, -0.4, 1.692), { shape: 'drum', marks: [{ x: 0, y: 0, w: 0.3, h: 0.3, ink: 'warm', round: true }] })),
    marker,
    part('order', still('parcel', 'mist', [1.5, BOX, 1.3], at(PARCEL.u, PARCEL.w, BOX / 2 + 0.001), {
      radius: 0.06, marks: [{ x: 0, y: 0, w: 0.26, h: BOX - 0.08, ink: 'blue' }],
    })),
    part('order', seal),
    late('late', 'warm', [1.45, 1, 0.1], 0, 0, 0.052, {
      radius: 0.08, marks: [{ x: -0.1, y: 0.14, w: 0.72, h: 0.13, ink: 'blue' }, { x: -0.22, y: -0.16, w: 0.48, h: 0.13, ink: 'pale' }],
    }),
    late('pole', 'blue', [0.12, 1.15, 0.12], 0.4, -0.15, 0.681),
    late('flag', 'blue', [0.7, 0.46, 0.08], -0.012, -0.15, 1.02, { radius: 0.03 }),
  ],
};
