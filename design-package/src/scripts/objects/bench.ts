// Projects: a workbench tray holding a phone for BabbleScribe, a watchtower for
// Argus and a storage drum for the backups.
import { FLAT, START, type At, type PaperObject, type Piece } from './types.ts';

const TRAY = 0.16;
const still = (id: string, ink: Piece['ink'], size: Piece['size'], x: number, y: number, z: number, more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [{ x, y, z }, { x, y, z }], ...more });

// The phone lies on the tray, then stands.
const phone: Piece = {
  id: 'phone', ink: 'blue', size: [1.05, 1.85, 0.16], radius: 0.18, part: 'babblescribe', light: true,
  keys: [{ x: -1.65, y: TRAY + 0.082, z: 0.05, rx: FLAT }, { x: -1.65, y: TRAY + 0.945, z: 0.05, rx: -0.14 }],
  marks: [
    { x: 0, y: 0.02, w: 0.88, h: 1.5, ink: 'warm', radius: 0.1 },
    ...[0.22, 0.5, 0.82, 0.44, 0.18].map((h, i) => ({ x: -0.3 + i * 0.15, y: 0.02, w: 0.11, h: h * 1.35, ink: 'blue' as const, over: true, radius: 0.05 })),
  ],
};

// The watchtower is raised on its post.
const RISE = 0.95;
const raised = (id: string, ink: Piece['ink'], size: Piece['size'], y: number, more: Partial<Piece> = {}): Piece => ({
  id, ink, size, part: 'argus', delay: 0.3, light: true,
  keys: [{ x: 0.05, y, z: -0.05 }, { x: 0.05, y: y + RISE, z: -0.05 }], ...more,
});
const tower: Piece[] = [
  { id: 'post', ink: 'blue', size: [0.3, RISE - 0.004, 0.3], part: 'argus', delay: 0.3, from: START, light: true,
    keys: [{ x: 0.05, y: TRAY - RISE / 2, z: -0.05 }, { x: 0.05, y: TRAY + RISE / 2, z: -0.05 }] },
  raised('deck', 'mist', [1.05, 0.14, 1.0], TRAY + 0.072, { radius: 0.03 }),
  raised('cabin', 'warm', [0.74, 0.5, 0.7], TRAY + 0.394, { radius: 0.05, marks: [{ x: 0, y: 0.04, w: 0.44, h: 0.2, ink: 'blue' }] }),
  raised('cap', 'blue', [0.98, 0.4, 0.86], TRAY + 0.846, { shape: 'roof' }),
];

// The drum opens into its layers: a copy that can be taken apart and checked.
const disc = (n: number, ink: Piece['ink']): Piece => {
  const y = TRAY + 0.162 + n * 0.324;
  const keys: At[] = [{ x: 1.7, y, z: 0.05, rx: FLAT }, { x: 1.7, y: y + n * 0.22, z: 0.05, rx: FLAT }];
  return { id: `disc-${n}`, ink, size: [1.15, 1.15, 0.32], shape: 'drum', part: 'backup', delay: 0.55, light: true, keys,
    marks: n === 2 ? [
      { x: -0.14, y: -0.04, w: 0.2, h: 0.1, ink: 'orange', rz: -Math.PI / 4 },
      { x: 0.07, y: 0.03, w: 0.42, h: 0.1, ink: 'orange', rz: Math.PI / 4 },
    ] : [] };
};

export const object: PaperObject = {
  turn: -0.1,
  margin: 1.06,
  foot: 0.5,
  seconds: 1,
  pieces: [
    still('tray', 'mist', [4.9, TRAY - 0.004, 2], 0, TRAY / 2 - 0.002, 0, { radius: 0.06 }),
    still('lip', 'pale', [4.9, 0.3, 0.1], 0, 0.15, 1.055, { radius: 0.03 }),
    phone, ...tower,
    disc(0, 'blue'), disc(1, 'pale'), disc(2, 'warm'),
  ],
};
