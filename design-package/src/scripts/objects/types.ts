// A paper object is a list of thick pieces, each with the poses it passes through
// when its action plays. Pure data (no three.js), so every pose can be tested.
import type { Kind } from '../crew/agents.ts';
import type { Pose, Size } from '../stage/formation.ts';

export type Ink = 'blue' | 'pale' | 'warm' | 'mist' | 'orange' | 'navy';

export interface At { x: number; y: number; z: number; rx?: number; ry?: number; rz?: number }

/** A thin cut out glued to the front (or back) face of a piece, in the piece's own plane. */
export interface Mark { x: number; y: number; w: number; h: number; ink: Ink; back?: boolean; over?: boolean; round?: boolean; rz?: number; radius?: number; shape?: 'thumb' }

export interface Piece {
  id: string;
  /** Width, height and depth before turning. A slab faces along its depth. */
  size: [number, number, number];
  ink: Ink;
  /** The resting pose first and the pose after the action last. */
  keys: At[];
  /** A drum lies along its depth; a wedge is the tail of a speech bubble. */
  shape?: 'slab' | 'drum' | 'wedge' | 'speech' | 'roof';
  /** A speech outline's tail: where it sits along the bottom, how wide, how far down. */
  tail?: [number, number, number];
  /** Shown only from this second of the action, or only until that one. */
  from?: number;
  until?: number;
  /** Held by an agent until this second of the action, and casting nothing on the table. */
  held?: number;
  /** A light part: it lands a little past its place and lifts under a pointer. */
  light?: boolean;
  /** Pieces of one part are raised and chosen together. */
  part?: string;
  /** Seconds this piece takes, where it differs from the object's. */
  seconds?: number;
  /** Corner radius, or one each: top left, top right, bottom right, bottom left. */
  radius?: number | [number, number, number, number];
  marks?: Mark[];
  /** Seconds before this piece sets off. */
  delay?: number;
}

/** Where an agent's head and eyes are at one second of the action. */
export interface AgentKey {
  at: number;
  /** Degrees past the body's turn, and the chin. */
  head: number;
  chin: number;
  eyes: [number, number];
}

/** A paper agent standing among the pieces, hero size. */
export interface AgentPart {
  id: string;
  kind: Kind;
  /** Where its feet are, and its turn in degrees, as for a piece. */
  x: number;
  z: number;
  body: number;
  /** The resting pose first, the pose after the action last. */
  keys: AgentKey[];
}

/** An agent's head and eyes when the action has run for `seconds`, eased from key to key. */
export function headAt({ keys }: AgentPart, seconds: number): Omit<AgentKey, 'at'> {
  const next = keys.findIndex((key) => key.at > seconds);
  if (next < 1) {
    const { head, chin, eyes } = keys[next ? keys.length - 1 : 0]!;
    return { head, chin, eyes: [...eyes] };
  }
  const a = keys[next - 1]!, b = keys[next]!, raw = (seconds - a.at) / (b.at - a.at);
  const mix = (u: number, v: number) => u + (v - u) * raw * raw * (3 - 2 * raw);
  return { head: mix(a.head, b.head), chin: mix(a.chin, b.chin), eyes: [mix(a.eyes[0], b.eyes[0]), mix(a.eyes[1], b.eyes[1])] };
}

export interface PaperObject {
  agents?: AgentPart[];
  /** The part of a room's stage left under its lowest point, where its shadow needs more than the usual. */
  under?: number;
  /** Room around it in its frame, where the usual would leave it small. */
  margin?: number;
  /** Room kept under it for its shadow, which raises it in the frame. */
  foot?: number;
  /** How far the object is turned on the table. */
  turn: number;
  /** Seconds each piece takes once it sets off. */
  seconds: number;
  pieces: Piece[];
}

/** Laid flat on its back: the front face looks up and the top edge points away. */
export const FLAT = -Math.PI / 2;

export const poseOf = (at: At): Pose => ({ x: at.x, y: at.y, z: at.z, rx: at.rx ?? 0, ry: at.ry ?? 0, rz: at.rz ?? 0, scale: 1, tile: 0 });
export const sizeOf = (piece: Piece): Size => ({ width: piece.size[0], height: piece.size[1], depth: piece.size[2] });

/** A moment just after the action starts, for pieces that change then. */
export const START = 1e-3;

export const visible = (piece: Piece, seconds: number) => seconds >= (piece.from ?? 0) && seconds < (piece.until ?? Infinity);

/** Ease in and out; a light piece arrives a little early, passes its place and settles. */
function ease(raw: number, light?: boolean) {
  const t = light ? Math.min(1, raw / 0.8) : raw;
  if (light && raw > 0.8) return 1 + 0.045 * Math.sin((Math.PI * (raw - 0.8)) / 0.2) * (raw < 1 ? 1 : 0);
  return t * t * (3 - 2 * t);
}

/** Where a piece is when the action has run for `seconds`. */
export function poseAt(object: PaperObject, piece: Piece, seconds: number): Pose {
  const raw = Math.min(1, Math.max(0, (seconds - (piece.delay ?? 0)) / (piece.seconds ?? object.seconds)));
  const leg = ease(raw, piece.light) * (piece.keys.length - 1);
  const from = Math.min(piece.keys.length - 2, Math.floor(leg));
  if (from < 0) return poseOf(piece.keys[0]!);
  const a = poseOf(piece.keys[from]!), b = poseOf(piece.keys[from + 1]!), p = leg - from;
  const mix = (u: number, v: number) => u + (v - u) * p;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z), rx: mix(a.rx, b.rx), ry: mix(a.ry, b.ry), rz: mix(a.rz, b.rz), scale: 1, tile: 0 };
}

export const length = (object: PaperObject) =>
  Math.max(...object.pieces.map((piece) => (piece.delay ?? 0) + (piece.seconds ?? object.seconds)));
