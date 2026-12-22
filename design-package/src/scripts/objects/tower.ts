// Enterprise work: a small paper office building. Its floors slide out as
// drawers of records.
import type { At, PaperObject, Piece } from './types.ts';

const still = (id: string, ink: Piece['ink'], size: Piece['size'], x: number, y: number, z: number, more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [{ x, y, z }, { x, y, z }], ...more });

const BASE = 0.16, STOREY = 0.68, HIGH = BASE + STOREY * 3;

// Lower floors come further out, so that each shows its records.
const floor = (n: number): Piece[] => {
  const low = BASE + n * STOREY, out = 1.35 - n * 0.45, delay = n * 0.25;
  const slide = (id: string, ink: Piece['ink'], size: Piece['size'], x: number, y: number, z: number, more: Partial<Piece> = {}): Piece => {
    const keys: At[] = [{ x, y, z }, { x, y, z: z + out }];
    return { id: `${id}-${n}`, ink, size, keys, delay, light: true, ...more };
  };
  return [
    slide('front', 'blue', [2.48, 0.62, 0.1], 0, low + 0.32, 0.77, {
      radius: 0.05, marks: [-0.82, -0.41, 0.41, 0.82].map((x) => ({ x, y: 0.02, w: 0.22, h: 0.26, ink: 'warm' as const })),
    }),
    slide('bed', 'mist', [2.3, 0.06, 1.3], 0, low + 0.04, 0.05, { radius: 0.02 }),
    slide('side-left', 'pale', [0.08, 0.34, 1.3], -1.2, low + 0.18, 0.05, { radius: 0.02 }),
    slide('side-right', 'pale', [0.08, 0.34, 1.3], 1.2, low + 0.18, 0.05, { radius: 0.02 }),
    ...[-0.78, -0.26, 0.26, 0.78].map((x, i) => slide(`record-${i}`, n === 1 && i === 2 ? 'orange' : i % 2 ? 'pale' : 'warm', [0.44, 0.44, 0.07], x, low + 0.295, 0.3, {
      radius: 0.05, marks: [{ x: 0, y: 0.1, w: 0.28, h: 0.06, ink: 'blue' }],
    })),
  ];
};

export const object: PaperObject = {
  turn: -0.12,
  margin: 1.08,
  foot: 0.4,
  seconds: 1,
  pieces: [
    still('base', 'pale', [2.9, BASE - 0.004, 1.6], 0, BASE / 2 - 0.002, 0, { radius: 0.04 }),
    still('left', 'mist', [0.12, HIGH - BASE, 1.4], -1.34, (HIGH + BASE) / 2, 0, { radius: 0.02 }),
    still('right', 'mist', [0.12, HIGH - BASE, 1.4], 1.34, (HIGH + BASE) / 2, 0, { radius: 0.02 }),
    still('back', 'mist', [2.5, HIGH - BASE, 0.08], 0, (HIGH + BASE) / 2, -0.66, { radius: 0.02 }),
    still('roof', 'blue', [2.96, 0.18, 1.7], 0, HIGH + 0.092, 0, { radius: 0.05 }),
    still('plant', 'warm', [0.7, 0.3, 0.6], -0.6, HIGH + 0.334, -0.2, { radius: 0.05 }),
    ...[0, 1, 2].flatMap(floor),
  ],
};
