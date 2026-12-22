// Revenue attribution: a folded paper path from a partner's storefront past a
// visit marker to an order parcel. A marker travels it, the orange seal lands on
// the parcel, and a late file arrives with its flag.
import { FLAT, type At, type PaperObject, type Piece } from './types.ts';

const still = (id: string, ink: Piece['ink'], size: Piece['size'], at: At, more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [at, at], ...more });

/** The corners of the folds, as seen from above. */
const TURNS: [number, number][] = [[-2.15, 0.75], [-1.05, -0.05], [0.15, 0.75], [1.25, -0.05], [2.25, 0.6]];

// Folds alternate in height, so each lies over the one before.
const fold = (n: number): Piece => {
  const [ax, az] = TURNS[n]!, [bx, bz] = TURNS[n + 1]!;
  const at = { x: (ax + bx) / 2, y: 0.033 + (n % 2) * 0.064, z: (az + bz) / 2, rx: FLAT, ry: Math.atan2(az - bz, bx - ax) };
  return still(`fold-${n}`, 'pale', [Math.hypot(bx - ax, bz - az) + 0.2, 0.6, 0.06], at, { radius: 0.05 });
};

const DOT = 0.36;
const marker: Piece = {
  id: 'marker', ink: 'blue', size: [DOT, DOT, DOT], shape: 'drum', seconds: 1.05, light: true,
  keys: TURNS.map(([x, z]) => ({ x: x * 0.97, y: 0.13 + DOT / 2, z })),
  marks: [{ x: 0, y: 0, w: 0.14, h: 0.14, ink: 'warm', round: true }],
};

const BOX = 0.85;
const seal: Piece = {
  id: 'seal', ink: 'orange', size: [0.66, 0.66, 0.14], shape: 'drum', from: 0.95, delay: 0.95, seconds: 0.4, light: true,
  keys: [{ x: 3.1, y: BOX + 1.1, z: 0.45, rx: FLAT }, { x: 3.1, y: BOX + 0.072, z: 0.45, rx: FLAT }],
  marks: [{ x: 0, y: 0, w: 0.26, h: 0.26, ink: 'warm', round: true }],
};

// The file that was late: it slides in from the front, its flag standing.
const slide = (x: number, y: number, z: number, dx: number, dz: number): At[] =>
  [{ x: x + dx, y, z: z + dz }, { x, y, z }];
const FILE = { x: 0.95, z: 1.85 };
const late: Piece[] = [
  { id: 'late', ink: 'warm', size: [1.25, 0.85, 0.1], radius: 0.08, from: 1.2, delay: 1.2, seconds: 0.55, light: true,
    keys: slide(FILE.x, 0.052, FILE.z, 1.9, 0.7).map((at) => ({ ...at, rx: FLAT })),
    marks: [{ x: -0.1, y: 0.1, w: 0.6, h: 0.1, ink: 'blue' }, { x: -0.2, y: -0.12, w: 0.4, h: 0.1, ink: 'pale' }] },
  { id: 'pole', ink: 'blue', size: [0.1, 0.9, 0.1], from: 1.2, delay: 1.2, seconds: 0.55, light: true,
    keys: slide(FILE.x + 0.36, 0.556, FILE.z - 0.1, 1.9, 0.7) },
  { id: 'flag', ink: 'blue', size: [0.56, 0.36, 0.06], radius: 0.03, from: 1.2, delay: 1.2, seconds: 0.55, light: true,
    keys: slide(FILE.x + 0.7, 0.82, FILE.z - 0.1, 1.9, 0.7) },
];

export const object: PaperObject = {
  turn: 0.12,
  margin: 1.1,
  seconds: 1,
  pieces: [
    ...[0, 1, 2, 3].map(fold),
    // The partner's storefront and its awning.
    still('store', 'warm', [1.3, 1.15, 0.7], { x: -3.15, y: 0.576, z: 0.55 }, {
      radius: 0.05,
      marks: [{ x: -0.25, y: -0.25, w: 0.36, h: 0.62, ink: 'blue' }, { x: 0.3, y: -0.14, w: 0.4, h: 0.34, ink: 'pale' }],
    }),
    still('awning', 'blue', [1.5, 0.5, 0.1], { x: -3.15, y: 1.17, z: 1.08, rx: -1.15 }, { radius: 0.06 }),
    // The visit marker.
    still('stake', 'blue', [0.1, 0.8, 0.1], { x: 0.15, y: 0.4, z: 0.15 }),
    still('pin', 'blue', [0.56, 0.56, 0.16], { x: 0.15, y: 1.082, z: 0.15 }, { shape: 'drum', marks: [{ x: 0, y: 0, w: 0.2, h: 0.2, ink: 'warm', round: true }] }),
    marker,
    still('parcel', 'mist', [1.05, BOX, 0.9], { x: 3.1, y: BOX / 2 + 0.001, z: 0.45 }, {
      radius: 0.05, marks: [{ x: 0, y: 0, w: 0.18, h: BOX - 0.06, ink: 'blue' }],
    }),
    seal, ...late,
  ],
};
