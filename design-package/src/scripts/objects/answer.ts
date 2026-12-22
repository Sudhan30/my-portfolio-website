// Agents in production: an answer in a speech bubble and a tray of test cards.
// Marked as wrong, the bubble folds into a card and is filed with the tests.
import type { At, PaperObject, Piece } from './types.ts';

const W = 2.2, HALF = 0.75, D = 0.1;
const BACK = -0.7, TAIL = 0.62, SEAM = TAIL + HALF;
const FLOOR = 0.12;
// The free slot in the tray, and the height above it from which the card drops.
const SLOT = 1.17, OVER = 2.1;
const over = (y: number, z: number, rx = 0): At => ({ x: 1, y, z, rx });

const lower: Piece = {
  id: 'lower', ink: 'blue', size: [W, HALF, D], radius: [0, 0, 0.3, 0.3],
  keys: [
    { x: -1.45, y: TAIL + HALF / 2, z: BACK }, { x: -1.45, y: TAIL + HALF / 2, z: BACK }, { x: -1.45, y: TAIL + HALF / 2, z: BACK },
    over(OVER, SLOT), over(FLOOR + HALF / 2 + 0.002, SLOT),
  ],
  marks: [{ x: -0.15, y: 0.08, w: 1.55, h: 0.13, ink: 'warm' }, { x: 0.78, y: -0.12, w: 0.24, h: 0.24, ink: 'orange', round: true }],
};

// The top half hinges forward over the front of the lower half.
const hinge = BACK + D / 2 + 0.003;
const upper: Piece = {
  id: 'upper', ink: 'blue', size: [W, HALF, D], radius: [0.3, 0.3, 0, 0],
  keys: [
    { x: -1.45, y: SEAM + HALF / 2 + 0.002, z: BACK },
    { x: -1.45, y: SEAM, z: hinge + HALF / 2, rx: Math.PI / 2 },
    { x: -1.45, y: SEAM - HALF / 2, z: BACK + D + 0.006, rx: Math.PI },
    over(OVER, SLOT + D + 0.006, Math.PI), over(FLOOR + HALF / 2 + 0.002, SLOT + D + 0.006, Math.PI),
  ],
  marks: [
    { x: -0.15, y: 0.02, w: 1.55, h: 0.13, ink: 'warm' }, { x: -0.45, y: -0.24, w: 0.95, h: 0.13, ink: 'warm' },
    // A cross on the back, which faces forward once the bubble has folded.
    { x: 0, y: -0.16, w: 0.72, h: 0.14, ink: 'orange', back: true, rz: 0.6 },
    { x: 0, y: -0.16, w: 0.72, h: 0.14, ink: 'orange', back: true, rz: -0.6 },
  ],
};

// The tail swings up behind, so the folded card can stand in the tray.
const tail: Piece = {
  id: 'tail', ink: 'blue', shape: 'wedge', size: [0.62, 0.58, D],
  keys: [
    { x: -2, y: TAIL - 0.292, z: BACK }, { x: -2, y: TAIL - 0.292, z: BACK },
    { x: -2, y: TAIL + 0.292, z: BACK - D - 0.006, rx: Math.PI },
    { x: 0.45, y: OVER - 0.15, z: SLOT - D - 0.006, rx: Math.PI },
    { x: 0.45, y: FLOOR + 0.3, z: SLOT - D - 0.006, rx: Math.PI },
  ],
};

const tray = (id: string, size: Piece['size'], x: number, y: number, z: number): Piece =>
  ({ id, ink: 'mist', size, radius: 0.04, keys: [{ x, y, z }, { x, y, z }] });

// Passing test cases, filed tallest at the back so each shows its tick.
const test = (n: number, z: number, ink: Piece['ink'], tall: number, x: number): Piece => {
  const y = tall / 2 - 0.13;
  return {
    id: `test-${n}`, ink, size: [W, tall, 0.08], radius: 0.1,
    keys: [{ x: 1, y: FLOOR + tall / 2 + 0.002, z }, { x: 1, y: FLOOR + tall / 2 + 0.002, z }],
    marks: [
      { x: x - 0.09, y: y - 0.02, w: 0.17, h: 0.08, ink: 'blue', rz: -Math.PI / 4 },
      { x: x + 0.07, y: y + 0.02, w: 0.32, h: 0.08, ink: 'blue', rz: Math.PI / 4 },
    ],
  };
};

export const object: PaperObject = {
  turn: 0.3,
  seconds: 1.5,
  pieces: [
    lower, upper, tail,
    test(1, 0.33, 'warm', 1.28, -0.72), test(2, 0.57, 'pale', 1.07, 0), test(3, 0.81, 'warm', 0.88, 0.72),
    tray('floor', [2.5, FLOOR, 1.5], 1, FLOOR / 2, 0.8),
    tray('front', [2.5, 0.42, 0.1], 1, FLOOR + 0.212, 1.502),
    tray('back', [2.5, 0.42, 0.1], 1, FLOOR + 0.212, 0.098),
    tray('left', [0.1, 0.42, 1.28], -0.198, FLOOR + 0.212, 0.8),
    tray('right', [0.1, 0.42, 1.28], 2.198, FLOOR + 0.212, 0.8),
  ],
};
