// How the three look at a pointer: the eyes jump there, the head follows part of
// the way, and the eyes come back to the middle of the plate. No three.js.
export const KINDS = ['finder', 'writer', 'checker'] as const;
export type Watcher = (typeof KINDS)[number];

/** How quickly each head turns, and how far its chin drops as the page scrolls away. */
export const PACE: Record<Watcher, number> = { finder: 4.5, writer: 3.6, checker: 5 };
export const SINK: Record<Watcher, number> = { finder: 16, writer: 12, checker: 8 };

/** Where the reader is, in degrees. */
export const READER = { yaw: 0, pitch: 8 } as const;
export interface Gaze { yaw: number; pitch: number; turn: number; nod: number }
export const ahead = (): Gaze => ({ ...READER, turn: 0, nod: 0 });

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const degrees = (across: number) => (Math.atan2(across, 0.6) * 180) / Math.PI;

/** The direction from a head at `head` to `at`, both in halves of the canvas from its middle. */
export const sight = (at: { x: number; y: number }, head: { x: number; y: number }) =>
  ({ yaw: degrees(at.x - head.x), pitch: READER.pitch + degrees(at.y - head.y) });

/** How far a head turns and nods from where its pose holds it, at most `reach` to each side. */
export const follow = (to: { yaw: number; pitch: number }, pose: { head: number; chin: number }, reach = { left: 14, right: 14 }) =>
  ({ turn: clamp((to.yaw - pose.head) * 0.35, -reach.left, reach.right), nod: clamp((to.pitch - pose.chin) * 0.35, -10, 8) });

/**
 * Change a pose so that it looks along `gaze`. `mix` blends the eyes in; `k` fades
 * everything out as a story starts; `sink` lowers the chin.
 */
export function look(pose: { head: number; chin: number; eyes: [number, number]; eyeHeight: number }, gaze: Gaze, mix: number, k = 1, sink = 0) {
  pose.head += gaze.turn * k;
  pose.chin += (gaze.nod - sink) * k;
  // The eyes do what the head has not, from where the head is now.
  const right = clamp((gaze.yaw - pose.head) * 0.00625, -0.2, 0.2), up = clamp((gaze.pitch - pose.chin) * 0.005, -0.1, 0.06);
  const share = mix * k;
  pose.eyes[0] += (right - pose.eyes[0]) * share;
  pose.eyes[1] += (up - pose.eyes[1]) * share;
  pose.eyeHeight += (1 - pose.eyeHeight) * share;
}
