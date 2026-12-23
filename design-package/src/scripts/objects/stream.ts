// Reliable streaming: a conveyor of event tiles with gaps, and the source
// records behind it. The nightly check drops the missing events back in.
import { FLAT, type PaperObject, type Piece } from './types.ts';

const TOP = 0.75, DEEP = 0.3, LONG = 6.2, TILE = 0.86, THICK = 0.22;
const slot = (n: number) => -2.55 + n * 1.02;
const LIE = TOP + THICK / 2 + 0.002;
const GAPS = [2, 4];
/** The box of source records, right behind the gaps. */
const BOX = { high: 1.15, z: -1.02 };

const lines = (ink: Piece['ink']): Piece['marks'] => [
  { x: 0, y: 0.12, w: 0.5, h: 0.11, ink }, { x: -0.09, y: -0.12, w: 0.32, h: 0.11, ink },
];

const fixed = (id: string, ink: Piece['ink'], size: Piece['size'], at: Piece['keys'][number], more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [at, at], ...more });

const tile = (n: number, ink: Piece['ink']): Piece =>
  fixed(`event-${n}`, ink, [TILE, TILE, THICK], { x: slot(n), y: LIE, z: 0, rx: FLAT }, { radius: 0.12, light: true, marks: lines(ink === 'blue' ? 'warm' : 'blue') });

// Each missing event waits, upright, on the box, straight behind its gap.
const replay = (n: number, delay: number): Piece => ({
  id: `replay-${n}`, ink: 'orange', size: [TILE, TILE, THICK], radius: 0.12, delay, light: true,
  keys: [
    { x: slot(n), y: BOX.high + TILE / 2 + 0.002, z: BOX.z },
    { x: slot(n), y: 2, z: BOX.z / 2, rx: FLAT / 2 },
    { x: slot(n), y: 1.55, z: 0, rx: FLAT },
    { x: slot(n), y: LIE, z: 0, rx: FLAT },
  ],
  marks: lines('warm'),
});

// The belt shows an empty outline wherever an event never arrived.
const gaps = GAPS.flatMap((n) => [
  { x: slot(n), y: 0.39, w: TILE, h: 0.08, ink: 'blue' as const }, { x: slot(n), y: -0.39, w: TILE, h: 0.08, ink: 'blue' as const },
  { x: slot(n) - 0.39, y: 0, w: 0.08, h: 0.7, ink: 'blue' as const }, { x: slot(n) + 0.39, y: 0, w: 0.08, h: 0.7, ink: 'blue' as const },
]);

// A roller no thicker than the belt, so the belt reads as wrapping round it.
const roller = (id: string, x: number): Piece =>
  fixed(id, 'mist', [DEEP + 0.04, DEEP + 0.04, 1.3], { x, y: TOP - DEEP / 2, z: 0 },
    { shape: 'drum', marks: [{ x: 0, y: 0, w: 0.16, h: 0.16, ink: 'blue', round: true }] });

export const object: PaperObject = {
  turn: 0.1,
  // The belt stands high, so its shadow falls well below it.
  under: 0.15,
  margin: 1.08,
  seconds: 1.2,
  pieces: [
    fixed('belt', 'mist', [LONG, 1.24, DEEP], { x: 0, y: TOP - DEEP / 2, z: 0, rx: FLAT }, { radius: 0.04, marks: gaps }),
    roller('roller-left', -LONG / 2 - 0.172),
    roller('roller-right', LONG / 2 + 0.172),
    fixed('leg-left', 'pale', [0.24, TOP - DEEP - 0.004, 0.9], { x: -2.3, y: (TOP - DEEP - 0.004) / 2, z: 0 }, { radius: 0.03 }),
    fixed('leg-right', 'pale', [0.24, TOP - DEEP - 0.004, 0.9], { x: 2.3, y: (TOP - DEEP - 0.004) / 2, z: 0 }, { radius: 0.03 }),
    fixed('source', 'warm', [3.2, BOX.high, 0.7], { x: (slot(2) + slot(4)) / 2, y: BOX.high / 2, z: BOX.z }, {
      radius: 0.08,
      marks: [{ x: -0.78, y: 0.36, w: 1.1, h: 0.18, ink: 'blue' }, { x: 0.78, y: 0.36, w: 1.1, h: 0.18, ink: 'blue' }],
    }),
    tile(0, 'blue'), tile(1, 'pale'), tile(3, 'blue'), tile(5, 'pale'),
    replay(2, 0), replay(4, 0.4),
  ],
};
