// Small words for laying out a still. Places are given as seen: `u` runs across
// the view, `w` comes towards the viewer and `y` is height off the table.
import { VIEW } from '../../src/scripts/stage/formation.ts';
import { FLAT, type At, type Mark, type Piece } from '../../src/scripts/objects/types.ts';

export const NAVY = '#18335c';
export const LIGHT = '#ffffff';

const COS = Math.cos(VIEW.azimuth), SIN = Math.sin(VIEW.azimuth);
export const at = (u: number, w: number, y: number, more: Partial<At> = {}): At => ({
  ...more, x: u * COS + w * SIN, y, z: w * COS - u * SIN, ry: VIEW.azimuth + (more.ry ?? 0),
});

export const piece = (id: string, ink: Piece['ink'], size: Piece['size'], place: At, more: Partial<Piece> = {}): Piece =>
  ({ id, ink, size, keys: [place], ...more });

const LEAN = -0.3;
/** A card standing on the table (or `lift` above it), leaning back a little. */
export function card(id: string, ink: Piece['ink'], width: number, height: number, u: number, w: number, more: Partial<Piece> = {}, lift = 0): Piece {
  const deep = 0.16;
  const y = lift + (height * Math.cos(LEAN) + deep * Math.sin(-LEAN)) / 2 + 0.002;
  return piece(id, ink, [width, height, deep], at(u, w, y, { rx: LEAN }), { radius: 0.1, ...more });
}

/** The same piece turned on the spot, so that a side face shows. */
export const turned = (one: Piece, angle: number): Piece => ({ ...one, keys: one.keys.map((key) => ({ ...key, ry: (key.ry ?? 0) + angle })) });

/** A slab lying on the table: `width` across the view and `deep` towards the viewer. */
export const flat = (id: string, ink: Piece['ink'], width: number, deep: number, u: number, w: number, thick = 0.07, more: Partial<Piece> = {}, y = thick / 2 + 0.002): Piece =>
  piece(id, ink, [width, deep, thick], at(u, w, y, { rx: FLAT }), { radius: 0.05, ...more });

type Spot = [number, number];

/** A paper strip lying on the table from one spot to another. */
export function strip(id: string, from: Spot, to: Spot, ink: Piece['ink'] = 'pale', wide = 0.26, y = 0.04): Piece {
  const a = at(...from, 0), b = at(...to, 0);
  return piece(id, ink, [Math.hypot(b.x - a.x, b.z - a.z) + wide * 0.5, wide, 0.06],
    { x: (a.x + b.x) / 2, y, z: (a.z + b.z) / 2, rx: FLAT, ry: Math.atan2(a.z - b.z, b.x - a.x) }, { radius: wide / 2 });
}

/** A flat arrowhead at `to`, pointing away from `from`. */
export function head(id: string, from: Spot, to: Spot, ink: Piece['ink'] = 'blue', size = 0.5): Piece {
  const a = at(...from, 0), b = at(...to, 0);
  return piece(id, ink, [size, size * 0.8, 0.12], { x: b.x, y: 0.07, z: b.z, rx: FLAT, ry: Math.atan2(a.x - b.x, a.z - b.z) }, { shape: 'roof' });
}

export const bar = (x: number, y: number, w: number, ink: Mark['ink'], h = 0.11): Mark => ({ x, y, w, h, ink });
export const dot = (x: number, y: number, size: number, ink: Mark['ink']): Mark => ({ x, y, w: size, h: size, ink, round: true });
export const check = (x: number, y: number, ink: Mark['ink'], s = 1): Mark[] => [
  { x: x - 0.09 * s, y: y - 0.03 * s, w: 0.18 * s, h: 0.09 * s, ink, rz: -Math.PI / 4, over: true },
  { x: x + 0.07 * s, y: y + 0.02 * s, w: 0.34 * s, h: 0.09 * s, ink, rz: Math.PI / 4, over: true },
];

/** Words printed on the front of a piece. */
export interface Label { on: string; text: string; size?: number; x?: number; y?: number; ink?: string; /** `x` is where the words start, not their middle. */ start?: boolean }

/** A drum standing on the table, one layer of a stack or a plinth. */
export const disc = (id: string, ink: Piece['ink'], across: number, thick: number, u: number, w: number, y: number, more: Partial<Piece> = {}): Piece =>
  piece(id, ink, [across, across, thick], at(u, w, y, { rx: FLAT }), { shape: 'drum', ...more });

/** A small name plate standing on the table. */
export const plate = (id: string, text: string, width: number, u: number, w: number): { piece: Piece; label: Label } => ({
  piece: card(id, 'warm', width, 0.62, u, w), label: { on: id, text, size: 0.38 },
});
