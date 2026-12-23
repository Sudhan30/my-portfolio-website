// Fraud and trust: an open paper case folder with weak signals scattered round
// it. Each lands on the back page and writes one line of the case on the page
// beside it, the last one in orange.
import { FLAT, type At, type PaperObject, type Piece } from './types.ts';

const W = 2.8, DEEP = 2, THIN = 0.08;
const TILE = 0.05;
/** A signal resting on the back page. */
const ON = THIN + TILE / 2 + 0.005;
/** The spine of the open folder, and the slight slope its cover keeps. */
const SPINE = 0.27, COVER = DEEP + THIN / 2;

const still = (id: string, ink: Piece['ink'], size: Piece['size'], at: At, more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [at, at], ...more });
const page = { x: 0, y: 0, w: W - 0.4, h: DEEP - 0.35, ink: 'warm' as const, radius: 0.1 };

const folder = [
  still('back', 'blue', [W, DEEP, THIN], { x: 0, y: THIN / 2, z: 0, rx: FLAT }, { radius: 0.14, marks: [page] }),
  // The tab cut into the back cover.
  still('cut', 'blue', [1.15, 1, THIN], { x: -0.65, y: THIN / 2, z: -DEEP / 2 - 0.501, rx: FLAT }, { radius: [0.16, 0.16, 0, 0] }),
  still('spine', 'blue', [W, SPINE, THIN], { x: 0, y: THIN / 2, z: DEEP / 2 + SPINE / 2 + 0.002, rx: FLAT }, { radius: 0.02 }),
  still('cover', 'blue', [W, COVER, THIN], { x: 0, y: THIN / 2, z: DEEP / 2 + SPINE + COVER / 2 + 0.004, rx: FLAT }, { radius: 0.14, marks: [page] }),
];

const SECONDS = 0.75;
/** A light signal is down at four fifths of its flight. */
const LAND = 0.8 * SECONDS;
const LATER = 0.15;

const signal = (n: number, ink: Piece['ink'], from: At, to: [number, number]): Piece => ({
  id: `signal-${n}`, ink, size: [1.15, 0.72, TILE], radius: 0.1, delay: n * LATER, light: true,
  keys: [from, { x: (from.x + to[0]) / 2, y: 0.6, z: (from.z + to[1]) / 2, rx: FLAT }, { x: to[0], y: ON, z: to[1], rx: FLAT }],
  marks: [
    { x: -0.3, y: 0.08, w: 0.22, h: 0.22, ink: ink === 'blue' ? 'warm' : 'blue', round: true },
    { x: 0.17, y: 0.14, w: 0.5, h: 0.09, ink: ink === 'blue' ? 'warm' : 'blue' },
    { x: 0.08, y: -0.1, w: 0.32, h: 0.09, ink: ink === 'blue' ? 'warm' : 'blue' },
  ],
});

const loose = (x: number, z: number, rz: number): At => ({ x, y: TILE / 2 + 0.002, z, rx: FLAT, rz });

// The orange tab on the last signal, which sticks out past the page.
const marked = signal(3, 'warm', loose(-2.5, 0.45, 0), [0.6, 0.4]);
const TAB = 0.5;
const tab: Piece = {
  ...marked, id: 'tab', ink: 'orange', size: [TAB, 0.44, TILE], radius: [0.02, 0.14, 0.14, 0.02],
  keys: marked.keys.map((key) => ({ ...key, x: key.x + 0.575 + TAB / 2 + 0.002, rz: 0 })),
  marks: [{ x: 0.02, y: 0, w: 0.24, h: 0.09, ink: 'warm' }],
};

/** The facing page, and how far the top of a written line stands proud of it. */
const SHEET = 0.104, PROUD = 0.04, THICK = 0.04, FROM = -1;
const DRAW = 0.35;

// A line starts tilted under the page, hinged at its left end, and rises level,
// so that only its length above the page shows: it is drawn from left to right.
const line = (n: number, z: number, long: number, ink: Piece['ink']): Piece => ({
  id: `line-${n}`, ink, size: [long, THICK, 0.13], radius: 0.015,
  delay: n * LATER + LAND, seconds: DRAW, from: n * LATER + LAND,
  keys: [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 1].map((part, i, all): At => {
    const tilt = i === all.length - 1 ? 0 : Math.asin(PROUD / (long * part));
    return { x: FROM + (long / 2) * Math.cos(tilt), y: SHEET + PROUD - THICK / 2 - (long / 2) * Math.sin(tilt), z, rz: -tilt };
  }),
});

export const object: PaperObject = {
  turn: 0.18,
  seconds: SECONDS,
  pieces: [
    ...folder,
    signal(0, 'pale', loose(-2.15, -0.8, 0.3), [-0.6, -0.4]),
    signal(1, 'blue', loose(2.15, 0.15, -0.35), [0.6, -0.4]),
    signal(2, 'warm', loose(2.1, -1.1, -0.2), [-0.6, 0.4]),
    marked, tab,
    line(0, 1.78, 1.9, 'blue'), line(1, 2.12, 1.55, 'blue'), line(2, 2.46, 1.75, 'blue'), line(3, 2.8, 1.2, 'orange'),
  ],
};
