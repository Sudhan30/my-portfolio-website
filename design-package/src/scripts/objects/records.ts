// Connected systems: a customer record in the middle, joined by paper strips to
// the copies held by the CRM, marketing, compensation and partner tools. One
// change runs along the strips and every copy takes the same colour.
import { FLAT, type PaperObject, type Piece } from './types.ts';

const still = (id: string, ink: Piece['ink'], size: Piece['size'], x: number, y: number, z: number, more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [{ x, y, z }, { x, y, z }], ...more });

const PLINTH = 0.24;
/** The strips lie on the table, and what they join stands on their ends. */
const ON = 0.066;
const lines = (ink: Piece['ink'], wide: number): Piece['marks'] => [
  { x: -wide * 0.2, y: 0.02, w: wide * 0.2, h: wide * 0.2, ink, round: true },
  { x: wide * 0.14, y: 0.07, w: wide * 0.34, h: 0.08, ink },
  { x: wide * 0.09, y: -0.08, w: wide * 0.24, h: 0.08, ink },
];

/** A record card that turns from pale to orange at `at` seconds, with a small hop. */
function record(id: string, size: Piece['size'], x: number, y: number, z: number, at: number): Piece[] {
  const marks = lines('blue', size[0]);
  return [
    { ...still(`${id}-was`, 'pale', size, x, y, z, { radius: 0.1, marks }), until: at },
    { id: `${id}-now`, ink: 'orange', size, radius: 0.1, marks: lines('warm', size[0]), from: at, delay: at, seconds: 0.35, light: true,
      keys: [{ x, y: y + 0.22, z }, { x, y, z }] },
  ];
}

/** Where each copy stands: the record card in front of its building. */
const COPIES = [
  { id: 'crm', x: -2.2, z: -0.45 },
  { id: 'marketing', x: 2.2, z: -0.45 },
  { id: 'compensation', x: -1.6, z: 1.9 },
  { id: 'partner', x: 1.6, z: 1.9 },
];
const CARD: Piece['size'] = [0.72, 0.5, 0.1];

const branch = (copy: (typeof COPIES)[number], n: number): Piece[] => {
  // From under the plinth to under the card.
  const angle = Math.atan2(-(copy.z - 0.2), copy.x);
  const reach = Math.hypot(copy.x, copy.z - 0.2);
  const from = 0.45, to = reach;
  const at = (far: number, y: number) => ({ x: Math.cos(angle) * far, y, z: 0.2 - Math.sin(angle) * far, rx: FLAT, ry: angle });
  const sets = 0.2 + n * 0.14;
  return [
    { id: `strip-${copy.id}`, ink: 'pale', size: [to - from, 0.34, 0.06], radius: 0.03, keys: [at((from + to) / 2, 0.032), at((from + to) / 2, 0.032)] },
    { id: `change-${copy.id}`, ink: 'orange', size: [0.3, 0.3, 0.14], radius: 0.08, from: sets, until: sets + 0.6, delay: sets, seconds: 0.6, light: true,
      keys: [at(from + 0.5, 0.15), at(to - 0.4, 0.15)] },
    ...record(`card-${copy.id}`, CARD, copy.x, ON + CARD[1] / 2, copy.z, sets + 0.6),
  ];
};

export const object: PaperObject = {
  turn: 0.08,
  margin: 1.1,
  seconds: 0.6,
  pieces: [
    still('plinth', 'blue', [1.7, PLINTH, 1.1], 0, ON + PLINTH / 2, 0.2, { radius: 0.06 }),
    ...record('record', [1.3, 0.95, 0.14], 0, ON + PLINTH + 0.477, 0.2, 0.15),
    // CRM: an office tower.
    still('crm', 'blue', [0.85, 1.6, 0.6], -2.2, 0.8, -1.2, {
      radius: 0.08,
      marks: [-0.18, 0.18].flatMap((x) => [0.5, 0.15, -0.2].map((y) => ({ x, y, w: 0.2, h: 0.18, ink: 'warm' as const }))),
    }),
    // Marketing: a billboard on two posts.
    still('post-left', 'blue', [0.12, 0.62, 0.12], 1.75, 0.31, -1.2),
    still('post-right', 'blue', [0.12, 0.62, 0.12], 2.65, 0.31, -1.2),
    still('billboard', 'warm', [1.5, 0.86, 0.12], 2.2, 1.052, -1.2, {
      radius: 0.06, marks: [{ x: -0.12, y: 0.12, w: 0.9, h: 0.18, ink: 'blue' }, { x: -0.3, y: -0.18, w: 0.55, h: 0.12, ink: 'pale' }],
    }),
    // Compensation: a stack of coins.
    ...[0, 1, 2, 3].map((n): Piece => ({
      id: `coin-${n}`, ink: n % 2 ? 'mist' : 'warm', size: [0.82, 0.82, 0.17], shape: 'drum', light: true,
      keys: [0, 1].map(() => ({ x: -2.65 + (n % 2) * 0.05, y: 0.087 + n * 0.174, z: 1.1, rx: FLAT })),
      marks: n === 3 ? [{ x: 0, y: 0, w: 0.36, h: 0.36, ink: 'blue', round: true }] : [],
    })),
    // Partner: a small house.
    still('house', 'warm', [1.0, 0.66, 0.6], 2.65, 0.33, 1.1, { radius: 0.04, marks: [{ x: 0, y: -0.1, w: 0.24, h: 0.42, ink: 'blue' }] }),
    still('roof', 'blue', [1.24, 0.56, 0.7], 2.65, 0.944, 1.1, { shape: 'roof' }),
    ...COPIES.flatMap(branch),
  ],
};
