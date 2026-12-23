// Agents in production: a paper agent with a wrong answer coming out of its
// slot, beside a tray of passing tests. Marked wrong, the answer turns over and
// is filed with them, and the agent watches it go.
import { START, type At, type PaperObject, type Piece } from './types.ts';

const RAD = Math.PI / 180;
/** The answer's size, and that of its tab. */
const W = 1.3, H = 0.9, D = 0.1;
const TAB = { w: 0.44, h: 0.34, d: 0.09 };
const SECONDS = 1.5;
/** The card is highest here, so its own shadow comes in at its faintest. */
const HIGH = SECONDS / 2;

/** Out of the slot, across to the tray, edge on over the tests, and down among them. */
const WAY = [
  { x: -1.49, y: 0.93, z: 1.53, rx: -65, ry: 14 },
  { x: -1.05, y: 1.2, z: 1.75, rx: -30, ry: 45 },
  { x: 0.1, y: 1.75, z: 1.5, rx: 0, ry: 100 },
  { x: 1.05, y: 1.4, z: 1.17, rx: 0, ry: 180 },
  { x: 1.05, y: 0.59, z: 1.17, rx: 0, ry: 180 },
];
const card: At[] = WAY.map(({ rx, ry, ...at }) => ({ ...at, rx: rx * RAD, ry: ry * RAD }));

// The answer: three written lines and a thumb down, a cross on the back.
const answer: Piece = {
  id: 'answer', ink: 'warm', size: [W, H, D], radius: 0.09, keys: card, held: HIGH,
  marks: [
    ...[0.86, 0.7, 0.54].map((long, n) => ({ x: -0.53 + long / 2, y: 0.22 - n * 0.22, w: long, h: 0.09, ink: 'blue' as const })),
    { x: 0.43, y: -0.14, w: 0.28, h: 0.28, ink: 'navy', shape: 'thumb' },
    ...[Math.PI / 5, -Math.PI / 5].map((rz) => ({ x: 0, y: -0.02, w: 0.62, h: 0.12, ink: 'navy' as const, rz, back: true })),
  ],
};

// Its orange tab rides behind the card's top edge, and shows once the card has
// turned edge on. Placed from the card, so that the two never part.
const [dx, dy, dz] = [-0.35, 0.51, 0.1];
const tab: Piece = {
  id: 'tab', ink: 'orange', size: [TAB.w, TAB.h, TAB.d], radius: [0.1, 0.1, 0.02, 0.02], from: SECONDS / 2,
  keys: card.map(({ x, y, z, rx = 0, ry = 0 }) => ({
    x: x + dx * Math.cos(ry) + dz * Math.sin(ry), y: y + dy, z: z + dz * Math.cos(ry) - dx * Math.sin(ry), rx, ry,
  })),
};

const FLOOR = 0.12;
const AT = 1.25;
const fixed = (id: string, size: Piece['size'], x: number, y: number, z: number): Piece =>
  ({ id, ink: 'mist', size, radius: 0.04, keys: [{ x, y, z }, { x, y, z }] });

// Passing tests, filed tallest at the back so that each shows its tick.
const test = (n: number, z: number, ink: Piece['ink'], tall: number, x: number): Piece => {
  const y = tall / 2 - 0.13, at = { x: AT, y: FLOOR + tall / 2 + 0.002, z };
  return {
    id: `test-${n}`, ink, size: [2.2, tall, 0.08], radius: 0.1, keys: [at, at],
    marks: [
      { x: x - 0.09, y: y - 0.02, w: 0.17, h: 0.08, ink: 'blue', rz: -Math.PI / 4 },
      { x: x + 0.07, y: y + 0.02, w: 0.32, h: 0.08, ink: 'blue', rz: Math.PI / 4 },
    ],
  };
};

export const object: PaperObject = {
  turn: 0.3,
  seconds: SECONDS,
  pieces: [
    answer, tab,
    test(1, 0.33, 'pale', 1.45, -0.72), test(2, 0.57, 'warm', 1.25, 0), test(3, 0.81, 'pale', 1.06, 0.72),
    fixed('floor', [2.5, FLOOR, 1.5], AT, FLOOR / 2, 0.8),
    // A low front, so that the newest card can be seen.
    fixed('front', [2.5, 0.22, 0.1], AT, FLOOR + 0.112, 1.502),
    fixed('back', [2.5, 0.42, 0.1], AT, FLOOR + 0.212, 0.098),
    fixed('left', [0.1, 0.42, 1.28], AT - 1.198, FLOOR + 0.212, 0.8),
    fixed('right', [0.1, 0.42, 1.28], AT + 1.198, FLOOR + 0.212, 0.8),
  ],
  // Its head follows the card and comes to rest on the tray.
  agents: [{
    id: 'writer', kind: 'writer', x: -1.7, z: 0.7, body: 14,
    keys: [
      { at: START, head: 6, chin: 0, eyes: [0, 0] },
      { at: 0.35, head: 2, chin: -6, eyes: [-0.02, -0.06] },
      { at: 0.75, head: 16, chin: 6, eyes: [0.06, 0.05] },
      { at: 1.15, head: 30, chin: -8, eyes: [0.12, -0.08] },
      { at: SECONDS, head: 28, chin: -10, eyes: [0.12, -0.08] },
    ],
  }],
};
