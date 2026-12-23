import type { AgentPose } from '../../src/scripts/crew/agents.ts';
// The still picture in each row of the list pages. These are only ever rendered
// to files by render.mjs; none of this reaches a visitor.
import type { Mark, Piece } from '../../src/scripts/objects/types.ts';
import { at, bar, card, check, disc, dot, flat, head, NAVY, piece, plate, strip, turned, type Label, LIGHT } from './kit.ts';

export interface Scene {
  pieces: Piece[]; labels: Label[]; margin?: number;
  ring?: { u: number; w: number; y: number; radius: number };
  /** A writer standing in the scene, `size` times its size on the hero. */
  writer?: { size: number; pose: Partial<AgentPose> & { u: number; w: number } };
  /** Where the camera looks and from how far, instead of fitting the pieces. */
  camera?: { u: number; y: number; w: number; distance: number };
}

/** Three signals join one company, which moves onto a call list. */
function sales(): Scene {
  const thick = 0.34;
  const signals = [0, 1, 2].flatMap((n) => {
    const w = (n - 1) * 2.4;
    return [turned(card(`signal-${n}`, 'pale', 2.25, 1.05, -2.7, w, { size: [2.25, 1.05, thick] }), 0.3), strip(`join-${n}`, [-1.7, w], [-0.3, 0.15], 'pale', 0.32)];
  });
  const windows: Mark[] = [-0.3, 0.3].flatMap((x) => [0.52, 0.06].map((y) => ({ x, y, w: 0.36, h: 0.28, ink: 'warm' as const })));
  return {
    pieces: [
      ...signals,
      turned(card('company', 'orange', 1.45, 2, 0, 0.15, { size: [1.45, 2, 0.6], marks: [...windows, { x: 0, y: -0.68, w: 0.38, h: 0.56, ink: 'warm' }] }), 0.35),
      strip('move', [0.7, 0.3], [1.5, 0.3], 'blue', 0.26), head('arrow', [0.7, 0.3], [1.62, 0.3]),
      turned(card('list', 'warm', 2.3, 3.7, 2.95, 0.3, {
        size: [2.3, 3.7, thick], marks: [
          { x: 0, y: 0.62, w: 1.94, h: 0.74, ink: 'orange' }, { ...bar(0.24, 0.62, 1.05, 'warm', 0.16), over: true }, { x: -0.66, y: 0.62, w: 0.32, h: 0.42, ink: 'warm', over: true },
          ...[-0.36, -1.12].flatMap((y) => [dot(-0.68, y, 0.26, 'mist'), bar(0.2, y, 1.15, 'mist', 0.16)]),
        ],
      }), -0.24),
    ],
    labels: [
      ...['Pricing', 'Demo', 'Order'].map((text, n): Label => ({ on: `signal-${n}`, text, size: 0.48 })),
      { on: 'list', text: 'Call list', size: 0.5, y: 1.4 },
    ],
  };
}

/** A round headed figure, for an account. */
const person = (y: number, ink: Mark['ink']): Mark[] => [
  dot(0, y + 0.18, 0.32, ink), { x: 0, y: y - 0.2, w: 0.62, h: 0.32, ink, radius: 0.16 },
];

/** Separate accounts connect to one organization shared across teams. */
function identity(): Scene {
  const accounts = [-2.75, 0, 2.75].flatMap((u, n) => [
    turned(card(`account-${n}`, n === 1 ? 'pale' : 'warm', 2.15, 1.6, u, 2.1, { size: [2.15, 1.6, 0.34], marks: person(0.27, 'blue') }), [0.34, 0.24, -0.26][n]!),
    strip(`join-${n}`, [u, 1.7], [u * 0.3, -1.25], 'blue', 0.24),
  ]);
  return {
    pieces: [
      ...accounts,
      flat('plinth', 'mist', 4.4, 1.2, 0, -1.9, 0.6),
      turned(card('org', 'blue', 4.1, 1.7, 0, -1.9, {
        size: [4.1, 1.7, 0.44], marks: [dot(-1.5, -0.3, 0.3, 'pale'), dot(-1.05, -0.3, 0.3, 'warm'), dot(-0.6, -0.3, 0.3, 'orange'), bar(0.7, -0.3, 1.7, 'pale', 0.14)],
      }, 0.6), 0.16),
    ],
    labels: [
      { on: 'org', text: 'Organization', size: 0.52, y: 0.26, ink: LIGHT },
      ...[0, 1, 2].map((n): Label => ({ on: `account-${n}`, text: 'Account', size: 0.4, y: -0.5 })),
    ],
  };
}

/** Partner visits and orders join one path that ends in agreed credit. */
function attribution(): Scene {
  const visits = plate('visits', 'Visits', 1.5, -2.9, -0.45), orders = plate('orders', 'Orders', 1.6, -2.9, 3.4);
  return {
    pieces: [
      // The partner's storefront and its awning.
      card('shop', 'warm', 1.6, 1.3, -2.9, -2.1, { marks: [{ x: -0.32, y: -0.25, w: 0.44, h: 0.72, ink: 'blue' }, { x: 0.34, y: -0.1, w: 0.52, h: 0.42, ink: 'pale' }] }),
      piece('awning', 'blue', [1.85, 0.6, 0.12], at(-2.9, -1.85, 1.3, { rx: -1.15 }), { radius: 0.08 }),
      piece('parcel', 'mist', [1.3, 0.95, 1], at(-2.9, 1.85, 0.477), { radius: 0.06, marks: [{ x: 0, y: 0, w: 0.24, h: 0.87, ink: 'blue' }] }),
      visits.piece, orders.piece,
      strip('from-visits', [-1.9, -1.4], [-0.3, 0.45], 'blue', 0.34), strip('from-orders', [-1.9, 2.3], [-0.3, 0.45], 'blue', 0.34),
      strip('path', [-0.3, 0.45], [1.25, 0.45], 'blue', 0.42, 0.07), head('arrow', [0, 0.45], [1.45, 0.45], 'blue', 0.75),
      flat('stand', 'blue', 2.1, 1.3, 2.75, 0.45, 0.6),
      piece('seal', 'orange', [1.75, 1.75, 0.28], at(2.75, 0.35, 1.48, { rx: -0.2 }), { shape: 'drum', marks: check(0, 0, 'warm', 2.6) }),
      card('credit', 'warm', 1.7, 0.62, 2.75, 1.45),
    ],
    labels: [visits.label, orders.label, { on: 'credit', text: 'Credit', size: 0.42 }],
  };
}

/** One patient record feeds an agent that serves three role views. */
function patient(): Scene {
  const roles: [string, Mark[]][] = [
    ['Medic', [bar(0, 0, 0.36, 'blue', 0.13), { x: 0, y: 0, w: 0.13, h: 0.36, ink: 'blue' }]],
    ['ER doctor', [[-0.13, 0.18], [0, 0.36], [0.13, 0.26]].map(([x, h]): Mark => ({ x: x!, y: h! / 2 - 0.18, w: 0.09, h: h!, ink: 'blue' }))],
    ['Nurse', check(0, 0, 'blue', 1)],
  ];
  const wide = 3.6, tall = 1.3, apart = 2.95;
  return {
    // Inside 407 x 230 of the picture, so that a phone's crop keeps all of it.
    margin: 1.11,
    // The writer reads to the patient: its head is turned that way.
    writer: { size: 1.3, pose: { u: -0.15, w: 0.1, body: 0, lean: 0, head: -24, chin: -2, eyes: [-0.13, -0.05], eyeHeight: 1, sheet: 0 } },
    pieces: [
      card('record', 'warm', 2, 3.2, -3, 0.2, {
        marks: [
          { x: 0, y: 0.9, w: 0.82, h: 0.26, ink: 'orange' }, { x: 0, y: 0.9, w: 0.26, h: 0.82, ink: 'orange' },
          bar(0, 0.12, 1.45, 'pale', 0.14), bar(-0.22, -0.24, 1, 'pale', 0.14),
        ],
      }),
      strip('feed', [-2, 0.2], [-1.6, 0.2], 'blue', 0.24), head('arrow', [-1.9, 0.2], [-1.42, 0.2]),
      ...roles.flatMap(([, icon], n) => {
        const w = 0.2 + (n - 1) * apart;
        return [
          strip(`serve-${n}`, [0.7, 0.2], [1.5, w], 'pale', 0.28),
          card(`role-${n}`, n === 1 ? 'pale' : 'warm', wide, tall, 3.15, w, { marks: icon.map((mark) => ({ ...mark, x: mark.x - 1.4 })) }),
        ];
      }),
    ],
    labels: [
      { on: 'record', text: 'Patient', size: 0.52, y: -0.98 },
      // Every role starts its words at the same place, clear of its icon.
      ...roles.map(([text], n): Label => ({ on: `role-${n}`, text, size: 0.52, x: -1.04, start: true })),
    ],
  };
}

/** Two descriptions of a problem link to one address. */
function housing(): Scene {
  const address = plate('address', 'Address', 2.3, 0, -0.35);
  const bubble = (id: string, ink: Piece['ink'], u: number, tail: number) =>
    piece(id, ink, [3.4, 1.35, 0.24], at(u, 2.7, 1.3, { rx: -0.3 }), { shape: 'speech', radius: 0.3, tail: [tail, 0.7, 0.6] });
  return {
    pieces: [
      card('house', 'warm', 2.8, 2.3, 0, -1.7, {
        size: [2.8, 2.3, 0.7], marks: [
          { x: 0, y: -0.5, w: 0.62, h: 1.25, ink: 'orange' }, { x: -0.9, y: 0.25, w: 0.56, h: 0.62, ink: 'pale' }, { x: 0.9, y: 0.25, w: 0.56, h: 0.62, ink: 'pale' },
        ],
      }),
      piece('roof', 'blue', [3.4, 1.5, 1], at(0, -2.05, 2.93, { rx: -0.3 }), { shape: 'roof' }),
      { ...address.piece },
      bubble('tenant', 'blue', -2.45, 0.7), bubble('inspector', 'pale', 2.45, -0.7),
      strip('from-tenant', [-1.75, 2.45], [-0.6, -0.05], 'blue', 0.28), strip('from-inspector', [1.75, 2.45], [0.6, -0.05], 'blue', 0.28),
    ],
    labels: [
      { ...address.label, size: 0.46 },
      { on: 'tenant', text: 'Cold radiators', size: 0.45, ink: LIGHT },
      { on: 'inspector', text: 'No heat', size: 0.5 },
    ],
    // The speech tails hang below what the camera measures.
    margin: 1.09,
  };
}

/** A verifier catches two overlapping shifts in a schedule. */
function schedule(): Scene {
  const row = (n: number) => -1.4 + n * 1.4;
  const shift = (id: string, ink: Piece['ink'], from: number, to: number, w: number) =>
    flat(id, ink, to - from, 0.62, (from + to) / 2, w, 0.2, { radius: 0.14 }, 0.23);
  // The hours the two shifts share, marked on each.
  const clash = (n: number, w: number) => flat(`clash-${n}`, 'orange', 0.95, 0.62, 0.05, w, 0.08, { radius: 0.05 }, 0.37);
  const early = row(1) - 0.36, late = row(1) + 0.36;
  return {
    pieces: [
      flat('board', 'warm', 6.6, 4.4, 0, 0, 0.12, { radius: 0.16 }),
      ...[0, 1].map((n) => flat(`rule-${n}`, 'mist', 6.2, 0.07, 0, row(n) + 0.7, 0.02, {}, 0.135)),
      shift('early', 'pale', -2.8, -0.5, row(0)), shift('later', 'pale', 0.4, 2.6, row(0)),
      shift('first', 'blue', -2.7, 0.52, early), clash(0, early),
      shift('second', 'blue', -0.42, 2.7, late), clash(1, late),
      shift('other', 'pale', -2, 0.2, row(2)), shift('last', 'pale', 1.1, 2.8, row(2)),
      card('flag', 'orange', 2.5, 0.85, 2.1, -2.75, {}, 0.35),
      piece('post', 'blue', [0.14, 0.8, 0.14], at(1.1, -2.8, 0.4)),
    ],
    labels: [{ on: 'flag', text: 'Overlap', size: 0.52, ink: NAVY }],
    ring: { u: 0.05, w: 0.72, y: 0.75, radius: 1.05 },
  };
}

/** A voice waveform enters a phone and comes out as text. */
function voice(): Scene {
  // Speech comes in at the back and the text comes out towards the viewer.
  const bars = [0.9, 1.8, 2.9, 2.1, 3.4, 1.4].map((tall, n) =>
    piece(`wave-${n}`, n === 4 ? 'orange' : n % 2 ? 'pale' : 'blue', [0.26, tall, 0.26], at(-3.9 + n * 0.36, -1.5 + n * 0.1, tall / 2 + 0.002), { radius: 0.13 }));
  return {
    pieces: [
      ...bars,
      strip('in', [-2.25, 0.55], [-1.55, 0.55], 'blue', 0.26), head('arrow-in', [-2.25, 0.55], [-1.4, 0.55], 'blue', 0.6),
      turned(card('phone', 'blue', 2.1, 3.9, 0, 0, {
        size: [2.1, 3.9, 0.3], radius: 0.36, marks: [
          { x: 0, y: 0, w: 1.8, h: 3.3, ink: 'warm', radius: 0.2 },
          // A chip: the work happens here.
          { x: 0, y: 0, w: 0.86, h: 0.86, ink: 'blue', over: true, radius: 0.12 },
          ...[-0.22, 0.22].flatMap((n): Mark[] => [
            { x: n, y: 0.55, w: 0.1, h: 0.24, ink: 'blue', over: true }, { x: n, y: -0.55, w: 0.1, h: 0.24, ink: 'blue', over: true },
            { x: 0.55, y: n, w: 0.24, h: 0.1, ink: 'blue', over: true }, { x: -0.55, y: n, w: 0.24, h: 0.1, ink: 'blue', over: true },
          ]),
        ],
      }), 0.2),
      strip('out', [1.15, 0.9], [1.7, 0.9], 'blue', 0.26), head('arrow-out', [1.15, 0.9], [1.8, 0.9], 'blue', 0.6),
      card('text', 'warm', 3.2, 2.4, 3.75, 1.2, { marks: [bar(0, -0.22, 2.3, 'blue', 0.16), bar(-0.35, -0.66, 1.6, 'pale', 0.16)] }),
    ],
    labels: [{ on: 'text', text: 'See you soon', size: 0.43, y: 0.5 }],
  };
}

/** Signals pass a gate of rules, with a note added beside it. */
function signals(): Scene {
  // The path runs from the back left to the front right, through the gate.
  const from: [number, number] = [-3.3, -1.7], to: [number, number] = [2.6, 2];
  const along = (t: number): [number, number] => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  const turn = Math.atan2(to[0] - from[0], to[1] - from[1]) - 0.55;
  const [gu, gw] = along(0.56);
  const post = (side: number) => piece(`post-${side}`, 'blue', [0.34, 2.1, 0.34],
    at(gu + Math.cos(turn) * 1.12 * side, gw - Math.sin(turn) * 1.12 * side, 1.052, { ry: turn }), { radius: 0.08 });
  const pulse: Mark[] = [[-0.3, 0.18], [-0.1, 0.46], [0.1, 0.28], [0.3, 0.12]].map(([x, h]) => ({ x: x!, y: 0, w: 0.11, h: h!, ink: 'blue' }));
  const signal = (n: number, t: number, ink: Piece['ink']) => card(`signal-${n}`, ink, 0.95, 0.75, ...along(t), { marks: pulse });
  return {
    pieces: [
      strip('track', from, to, 'mist', 0.95),
      signal(0, -0.01, 'pale'), signal(1, 0.22, 'warm'),
      post(-1), post(1),
      piece('lintel', 'blue', [2.75, 0.8, 0.42], at(gu, gw, 2.502, { ry: turn }), { radius: 0.1 }),
      card('alert', 'orange', 1.15, 0.9, ...along(0.93), { marks: [{ x: 0, y: 0.1, w: 0.16, h: 0.38, ink: 'warm' }, dot(0, -0.24, 0.17, 'warm')] }),
      card('note', 'warm', 1.75, 2, 2.75, -0.45, { radius: [0.1, 0.45, 0.1, 0.1], marks: [bar(0, 0.05, 1.2, 'pale'), bar(-0.15, -0.3, 0.9, 'pale'), bar(-0.05, -0.65, 1.1, 'pale')] }),
    ],
    labels: [
      { on: 'lintel', text: 'Rules', size: 0.56, ink: LIGHT },
      { on: 'note', text: 'Note', size: 0.46, y: 0.55 },
    ],
  };
}

/** A nightly backup is restored into a scratch copy and compared. */
function backup(): Scene {
  const stack = (id: string, inks: Piece['ink'][], u: number, base: number) =>
    inks.map((ink, n) => disc(`${id}-${n}`, ink, 1.55, 0.4, u, -0.25, base + 0.202 + n * 0.44));
  const night = plate('night', 'Backup', 1.85, -3.1, 1.75), copy = plate('copy', 'Scratch copy', 2.95, 0.15, 2.25);
  // A dashed square marks the throwaway place the copy is restored into.
  const dashes = [-0.72, 0, 0.72].flatMap((step, n) => [
    flat(`dash-back-${n}`, 'blue', 0.45, 0.09, 0.15 + step * 1.05, -1.4, 0.05),
    flat(`dash-front-${n}`, 'blue', 0.45, 0.09, 0.15 + step * 1.05, 0.9, 0.05),
    flat(`dash-left-${n}`, 'blue', 0.09, 0.45, -1.1, -0.25 + step, 0.05),
    flat(`dash-right-${n}`, 'blue', 0.09, 0.45, 1.4, -0.25 + step, 0.05),
  ]);
  const rows = [0.18, -0.26, -0.7];
  return {
    pieces: [
      ...stack('source', ['blue', 'blue', 'blue'], -3.1, 0), night.piece,
      strip('restore', [-2.1, -0.25], [-1.5, -0.25], 'blue', 0.22), head('arrow', [-2.1, -0.25], [-1.3, -0.25]),
      ...dashes, ...stack('restored', ['pale', 'warm', 'pale'], 0.15, 0), copy.piece,
      card('compare', 'warm', 2.6, 2.35, 3.2, -0.1, {
        marks: rows.flatMap((y, n) => [bar(-0.72, y, 0.72, 'blue', 0.15), bar(0.14, y, 0.72, 'pale', 0.15), ...check(0.88, y, n === 2 ? 'orange' : 'blue', 0.85)]),
      }),
    ],
    labels: [night.label, copy.label, { on: 'compare', text: 'Compare', size: 0.44, y: 0.74 }],
  };
}

/** Three signals that never meet, and an answer that says so. */
function lead(): Scene {
  const thick = 0.34;
  const signals = [-2.75, 0, 2.75].flatMap((w, n) => [
    turned(card(`signal-${n}`, 'pale', 2.25, 1.05, -3.2, w, { size: [2.25, 1.05, thick] }), 0.3),
    strip(`join-${n}`, [-2.2, w], [-1.33, [-0.95, 0.09, 1.14][n]!], 'pale', 0.32),
  ]);
  return {
    camera: { u: -0.22, y: 1, w: -0.1, distance: 15.4 },
    writer: { size: 1.5, pose: { u: 3.05, w: -0.7, body: 6, lean: 0, head: 8, chin: 4, eyes: [0, 0], eyeHeight: 1, sheet: 0 } },
    pieces: [...signals, card('answer', 'warm', 3.1, 1.5, 2.65, 1.75)],
    labels: [
      ...['Pricing', 'Demo', 'Order'].map((text, n): Label => ({ on: `signal-${n}`, text, size: 0.48 })),
      { on: 'answer', text: 'Nothing', size: 0.5, y: 0.29 },
      { on: 'answer', text: 'to report', size: 0.5, y: -0.29 },
    ],
  };
}

export const scenes = { lead, sales, identity, attribution, patient, housing, schedule, voice, signals, backup };