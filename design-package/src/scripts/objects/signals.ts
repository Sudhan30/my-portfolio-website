// Fraud and trust: an open paper case folder with weak signals scattered round
// it. They stack up on the back cover, the folder closes over them, and the
// signals stay in view at its edges, one of them with an orange tab.
import { FLAT, type At, type PaperObject, type Piece } from './types.ts';

const W = 2.8, DEEP = 2, THIN = 0.08;
const TILE = 0.05;
const level = (n: number) => THIN + TILE / 2 + 0.004 + n * (TILE + 0.004);
/** The spine is as tall as the closed stack, and the cover rests from its top at a slight angle. */
const SPINE = 0.27, COVER = DEEP + THIN / 2, SLOPE = 0.08;

const folder: Piece = {
  id: 'back', ink: 'blue', size: [W, DEEP, THIN], radius: 0.14,
  keys: [0, 1].map(() => ({ x: 0, y: THIN / 2, z: 0, rx: FLAT })),
  marks: [{ x: 0, y: 0, w: W - 0.4, h: DEEP - 0.35, ink: 'warm', radius: 0.1 }],
};

// The tab cut into the back cover.
const cut: Piece = {
  id: 'cut', ink: 'blue', size: [1.15, 1, THIN], radius: [0.16, 0.16, 0, 0],
  keys: [0, 1].map(() => ({ x: -0.65, y: THIN / 2, z: -DEEP / 2 - 0.501, rx: FLAT })),
};

/** Where the spine and the cover are, `turn` of the way from open flat to shut. */
const hinge = (turn: number) => {
  const up = Math.min(1, turn * 2) * (Math.PI / 2);
  const base = DEEP / 2 + Math.sin(up) * (THIN / 2);
  return { up, base, y: THIN / 2 + Math.sin(up) * (SPINE + THIN / 2), z: base + Math.cos(up) * SPINE };
};
const TURNS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
const closing = { delay: 0.85, seconds: 0.65 };

const spine: Piece = {
  id: 'spine', ink: 'blue', size: [W, SPINE, THIN], radius: 0.02, ...closing,
  keys: TURNS.map((turn): At => {
    const { up, base } = hinge(turn);
    return { x: 0, y: THIN / 2 + Math.sin(up) * (SPINE / 2), z: base + Math.cos(up) * (SPINE / 2) + 0.002, rx: FLAT + up };
  }),
};

const cover: Piece = {
  id: 'cover', ink: 'blue', size: [W, COVER, THIN], radius: 0.14, ...closing,
  keys: TURNS.map((turn): At => {
    const { y, z } = hinge(turn), swung = turn * (Math.PI - SLOPE);
    return { x: 0, y: y + Math.sin(swung) * (COVER / 2), z: z + Math.cos(swung) * (COVER / 2) + 0.004, rx: FLAT - swung };
  }),
  marks: [
    { x: 0, y: 0, w: W - 0.4, h: DEEP - 0.35, ink: 'warm', radius: 0.1 },
    { x: -0.45, y: -0.1, w: 1.2, h: 0.36, ink: 'warm', back: true },
    { x: -0.6, y: 0.3, w: 0.9, h: 0.12, ink: 'pale', back: true },
  ],
};

const signal = (n: number, ink: Piece['ink'], from: At, to: [number, number]): Piece => ({
  id: `signal-${n}`, ink, size: [1.15, 0.72, TILE], radius: 0.1, delay: n * 0.12, seconds: 0.75, light: true,
  keys: [from, { x: (from.x + to[0]) / 2, y: 1.2, z: (from.z + to[1]) / 2, rx: FLAT }, { x: to[0], y: level(n), z: to[1], rx: FLAT, rz: n === 3 ? 0 : (n - 1) * 0.06 }],
  marks: [
    { x: -0.3, y: 0.08, w: 0.22, h: 0.22, ink: ink === 'blue' ? 'warm' : 'blue', round: true },
    { x: 0.17, y: 0.14, w: 0.5, h: 0.09, ink: ink === 'blue' ? 'warm' : 'blue' },
    { x: 0.08, y: -0.1, w: 0.32, h: 0.09, ink: ink === 'blue' ? 'warm' : 'blue' },
  ],
});

const loose = (x: number, z: number, rz: number): At => ({ x, y: TILE / 2 + 0.002, z, rx: FLAT, rz });

// The orange tab on the last signal, which sticks out of the closed folder.
const marked = signal(3, 'warm', loose(-2.5, 0.45, 0), [1.15, 0.1]);
const TAB = 0.5;
const tab: Piece = {
  ...marked, id: 'tab', ink: 'orange', size: [TAB, 0.44, TILE], radius: [0.02, 0.14, 0.14, 0.02],
  keys: marked.keys.map((key) => ({ ...key, x: key.x + 0.575 + TAB / 2 + 0.002, rz: 0 })),
  marks: [{ x: 0.02, y: 0, w: 0.24, h: 0.09, ink: 'warm' }],
};

export const object: PaperObject = {
  turn: 0.18,
  margin: 1.06,
  seconds: 0.75,
  pieces: [
    folder, cut, spine, cover,
    signal(0, 'pale', loose(-2.15, -0.8, 0.3), [1.2, -0.3]),
    signal(1, 'blue', loose(2.15, 0.15, -0.35), [0.1, -1]),
    signal(2, 'warm', loose(2.1, -1.1, -0.2), [1.05, 0.55]),
    marked, tab,
  ],
};
