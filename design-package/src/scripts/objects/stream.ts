// Reliable streaming: a conveyor of event tiles with gaps, and the source
// records behind it. The nightly check drops the missing events back in.
import { FLAT, type PaperObject, type Piece } from './types.ts';

const TOP = 0.63, TILE = 0.66, THICK = 0.2;
const slot = (n: number) => -2.1 + n * 0.84;
const LIE = TOP + THICK / 2 + 0.002;
const GAPS = [2, 4];

const tile = (n: number, ink: Piece['ink']): Piece => ({
  id: `event-${n}`, ink, size: [TILE, TILE, THICK], radius: 0.1,
  keys: [{ x: slot(n), y: LIE, z: 0, rx: FLAT }, { x: slot(n), y: LIE, z: 0, rx: FLAT }],
  marks: [{ x: 0, y: 0.09, w: 0.38, h: 0.09, ink: ink === 'blue' ? 'warm' : 'blue' }, { x: -0.07, y: -0.1, w: 0.24, h: 0.09, ink: ink === 'blue' ? 'warm' : 'blue' }],
});

// Each missing event waits, upright, on the box of source records.
const replay = (n: number, x: number, delay: number): Piece => ({
  id: `replay-${n}`, ink: 'orange', size: [TILE, TILE, THICK], radius: 0.1, delay,
  keys: [
    { x, y: 0.8 + TILE / 2 + 0.002, z: -1.35, rx: 0 },
    { x: (x + slot(n)) / 2, y: 2.1, z: -0.7, rx: FLAT / 2 },
    { x: slot(n), y: 1.4, z: 0, rx: FLAT },
    { x: slot(n), y: LIE, z: 0, rx: FLAT },
  ],
  marks: [{ x: 0, y: 0.09, w: 0.38, h: 0.09, ink: 'warm' }, { x: -0.07, y: -0.1, w: 0.24, h: 0.09, ink: 'warm' }],
});

// The belt shows an empty outline wherever an event never arrived.
const gaps = GAPS.flatMap((n) => [
  { x: slot(n), y: 0.3, w: 0.66, h: 0.06, ink: 'blue' as const }, { x: slot(n), y: -0.3, w: 0.66, h: 0.06, ink: 'blue' as const },
  { x: slot(n) - 0.3, y: 0, w: 0.06, h: 0.54, ink: 'blue' as const }, { x: slot(n) + 0.3, y: 0, w: 0.06, h: 0.54, ink: 'blue' as const },
]);

const fixed = (id: string, ink: Piece['ink'], size: Piece['size'], at: Piece['keys'][number], more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [at, at], ...more });

export const object: PaperObject = {
  turn: 0.1,
  seconds: 1.2,
  pieces: [
    fixed('belt', 'mist', [5.2, 1.04, 0.16], { x: 0, y: TOP - 0.08, z: 0, rx: FLAT }, { radius: 0.06, marks: gaps }),
    fixed('roller-left', 'blue', [0.6, 0.6, 1.2], { x: -2.91, y: TOP - 0.08, z: 0 }, { shape: 'drum' }),
    fixed('roller-right', 'blue', [0.6, 0.6, 1.2], { x: 2.91, y: TOP - 0.08, z: 0 }, { shape: 'drum' }),
    fixed('leg-left', 'pale', [0.2, 0.466, 0.8], { x: -1.9, y: 0.233, z: 0 }, { radius: 0.03 }),
    fixed('leg-right', 'pale', [0.2, 0.466, 0.8], { x: 1.9, y: 0.233, z: 0 }, { radius: 0.03 }),
    fixed('source', 'warm', [2.3, 0.8, 0.8], { x: 0, y: 0.4, z: -1.35 }, {
      radius: 0.08,
      marks: [{ x: -0.55, y: 0.12, w: 0.8, h: 0.16, ink: 'blue' }, { x: 0.55, y: 0.12, w: 0.8, h: 0.16, ink: 'blue' }, { x: -0.55, y: -0.18, w: 0.8, h: 0.16, ink: 'pale' }, { x: 0.55, y: -0.18, w: 0.8, h: 0.16, ink: 'pale' }],
    }),
    tile(0, 'blue'), tile(1, 'pale'), tile(3, 'blue'), tile(5, 'pale'),
    replay(2, -0.5, 0), replay(4, 0.5, 0.35),
  ],
};
