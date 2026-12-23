// The argument, as tables, and one pure function from a time to every pose. No
// three.js, so that it can be tested. Right is +u, forward is +w, heights are
// above the platform, angles are degrees: plus is right, up, toward the reader.
export const DURATION = 4.9;
const RAD = Math.PI / 180;

export const PLACE = { finder: [-1.8, 0.3], writer: [-0.34, -0.95], checker: [1.62, -0.05] } as const;
/** Where the data stands, and on it the answer. */
export const STACK = { u: 0, w: 1.36, high: 0.17 } as const;
export const ANSWER = { w: 1.3, h: 0.9, d: 0.1, y: STACK.high * 3, back: 10 } as const;
/** The ring of the magnifier at rest, over the tick. */
export const RING = { u: 0.44, w: 1.72, y: 0.94 } as const;
/** How far the reader looks down, which the ring faces. */
export const FACE = 0.44 / RAD;
export const SLOT = { y: 1.1, z: 0.49 } as const;
export const SHEET = 0.1;
const TRAY_TURN = 26;
/** Where the `n`th record from the front stands in the finder's tray. */
export const trayed = (n: number) => ({ y: 0.54 + n * 0.12, z: 0.26 - n * 0.19 });
/** How far under its place the next set of records starts. */
const RISE = 0.9;

type Curve = readonly [number, number, number, number] | null;
const STRIKE: Curve = [0.6, 0, 0.9, 0.55];
const GIVE: Curve = [0.1, 0.75, 0.3, 1];
const SETTLE: Curve = [0.6, 0, 0.3, 1];
const LINEAR: Curve = null;

/** A CSS cubic bezier. */
function ease(curve: Curve, x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (!curve) return x;
  const [a, b, c, d] = curve;
  const at = (t: number, p: number, q: number) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3;
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (at(middle, a, c) < x) low = middle;
    else high = middle;
  }
  return at((low + high) / 2, b, d);
}

/** Start, end, how, and the values it ends on. Later rows win where they overlap. */
type Row<T> = readonly [number, number, Curve, Partial<T>];

/** The value of each channel at time `t`: each row carries on from where the last got to. */
function play<T extends Record<string, number>>(rest: T, rows: readonly Row<T>[], t: number): T {
  const out = { ...rest };
  for (const channel of Object.keys(rest) as (keyof T)[]) {
    // Eyes run ahead of their row and are quick.
    const eyes = channel === 'eyeX' || channel === 'eyeY';
    let value: number = rest[channel];
    let row: { from: number; to: number; start: number; end: number; curve: Curve } | null = null;
    const at = (when: number) => (row ? row.from + (row.to - row.from) * ease(row.curve, (when - row.start) / (row.end - row.start)) : value);
    for (const [start, end, curve, values] of rows) {
      const to = values[channel];
      if (to === undefined) continue;
      const begins = eyes ? Math.max(0, start - 0.08) : start;
      if (begins > t) break;
      const from = at(begins);
      value = from;
      row = { from, to, start: begins, end: eyes ? begins + 0.12 : end, curve };
    }
    out[channel] = at(t) as T[keyof T];
  }
  return out;
}

interface Writer extends Record<string, number> { du: number; dw: number; lean: number; body: number; head: number; chin: number; eyeX: number; eyeY: number; eyeHeight: number }
const WRITER: Writer = { du: 0, dw: 0, lean: 3, body: 12, head: 28, chin: 6, eyeX: 0.15, eyeY: 0, eyeHeight: 0.75 };
const writerRows: Row<Writer>[] = [
  [0.05, 0.4, SETTLE, { lean: 0, body: 16, head: 20, chin: -6, eyeX: 0.04, eyeY: -0.1, eyeHeight: 1 }],
  [0.55, 0.72, SETTLE, { head: 32, chin: 4, eyeX: 0.16, eyeY: 0 }],
  [0.72, 0.86, SETTLE, { lean: -4 }],
  [0.86, 1.08, STRIKE, { du: 0.54, dw: 0.44, lean: 8, body: 30, head: 42, chin: 2 }],
  [1.62, 1.84, GIVE, { du: 0.18, dw: 0.1, lean: -10, body: 16, head: 30, chin: 10, eyeX: 0.12, eyeY: -0.03 }],
  [1.84, 2.08, SETTLE, { lean: -4, head: 16, chin: -8, eyeX: 0.02, eyeY: -0.12 }],
  [2.12, 2.45, SETTLE, { du: 0.08, dw: 0.55, lean: 6, body: 26, head: 38, chin: -2, eyeX: 0.16, eyeY: -0.04, eyeHeight: 0.6 }],
  [3.34, 3.66, GIVE, { du: 0.04, dw: 0.1, lean: -4, body: 16, head: 20, chin: -10, eyeX: 0.04, eyeY: -0.12, eyeHeight: 1 }],
  [4.12, 4.38, SETTLE, { lean: 0, chin: -2, eyeX: 0.04, eyeY: -0.06 }],
  [4.5, 4.9, SETTLE, { ...WRITER }],
];

interface Checker extends Record<string, number> { du: number; dw: number; lean: number; forward: number; head: number; chin: number; eyeX: number; eyeY: number; eyeHeight: number }
const CHECKER: Checker = { du: 0, dw: 0, lean: -9, forward: 5, head: -26, chin: -10, eyeX: -0.14, eyeY: -0.08, eyeHeight: 1 };
const checkerRows: Row<Checker>[] = [
  [0, 0.35, SETTLE, { lean: -5, forward: 0, head: -30, chin: 0, eyeX: -0.16, eyeY: -0.02 }],
  [0.55, 0.8, SETTLE, { chin: -6, eyeX: -0.16, eyeY: -0.08 }],
  [0.88, 1.08, SETTLE, { lean: 5, chin: 2, eyeX: -0.16, eyeY: 0 }],
  [1.08, 1.26, GIVE, { du: 0.1, dw: -0.1, lean: 12, head: -34, chin: 10, eyeX: -0.12, eyeY: 0.04 }],
  [1.26, 1.42, SETTLE, { lean: 9, eyeX: -0.16, eyeY: -0.12 }],
  [1.46, 1.66, STRIKE, { lean: -6, head: -40, chin: 2, eyeX: -0.16, eyeY: 0, eyeHeight: 0.75 }],
  [1.7, 2.05, SETTLE, { lean: -3 }],
  [2.12, 2.45, SETTLE, { du: 0.24, dw: -0.3, lean: -12, chin: 8, eyeX: -0.16, eyeY: 0.04, eyeHeight: 0.6 }],
  [3.34, 3.66, GIVE, { du: 0.08, dw: -0.05, lean: 3, head: -30, chin: -8, eyeX: -0.15, eyeY: -0.12, eyeHeight: 1 }],
  [4.16, 4.48, SETTLE, { ...CHECKER }],
];

interface Finder extends Record<string, number> { head: number; chin: number; tilt: number; neck: number; eyeX: number; eyeY: number; eyeHeight: number }
const FINDER: Finder = { head: 24, chin: 8, tilt: 4, neck: 0, eyeX: -0.15, eyeY: 0, eyeHeight: 1 };
const nod = (at: number): Row<Finder>[] => [
  [at, at + 0.08, STRIKE, { chin: -14, neck: -0.12 }],
  [at + 0.1, at + 0.24, SETTLE, { chin: -6, neck: 0 }],
];
const finderRows: Row<Finder>[] = [
  [0.1, 0.45, SETTLE, { head: 32, chin: 4, tilt: 0, eyeX: 0.14, eyeY: -0.02 }],
  [0.9, 1.2, SETTLE, { head: 38, eyeX: 0.18, eyeY: 0 }],
  [1.7, 2.02, SETTLE, { head: 30, chin: -6, eyeX: 0.1, eyeY: -0.1 }],
  [2.2, 2.45, SETTLE, { head: 38, chin: 6, eyeX: 0.16, eyeY: 0.02 }],
  [2.46, 2.64, SETTLE, { head: 24, chin: 8, eyeX: -0.15, eyeY: 0 }],
  [2.98, 3.08, SETTLE, { head: 34, eyeX: 0.12, eyeY: -0.1 }],
  ...nod(3.04), ...nod(3.3), ...nod(3.56),
  [4.12, 4.38, SETTLE, { chin: 2, eyeX: 0.12, eyeY: -0.04 }],
  [4.56, 4.9, SETTLE, { ...FINDER }],
];
/** The one blink, while nothing else moves. */
const blink = (t: number) => 1 - 0.88 * Math.max(0, Math.min(1, (0.08 - Math.abs(t - 2.91)) / 0.035));

export type Vec = [number, number, number];
/** Turn about the upright, then lean on the stage to the right. */
function tip([x, y, z]: Vec, turn: number, lean: number): Vec {
  const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), l = Math.cos(lean * RAD), m = Math.sin(lean * RAD);
  const u = x * c + z * s, w = z * c - x * s;
  return [u * l + y * m, y * l - u * m, w];
}

/** How far the writer's box must rise so that its lowest rounded corner touches the ground. */
export function writerLift(body: number, lean: number) {
  let low = Infinity;
  for (const x of [-0.64, 0.64]) for (const z of [-0.48, 0.48]) low = Math.min(low, tip([x, 0.14, z], body, lean)[1] - 0.14);
  return -low;
}

/** A sheet of the answer: the middle of its lower edge, and how it is turned. */
export interface Card { show: boolean; u: number; w: number; y: number; turn: number; back: number; roll: number; tick: [number, number] }

/** A point of the writer, on the stage. */
function onWriter(state: Writer, point: Vec): Vec {
  const [u, y, w] = tip(point, state.body, state.lean);
  return [PLACE.writer[0] + state.du + u, writerLift(state.body, state.lean) + y, PLACE.writer[1] + state.dw + w];
}

/** The sheet while the writer holds it: out of the slot flat, then down on its chest. */
function held(t: number): Omit<Card, 'show' | 'tick'> {
  const state = play(WRITER, writerRows, t);
  // Flat is a lean back of 90: the far edge stays at the slot.
  const out = SHEET + (ANSWER.h - SHEET) * ease(SETTLE, (t - 0.2) / 0.3);
  const back = t < 0.66 ? 90 * (1 - ease(STRIKE, (t - 0.5) / 0.16)) : 5 * ease(GIVE, (t - 0.66) / 0.14);
  const hang = ease(STRIKE, (t - 0.5) / 0.16);
  const top = SLOT.z + 0.05 * hang - (ANSWER.h - out) * (1 - hang);
  const foot: Vec = [0, SLOT.y - ANSWER.h * Math.cos(back * RAD), top + ANSWER.h * Math.sin(back * RAD)];
  const [u, y, w] = onWriter(state, foot);
  return { u, y, w, turn: state.body, back, roll: state.lean };
}

const mix = (a: number, b: number, p: number) => a + (b - a) * p;

function card(t: number): Card {
  const tick: [number, number] = [ease(LINEAR, (t - 4.5) / 0.05), ease(LINEAR, (t - 4.55) / 0.11)];
  if (t < 0.2) return { ...held(0.2), show: false, tick };
  if (t < 1.62) return { ...held(t), show: true, tick };
  const let_go = held(1.62);
  const away = ease(GIVE, (t - 1.62) / 0.32), drop = ease(STRIKE, (t - 1.62) / 0.08);
  let u = mix(let_go.u, STACK.u, away), w = mix(let_go.w, 1.8, away), y = mix(let_go.y, 0, drop);
  const roll = mix(let_go.roll, 0, drop);
  let back = mix(let_go.back, 90, ease(STRIKE, (t - 1.66) / 0.28));
  let turn = mix(let_go.turn, -5, ease(SETTLE, (t - 1.66) / 0.28));
  turn = mix(turn, 0, ease(LINEAR, (t - 3.22) / 0.62));
  // One record higher each time another slides under it.
  for (const at of [3.22, 3.48, 3.74]) y += STACK.high * ease(GIVE, (t - at) / 0.1);
  const stand = ease(GIVE, (t - 4.12) / 0.26);
  back = mix(back, ANSWER.back, stand);
  w = mix(w, STACK.w, stand);
  return { show: true, u, w, y, turn, back, roll, tick };
}

/** A record on its way from the tray: tipped onto its face, and grown by `grow`. */
export interface Flight { show: boolean; u: number; w: number; y: number; turn: number; tip: number; grow: number }

/** The front record of the tray first: over the wall, down beside the stack, and under the answer. */
function record(n: number, t: number): Flight {
  const leaves = 3.1 + n * 0.26;
  const fly = Math.max(0, Math.min(1, (t - leaves) / 0.16)), slide = ease(GIVE, (t - leaves - 0.16) / 0.13);
  const { y, z } = trayed(n);
  const [fu, , fw] = tip([0, 0, z], TRAY_TURN, 0);
  return {
    show: t >= leaves,
    u: mix(mix(PLACE.finder[0] + fu, -1.38, fly), STACK.u, slide),
    w: mix(PLACE.finder[1] + fw, STACK.w, fly),
    y: mix(y, (n + 0.5) * STACK.high, fly) + 2 * fly * (1 - fly),
    turn: mix(TRAY_TURN, 0, fly),
    tip: 90 * fly,
    grow: fly,
  };
}

export interface Glass { u: number; w: number; y: number; turn: number; back: number }
type Spot = readonly [number, number, number];

/** Where the ring hangs: beside the checker's foot, and moving with it. */
function hanging(t: number): Spot {
  const state = play(CHECKER, checkerRows, t);
  return [PLACE.checker[0] + state.du - 0.15, PLACE.checker[1] + state.dw + 1, 0.56];
}

function glass(t: number): Glass {
  const rest = [RING.u, RING.w, RING.y] as const;
  const between = (a: Spot, b: Spot, p: number, forward = 0, up = 0): Spot => {
    const arc = 4 * p * (1 - p);
    return [mix(a[0], b[0], p), mix(a[1], b[1], p) + forward * arc, mix(a[2], b[2], p) + up * arc];
  };
  let turn = 0, back = FACE;
  let at: Spot = between(rest, hanging(t), ease(SETTLE, t / 0.35), 0, 0.12);
  if (t >= 1.08) {
    const swing = ease(GIVE, (t - 1.08) / 0.18) * (1 - ease(SETTLE, (t - 1.26) / 0.2));
    at = [at[0] + 0.12 * swing, at[1], at[2] + 0.1 * swing];
  }
  if (t >= 1.46) {
    const hit: Spot = [0.76, 0.06, 0.58], bounce: Spot = [1.62, 1, 0.74];
    const strike = ease(STRIKE, (t - 1.46) / 0.12), off = ease(GIVE, (t - 1.62) / 0.1), home = ease(SETTLE, (t - 1.9) / 0.3);
    at = t < 1.62 ? between(hanging(1.46), hit, strike, 0, 0.16) : between(between(hit, bounce, off, 0.12), hanging(t), home);
    const flat = t < 1.62 ? strike : 1 - off;
    turn = 30 * flat;
    back = mix(FACE, 5, flat);
  }
  if (t >= 4.18) at = between(hanging(t), rest, ease(SETTLE, (t - 4.18) / 0.3), 0.2, 0.4);
  return { u: at[0], w: at[1], y: at[2], turn, back };
}

export interface Pose {
  writer: ReturnType<typeof writerPose>;
  checker: ReturnType<typeof checkerPose>;
  finder: ReturnType<typeof finderPose>;
  /** The finished answer and its data, as far as they have sunk. */
  old: { show: boolean; sink: number };
  card: Card;
  records: Flight[];
  /** The records in the tray: how many have left, and how far under their places the next ones are. */
  tray: { gone: number; under: number };
  /** How much of the line lies on the top, and up the front of the stack. */
  line: { top: number; front: number };
}

function writerPose(t: number) {
  const s = play(WRITER, writerRows, t);
  const sheet = t < 0.2 ? SHEET : SHEET * ease(SETTLE, (t - 4.66) / 0.24);
  return {
    u: PLACE.writer[0] + s.du, w: PLACE.writer[1] + s.dw, lean: s.lean, body: s.body, head: s.head, chin: s.chin,
    eyes: [s.eyeX, s.eyeY] as [number, number], eyeHeight: s.eyeHeight, sheet,
  };
}

function checkerPose(t: number) {
  const s = play(CHECKER, checkerRows, t), ring = glass(t);
  return {
    u: PLACE.checker[0] + s.du, w: PLACE.checker[1] + s.dw, lean: s.lean, forward: s.forward, head: s.head, chin: s.chin,
    eyes: [s.eyeX, s.eyeY] as [number, number], eyeHeight: s.eyeHeight,
    ring: [ring.u, ring.w, ring.y] as [number, number, number], glass: [ring.turn, ring.back] as [number, number],
  };
}

function finderPose(t: number) {
  const s = play(FINDER, finderRows, t);
  return {
    u: PLACE.finder[0], w: PLACE.finder[1], body: TRAY_TURN, head: s.head, chin: s.chin, tilt: s.tilt, neck: s.neck,
    eyes: [s.eyeX, s.eyeY] as [number, number], eyeHeight: s.eyeHeight * blink(t),
  };
}

/** Every pose at `seconds`. Before the start and after the end it is the resting pose. */
export function pose(seconds: number): Pose {
  const t = seconds >= DURATION ? 0 : Math.max(0, seconds);
  return {
    writer: writerPose(t),
    checker: checkerPose(t),
    finder: finderPose(t),
    old: { show: t < 0.35, sink: 1.45 * ease(SETTLE, t / 0.35) },
    card: card(t),
    records: [0, 1, 2].map((n) => record(n, t)),
    tray: t < 4.2 ? { gone: [3.1, 3.36, 3.62].filter((at) => t >= at).length, under: 0 } : { gone: 0, under: RISE * (1 - ease(SETTLE, (t - 4.2) / 0.26)) },
    line: {
      top: t < 1 ? 1 - ease(LINEAR, t / 0.22) : ease(LINEAR, (t - 3.92) / 0.14),
      front: t < 1 ? 1 - ease(LINEAR, t / 0.22) : ease(LINEAR, (t - 4.06) / 0.06),
    },
  };
}
