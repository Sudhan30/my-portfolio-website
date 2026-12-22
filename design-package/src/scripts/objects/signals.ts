// Fraud and trust: an open case folder with weak signals scattered round it.
// They gather into a stack, the folder closes, and an orange tab is raised for
// the reviewer. The signals still show at the edges of the closed folder.
import { FLAT, type At, type PaperObject, type Piece } from './types.ts';

const W = 2.8, DEEP = 2, THIN = 0.12;
const TILE = 0.11;
/** The stack of signals on the back board, and the closed cover above it. */
const level = (n: number) => THIN + TILE / 2 + 0.004 + n * (TILE + 0.004);
const SHUT = level(3) + TILE / 2 + THIN / 2 + 0.01;

const folder: Piece = {
  id: 'back', ink: 'blue', size: [W, DEEP, THIN], radius: 0.14,
  keys: [{ x: 0, y: THIN / 2, z: 0, rx: FLAT }, { x: 0, y: THIN / 2, z: 0, rx: FLAT }],
  marks: [{ x: 0, y: 0, w: W - 0.4, h: DEEP - 0.35, ink: 'warm', radius: 0.1 }],
};

// The divider tab that makes it read as a folder.
const flap: Piece = {
  id: 'flap', ink: 'blue', size: [0.34, 0.8, THIN], radius: 0.12,
  keys: [0, 1].map(() => ({ x: W / 2 + 0.172, y: THIN / 2, z: -0.4, rx: FLAT })),
};

// The cover swings about the back edge, from lying open behind to shut.
const swing = (turn: number): At => {
  const along = DEEP / 2;
  return {
    x: 0,
    y: THIN / 2 + (SHUT - THIN / 2) * Math.min(1, turn * 2) + Math.sin(turn * Math.PI) * along,
    z: -DEEP / 2 - Math.cos(turn * Math.PI) * along - (turn === 0 ? 0.03 : 0),
    rx: FLAT + turn * Math.PI,
  };
};

const cover: Piece = {
  id: 'cover', ink: 'blue', size: [W, DEEP, THIN], radius: 0.14, delay: 0.85, seconds: 0.65,
  keys: [0, 0.25, 0.5, 0.75, 1].map(swing),
  marks: [
    { x: 0, y: 0, w: W - 0.4, h: DEEP - 0.35, ink: 'warm', radius: 0.1 },
    { x: -0.5, y: 0.15, w: 1.1, h: 0.34, ink: 'warm', back: true },
    { x: -0.62, y: -0.22, w: 0.86, h: 0.11, ink: 'pale', back: true },
  ],
};

const signal = (n: number, ink: Piece['ink'], from: At, to: [number, number]): Piece => ({
  id: `signal-${n}`, ink, size: [1.15, 0.72, TILE], radius: 0.1, delay: n * 0.12, seconds: 0.75, light: true,
  keys: [from, { x: (from.x + to[0]) / 2, y: 1.2, z: (from.z + to[1]) / 2, rx: FLAT }, { x: to[0], y: level(n), z: to[1], rx: FLAT, rz: (n - 1.5) * 0.05 }],
  marks: [
    { x: -0.3, y: 0.08, w: 0.22, h: 0.22, ink: ink === 'blue' ? 'warm' : 'blue', round: true },
    { x: 0.17, y: 0.14, w: 0.5, h: 0.09, ink: ink === 'blue' ? 'warm' : 'blue' },
    { x: 0.08, y: -0.1, w: 0.32, h: 0.09, ink: ink === 'blue' ? 'warm' : 'blue' },
  ],
});

const loose = (x: number, z: number, rz: number): At => ({ x, y: TILE / 2 + 0.002, z, rx: FLAT, rz });

const tab: Piece = {
  id: 'tab', ink: 'orange', size: [0.62, 0.56, 0.1], radius: 0.12, delay: 1.45, seconds: 0.35, from: 1.45, light: true,
  keys: [{ x: 0.82, y: SHUT, z: -0.6 }, { x: 0.82, y: SHUT + THIN / 2 + 0.282, z: -0.6 }],
  marks: [{ x: 0, y: 0.04, w: 0.28, h: 0.09, ink: 'warm' }],
};

export const object: PaperObject = {
  turn: 0.18,
  seconds: 0.75,
  pieces: [
    folder, flap, cover,
    signal(0, 'pale', loose(-2.25, 0.75, 0.3), [1.1, -0.35]),
    signal(1, 'warm', loose(2.35, 0.1, -0.35), [-0.95, 0.82]),
    signal(2, 'blue', loose(-2.2, -0.75, -0.2), [1.2, 0.45]),
    signal(3, 'warm', loose(1.0, 1.55, 0.18), [0.25, 0.95]),
    tab,
  ],
};
