// AI projects: an open notebook with notes scattered round it. They gather onto
// the page and become one highlighted answer.
import { FLAT, type At, type PaperObject, type Piece } from './types.ts';

const flat = (id: string, ink: Piece['ink'], size: Piece['size'], x: number, y: number, more: Partial<Piece> = {}): Piece => {
  const at = { x, y, z: 0, rx: FLAT };
  return { id, ink, size, keys: [at, at], ...more };
};
const PAGE = 0.17;

const rules: Piece['marks'] = [0.55, 0.25, -0.05, -0.35].map((y) => ({ x: 0, y, w: 1.1, h: 0.07, ink: 'pale' as const }));

const GATHER = 1.15;
const note = (n: number, ink: Piece['ink'], from: At): Piece => ({
  id: `note-${n}`, ink, size: [0.95, 0.62, 0.06], radius: 0.07, delay: n * 0.1, seconds: 0.8, light: true, until: GATHER,
  keys: [from, { x: (from.x + 0.78) / 2, y: 1.15, z: from.z / 2, rx: FLAT }, { x: 0.78, y: PAGE + 0.032 + n * 0.064, z: 0.05, rx: FLAT, rz: (n - 1.5) * 0.08 }],
  marks: [
    { x: -0.06, y: 0.1, w: 0.62, h: 0.08, ink: ink === 'blue' ? 'warm' : 'blue' },
    { x: -0.16, y: -0.1, w: 0.42, h: 0.08, ink: ink === 'blue' ? 'warm' : 'blue' },
  ],
});
const loose = (x: number, z: number, rz: number): At => ({ x, y: 0.032, z, rx: FLAT, rz });

// It lies on the right page and swings up on its bottom edge, leaning back.
const TALL = 1.3, LEAN = 0.6, HINGE = { y: PAGE + 0.034, z: 0.4 };
const answer: Piece = {
  id: 'answer', ink: 'warm', size: [1.35, TALL, 0.1], radius: 0.1, from: GATHER, delay: GATHER, seconds: 0.55, light: true,
  keys: [0, 0.25, 0.5, 0.75, 1].map((turn): At => {
    const up = turn * (Math.PI / 2 - LEAN);
    return { x: 0.78, y: HINGE.y + (Math.sin(up) * TALL) / 2, z: HINGE.z - (Math.cos(up) * TALL) / 2, rx: FLAT + up };
  }),
  marks: [
    { x: 0, y: 0.26, w: 1.1, h: 0.3, ink: 'orange' },
    { x: -0.02, y: -0.14, w: 1.06, h: 0.09, ink: 'blue' }, { x: -0.19, y: -0.36, w: 0.72, h: 0.09, ink: 'blue' },
  ],
};

export const object: PaperObject = {
  turn: 0.14,
  margin: 1.1,
  seconds: 0.8,
  pieces: [
    flat('cover', 'blue', [3.35, 2.25, 0.08], 0, 0.042, { radius: 0.12 }),
    flat('left-page', 'warm', [1.52, 2.05, 0.08], -0.78, 0.126, { radius: 0.06, marks: rules }),
    flat('right-page', 'warm', [1.52, 2.05, 0.08], 0.78, 0.126, {
      radius: 0.06, marks: [-0.6, -0.82].map((y) => ({ x: 0, y, w: 1.1, h: 0.07, ink: 'pale' as const })),
    }),
    note(0, 'pale', loose(-2.3, 0.75, 0.35)),
    note(1, 'blue', loose(2.28, -0.45, -0.3)),
    note(2, 'mist', loose(-2.25, -0.6, -0.2)),
    note(3, 'pale', loose(2.26, 0.8, 0.22)),
    answer,
  ],
};
