// Private, on device AI: a phone lying flat with a voice wave standing on it.
// Speaking lays the strips down as lines of text; nothing leaves the phone.
import { FLAT, type PaperObject, type Piece } from './types.ts';

const BODY = 0.22;
/** The top of the screen sheet. */
const GLASS = BODY + 0.028;
const THIN = 0.17;
const WAVE = [0.5, 0.95, 1.5, 1.05, 1.75, 0.85, 0.45];

const phone: Piece = {
  id: 'phone', ink: 'blue', size: [2.5, 4.1, BODY], radius: 0.38,
  keys: [{ x: 0, y: BODY / 2 + 0.001, z: 0, rx: FLAT }, { x: 0, y: BODY / 2 + 0.001, z: 0, rx: FLAT }],
  marks: [
    { x: 0, y: 0, w: 2.2, h: 3.4, ink: 'warm', radius: 0.22 },
    { x: 0, y: 1.88, w: 0.6, h: 0.1, ink: 'pale' },
    { x: 0, y: -1.88, w: 0.18, h: 0.18, ink: 'pale', round: true },
  ],
};

const strip = (long: number, n: number): Piece => ({
  id: `strip-${n}`, ink: n === 4 ? 'orange' : n % 2 ? 'pale' : 'blue', size: [THIN, long, THIN], radius: THIN / 2, delay: n * 0.08, light: true,
  keys: [
    { x: -0.81 + n * 0.27, y: GLASS + long / 2 + 0.003, z: 0 },
    { x: (-0.81 + n * 0.27 - 0.9 + long / 2) / 2, y: GLASS + long / 2 + 0.5, z: (-1.25 + n * 0.41) / 2, rz: Math.PI / 4 },
    { x: -0.9 + long / 2, y: GLASS + THIN / 2 + 0.003, z: -1.25 + n * 0.41, rz: Math.PI / 2 },
  ],
});

export const object: PaperObject = { turn: 0.3, seconds: 1.1, pieces: [phone, ...WAVE.map(strip)] };
