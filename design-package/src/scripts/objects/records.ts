// Connected systems: a customer record in the middle, joined by paper strips to
// the copies held by the CRM, marketing, compensation and partner tools. One
// change runs along the strips and every copy takes the same colour.
import { FLAT, type PaperObject, type Piece } from './types.ts';

const still = (id: string, ink: Piece['ink'], size: Piece['size'], x: number, y: number, z: number, more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [{ x, y, z }, { x, y, z }], ...more });

const PLINTH = 0.24;
/** The strips lie on the table, and what they join stands on their ends. */
const ON = 0.076;
const lines = (ink: Piece['ink'], wide: number): Piece['marks'] => [
  { x: -wide * 0.22, y: 0, w: wide * 0.2, h: wide * 0.2, ink, round: true },
  { x: wide * 0.15, y: wide * 0.08, w: wide * 0.36, h: wide * 0.09, ink },
  { x: wide * 0.1, y: -wide * 0.09, w: wide * 0.26, h: wide * 0.09, ink },
];

/** A record that turns from pale to orange at `at` seconds, stepping forward and back. */
function record(id: string, size: Piece['size'], x: number, y: number, z: number, at: number): Piece[] {
  return [
    { ...still(`${id}-was`, 'pale', size, x, y, z, { radius: 0.08, marks: lines('blue', size[0]) }), until: at },
    { id: `${id}-now`, ink: 'orange', size, radius: 0.08, marks: lines('warm', size[0]), from: at, delay: at, seconds: 0.35, light: true,
      keys: [{ x, y, z: z + 0.2 }, { x, y, z }] },
  ];
}

/** Each building, and the plate on its front that holds its copy of the record. */
const COPIES: { id: string; x: number; z: number; plate: Piece['size']; at: [number, number, number] }[] = [
  { id: 'crm', x: -2.2, z: -0.8, plate: [0.76, 0.5, 0.08], at: [-2.2, 0.42, -0.458] },
  { id: 'marketing', x: 2.3, z: -0.8, plate: [1.18, 0.66, 0.08], at: [2.3, 1.05, -0.698] },
  { id: 'compensation', x: 2.2, z: 1.3, plate: [0.7, 0.46, 0.08], at: [2.2, 0.3, 1.754] },
  { id: 'partner', x: -1.8, z: 1.75, plate: [0.66, 0.46, 0.08], at: [-1.58, 0.42, 2.092] },
];

const branch = (copy: (typeof COPIES)[number], n: number): Piece[] => {
  // From under the plinth to under the building.
  const angle = Math.atan2(-(copy.z - 0.2), copy.x);
  const from = 0.45, to = Math.hypot(copy.x, copy.z - 0.2);
  const at = (far: number, y: number) => ({ x: Math.cos(angle) * far, y, z: 0.2 - Math.sin(angle) * far, rx: FLAT, ry: angle });
  const sets = 0.2 + n * 0.14;
  const [x, y, z] = copy.at;
  return [
    // Clear of the table's shadow sheet, so that nothing can cut into it.
    { id: `strip-${copy.id}`, ink: 'pale', size: [to - from, 0.34, 0.06], radius: 0.03, keys: [at((from + to) / 2, 0.042), at((from + to) / 2, 0.042)] },
    { id: `change-${copy.id}`, ink: 'orange', size: [0.3, 0.3, 0.14], radius: 0.08, from: sets, until: sets + 0.6, delay: sets, seconds: 0.6, light: true,
      keys: [at(from + 0.5, 0.16), at(to - 0.7, 0.16)] },
    ...record(copy.id, copy.plate, x, ON + y, z, sets + 0.6),
  ];
};

/** What stands together lifts together under the pointer. */
const joined = (pieces: Piece[]): Piece[] => pieces.map((piece) => {
  const part = /^(crm|marketing|billboard|post|compensation|coin|partner|house|roof)/.exec(piece.id)?.[1];
  const whole = { billboard: 'marketing', post: 'marketing', coin: 'compensation', house: 'partner', roof: 'partner' } as Record<string, string>;
  return part ? { ...piece, part: whole[part] ?? part } : piece;
});

export const object: PaperObject = {
  turn: 0.08,
  margin: 1.03,
  seconds: 0.6,
  pieces: joined([
    still('plinth', 'blue', [1.7, PLINTH, 1.1], 0, ON + PLINTH / 2, 0.2, { radius: 0.06 }),
    ...record('record', [1.3, 0.95, 0.14], 0, ON + PLINTH + 0.477, 0.2, 0.15),
    // CRM: an office tower.
    still('crm-tower', 'blue', [0.95, 1.75, 0.6], -2.2, ON + 0.875, -0.8, {
      radius: 0.08,
      marks: [-0.2, 0.2].flatMap((x) => [0.62, 0.28].map((y) => ({ x, y, w: 0.22, h: 0.2, ink: 'warm' as const }))),
    }),
    // Marketing: a billboard on two posts.
    still('post-left', 'blue', [0.12, 0.6, 0.12], 1.85, ON + 0.3, -0.8),
    still('post-right', 'blue', [0.12, 0.6, 0.12], 2.75, ON + 0.3, -0.8),
    still('billboard', 'blue', [1.46, 0.9, 0.12], 2.3, ON + 1.052, -0.8, { radius: 0.06 }),
    // Compensation: a stack of coins.
    ...[0, 1, 2, 3].map((n): Piece => ({
      id: `coin-${n}`, ink: n % 2 ? 'mist' : 'warm', size: [0.82, 0.82, 0.17], shape: 'drum', light: true,
      keys: [0, 1].map(() => ({ x: 2.2, y: ON + 0.087 + n * 0.174, z: 1.3, rx: FLAT })),
      marks: n === 3 ? [{ x: 0, y: 0, w: 0.36, h: 0.36, ink: 'blue', round: true }] : [],
    })),
    // Partner: a small house.
    still('house', 'warm', [1.2, 0.8, 0.6], -1.8, ON + 0.4, 1.75, { radius: 0.04, marks: [{ x: -0.34, y: -0.14, w: 0.26, h: 0.5, ink: 'blue' }] }),
    still('roof', 'blue', [1.42, 0.56, 0.7], -1.8, ON + 1.082, 1.75, { shape: 'roof' }),
    ...COPIES.flatMap(branch),
  ]),
};
