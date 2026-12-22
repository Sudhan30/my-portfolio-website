// Agents in production: an answer in a speech bubble and a tray of test cards.
// Marked as wrong, the bubble folds into a card and is filed with the tests.
import { START, type At, type PaperObject, type Piece } from './types.ts';

const W = 2.2, HALF = 0.75, D = 0.1;
const BACK = -0.7, TAIL = 0.62, SEAM = TAIL + HALF;
const FLOOR = 0.12;
// The free slot in the tray, the height above it from which the card drops, and
// how far the card sits up so that its cross clears the front.
const SLOT = 1.17, OVER = 2.1, PROUD = 0.1;
// With the bubble gone the tray slides towards the middle.
const SHIFT = -0.8;
const over = (y: number, z: number, rx = 0): At => ({ x: 1 + SHIFT, y, z, rx });
const settled = FLOOR + HALF / 2 + PROUD;
const THUMB = { w: 0.38, h: 0.38, ink: 'orange', shape: 'thumb' } as const;

// One sheet until it is folded, so no crease shows.
const whole: Piece = {
  id: 'bubble', ink: 'blue', size: [W, HALF * 2, D], radius: 0.3, shape: 'speech', tail: [-0.55, 0.62, 0.58], until: START, light: true,
  keys: [{ x: -1.45, y: SEAM, z: BACK }, { x: -1.45, y: SEAM, z: BACK }],
  marks: [
    { x: -0.15, y: HALF / 2 + 0.02, w: 1.55, h: 0.13, ink: 'warm' }, { x: -0.45, y: HALF / 2 - 0.24, w: 0.95, h: 0.13, ink: 'warm' },
    { x: -0.15, y: -HALF / 2 + 0.08, w: 1.55, h: 0.13, ink: 'warm' }, { x: 0.83, y: -HALF / 2 - 0.13, ...THUMB },
  ],
};

const lower: Piece = {
  id: 'lower', ink: 'blue', size: [W, HALF, D], radius: [0, 0, 0.3, 0.3], from: START,
  keys: [
    { x: -1.45, y: TAIL + HALF / 2, z: BACK }, { x: -1.45, y: TAIL + HALF / 2, z: BACK }, { x: -1.45, y: TAIL + HALF / 2, z: BACK },
    over(OVER, SLOT), over(settled, SLOT),
  ],
  marks: [{ x: -0.15, y: 0.08, w: 1.55, h: 0.13, ink: 'warm' }, { x: 0.83, y: -0.13, ...THUMB }],
};

// The top half hinges forward over the front of the lower half.
const hinge = BACK + D / 2 + 0.003;
const upper: Piece = {
  id: 'upper', ink: 'blue', size: [W, HALF, D], radius: [0.3, 0.3, 0, 0], from: START,
  keys: [
    { x: -1.45, y: SEAM + HALF / 2 + 0.002, z: BACK },
    { x: -1.45, y: SEAM, z: hinge + HALF / 2, rx: Math.PI / 2 },
    { x: -1.45, y: SEAM - HALF / 2, z: BACK + D + 0.006, rx: Math.PI },
    over(OVER, SLOT + D + 0.006, Math.PI), over(settled, SLOT + D + 0.006, Math.PI),
  ],
  marks: [
    { x: -0.15, y: 0.02, w: 1.55, h: 0.13, ink: 'warm' }, { x: -0.45, y: -0.24, w: 0.95, h: 0.13, ink: 'warm' },
    // A cross on the back, which faces forward once the bubble has folded.
    { x: 0, y: -0.08, w: 0.64, h: 0.13, ink: 'orange', back: true, rz: 0.6 },
    { x: 0, y: -0.08, w: 0.64, h: 0.13, ink: 'orange', back: true, rz: -0.6 },
  ],
};

// The tail swings up behind, so the folded card can stand in the tray.
const tail: Piece = {
  id: 'tail', ink: 'blue', shape: 'wedge', from: START, size: [0.62, 0.58, D],
  keys: [
    { x: -2, y: TAIL - 0.292, z: BACK }, { x: -2, y: TAIL - 0.292, z: BACK },
    { x: -2, y: TAIL + 0.292, z: BACK - D - 0.006, rx: Math.PI },
    { x: 0.45 + SHIFT, y: OVER - 0.15, z: SLOT - D - 0.006, rx: Math.PI },
    { x: 0.45 + SHIFT, y: FLOOR + 0.3 + PROUD, z: SLOT - D - 0.006, rx: Math.PI },
  ],
};

const tray = (id: string, size: Piece['size'], x: number, y: number, z: number): Piece =>
  ({ id, ink: 'mist', size, radius: 0.04, keys: [{ x, y, z }, { x: x + SHIFT, y, z }] });

// Passing test cases, filed tallest at the back so each shows its tick.
const test = (n: number, z: number, ink: Piece['ink'], tall: number, x: number): Piece => {
  const y = tall / 2 - 0.13;
  return {
    id: `test-${n}`, ink, size: [W, tall, 0.08], radius: 0.1, light: true,
    keys: [{ x: 1, y: FLOOR + tall / 2 + 0.002, z }, { x: 1 + SHIFT, y: FLOOR + tall / 2 + 0.002, z }],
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
    whole, lower, upper, tail,
    test(1, 0.33, 'warm', 1.45, -0.72), test(2, 0.57, 'pale', 1.25, 0), test(3, 0.81, 'warm', 1.06, 0.72),
    tray('floor', [2.5, FLOOR, 1.5], 1, FLOOR / 2, 0.8),
    // A low front, so the newest card can be seen.
    tray('front', [2.5, 0.22, 0.1], 1, FLOOR + 0.112, 1.502),
    tray('back', [2.5, 0.42, 0.1], 1, FLOOR + 0.212, 0.098),
    tray('left', [0.1, 0.42, 1.28], -0.198, FLOOR + 0.212, 0.8),
    tray('right', [0.1, 0.42, 1.28], 2.198, FLOOR + 0.212, 0.8),
  ],
};
