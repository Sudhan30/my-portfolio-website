// The still picture in each row of the list pages. These are only ever rendered
// to files by render.mjs; none of this reaches a visitor.
import type { Mark, Piece } from '../../src/scripts/objects/types.ts';
import { at, bar, card, check, disc, dot, flat, head, LIGHT, NAVY, piece, plate, strip, type Label } from './kit.ts';

export interface Scene { pieces: Piece[]; labels: Label[]; margin?: number; ring?: { u: number; w: number; y: number; radius: number } }

/** Three signals join one company, which moves onto a call list. */
function sales(): Scene {
  const signals = [0, 1, 2].flatMap((n) => {
    const w = (n - 1) * 2.05;
    return [card(`signal-${n}`, 'pale', 1.8, 0.78, -3, w), strip(`join-${n}`, [-2.2, w], [-0.5, 0.15])];
  });
  const windows: Mark[] = [-0.26, 0.26].flatMap((x) => [0.3, -0.02].map((y) => ({ x, y: y + 0.05, w: 0.3, h: 0.2, ink: 'warm' as const })));
  return {
    pieces: [
      ...signals,
      card('company', 'orange', 1.25, 1.45, -0.2, 0.15, { marks: [...windows, { x: 0, y: -0.5, w: 0.3, h: 0.38, ink: 'warm' }] }),
      strip('move', [0.45, 0.15], [1.35, 0.15], 'blue', 0.22), head('arrow', [0.45, 0.15], [1.45, 0.15]),
      card('list', 'warm', 2.2, 2.65, 2.85, 0.15, {
        marks: [
          { x: 0, y: 0.34, w: 1.86, h: 0.6, ink: 'orange' }, { ...bar(0.22, 0.34, 1, 'warm', 0.14), over: true }, { x: -0.62, y: 0.34, w: 0.28, h: 0.34, ink: 'warm', over: true },
          ...[-0.38, -0.95].flatMap((y) => [dot(-0.66, y, 0.22, 'mist'), bar(0.18, y, 1.1, 'mist', 0.14)]),
        ],
      }),
    ],
    labels: [
      ...['Pricing', 'Demo', 'Order'].map((text, n): Label => ({ on: `signal-${n}`, text, size: 0.46 })),
      { on: 'list', text: 'Call list', size: 0.46, y: 0.95 },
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
    card(`account-${n}`, n === 1 ? 'pale' : 'warm', 1.9, 1.5, u, 2.1, { marks: person(0.24, 'blue') }),
    strip(`join-${n}`, [u, 1.7], [u * 0.3, -1.25], 'blue', 0.24),
  ]);
  return {
    pieces: [
      ...accounts,
      flat('plinth', 'mist', 4.4, 1.2, 0, -1.9, 0.6),
      card('org', 'blue', 4.1, 1.6, 0, -1.9, {
        marks: [dot(-1.5, -0.3, 0.3, 'pale'), dot(-1.05, -0.3, 0.3, 'warm'), dot(-0.6, -0.3, 0.3, 'orange'), bar(0.7, -0.3, 1.7, 'pale', 0.14)],
      }, 0.6),
    ],
    labels: [
      { on: 'org', text: 'Organization', size: 0.52, y: 0.26, ink: LIGHT },
      ...[0, 1, 2].map((n): Label => ({ on: `account-${n}`, text: 'Account', size: 0.38, y: -0.46 })),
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
    ['Medic', [bar(0, 0, 0.34, 'blue', 0.13), { x: 0, y: 0, w: 0.13, h: 0.34, ink: 'blue' }]],
    ['ER doctor', [[-0.14, 0.2], [0, 0.4], [0.14, 0.28]].map(([x, h]): Mark => ({ x: x!, y: h! / 2 - 0.2, w: 0.09, h: h!, ink: 'blue' }))],
    ['Nurse', check(0, 0, 'blue', 1.1)],
  ];
  return {
    pieces: [
      card('record', 'warm', 1.8, 2.3, -3.1, 0.2, {
        marks: [
          { x: 0, y: 0.62, w: 0.64, h: 0.2, ink: 'orange' }, { x: 0, y: 0.62, w: 0.2, h: 0.64, ink: 'orange' },
          bar(0, 0.06, 1.3, 'pale'), bar(-0.2, -0.22, 0.9, 'pale'),
        ],
      }),
      strip('feed', [-2.1, 0.2], [-1.3, 0.2], 'blue', 0.22), head('arrow', [-2.1, 0.2], [-1.15, 0.2]),
      card('agent', 'blue', 1.65, 1.65, -0.25, 0.2, { radius: 0.4, marks: [dot(-0.32, 0.24, 0.3, 'warm'), dot(0.32, 0.24, 0.3, 'warm')] }),
      piece('antenna', 'blue', [0.1, 0.4, 0.1], at(-0.25, -0.05, 1.77)),
      piece('bulb', 'orange', [0.3, 0.3, 0.24], at(-0.25, -0.05, 2.08), { shape: 'drum' }),
      ...roles.flatMap(([, icon], n) => {
        const w = 0.2 + (n - 1) * 2.2;
        return [
          strip(`serve-${n}`, [0.6, 0.2], [1.6, w], 'pale', 0.24),
          card(`role-${n}`, n === 1 ? 'pale' : 'warm', 2.55, 0.86, 2.85, w, { marks: icon.map((mark) => ({ ...mark, x: mark.x - 0.92 })) }),
        ];
      }),
    ],
    labels: [
      { on: 'record', text: 'Patient', size: 0.44, y: -0.72 },
      { on: 'agent', text: 'Agent', size: 0.42, y: -0.36, ink: LIGHT },
      ...roles.map(([text], n): Label => ({ on: `role-${n}`, text, size: 0.4, x: 0.24 })),
    ],
  };
}

/** Two descriptions of a problem link to one address. */
function housing(): Scene {
  const address = plate('address', 'Address', 2, 0, 0.25);
  return {
    pieces: [
      card('house', 'warm', 2.3, 1.55, 0, -0.9, {
        marks: [{ x: 0, y: -0.33, w: 0.5, h: 0.84, ink: 'orange' }, { x: -0.72, y: 0.1, w: 0.46, h: 0.46, ink: 'pale' }, { x: 0.72, y: 0.1, w: 0.46, h: 0.46, ink: 'pale' }],
      }),
      piece('roof', 'blue', [2.75, 1.05, 0.5], at(0, -1.2, 1.98, { rx: -0.3 }), { shape: 'roof' }),
      address.piece,
      piece('tenant', 'blue', [2.9, 1.1, 0.16], at(-2.55, 1.2, 1.2, { rx: -0.3 }), { shape: 'speech', radius: 0.26, tail: [0.6, 0.6, 0.45] }),
      piece('inspector', 'pale', [2.9, 1.1, 0.16], at(2.55, 1.2, 1.2, { rx: -0.3 }), { shape: 'speech', radius: 0.26, tail: [-0.6, 0.6, 0.45] }),
      strip('from-tenant', [-1.55, 0.95], [-0.7, 0.3], 'blue', 0.24), strip('from-inspector', [1.55, 0.95], [0.7, 0.3], 'blue', 0.24),
    ],
    labels: [
      { ...address.label, size: 0.42 },
      { on: 'tenant', text: 'Cold radiators', size: 0.38, ink: LIGHT },
      { on: 'inspector', text: 'No heat', size: 0.42 },
    ],
  };
}

/** A verifier catches two overlapping shifts in a schedule. */
function schedule(): Scene {
  const row = (n: number) => -1.05 + n * 1.05;
  const shift = (id: string, ink: Piece['ink'], from: number, to: number, w: number, y: number) =>
    flat(id, ink, to - from, 0.66, (from + to) / 2, w, 0.2, { radius: 0.14 }, y);
  return {
    pieces: [
      flat('board', 'warm', 6.6, 3.5, 0, 0, 0.12, { radius: 0.16 }),
      ...[0, 1].map((n) => flat(`rule-${n}`, 'mist', 6.2, 0.07, 0, row(n) + 0.52, 0.02, {}, 0.135)),
      shift('early', 'pale', -2.8, -0.5, row(0), 0.23), shift('late', 'pale', 0.4, 2.6, row(0), 0.23),
      shift('first', 'blue', -2.7, 0.55, row(1) - 0.24, 0.23),
      shift('second', 'blue', -0.45, 2.7, row(1) + 0.24, 0.45),
      // Where the two run at once.
      flat('clash', 'orange', 1, 0.66, 0.05, row(1) + 0.24, 0.06, { radius: 0.05 }, 0.59),
      shift('other', 'pale', -2, 0.2, row(2), 0.23), shift('last', 'pale', 1.1, 2.8, row(2), 0.23),
      card('flag', 'orange', 2.1, 0.75, 2, -2.2, {}, 0.3),
      piece('post', 'blue', [0.14, 0.7, 0.14], at(1.2, -2.25, 0.35)),
    ],
    labels: [{ on: 'flag', text: 'Overlap', size: 0.46, ink: NAVY }],
    ring: { u: 0.05, w: row(1) + 0.86, y: 1.05, radius: 0.82 },
  };
}

/** A voice waveform enters a phone and comes out as text. */
function voice(): Scene {
  const bars = [0.55, 1.15, 1.9, 1.3, 2.2, 0.85].map((tall, n) =>
    piece(`wave-${n}`, n === 4 ? 'orange' : n % 2 ? 'pale' : 'blue', [0.2, tall, 0.2], at(-3.75 + n * 0.33, 0.3, tall / 2 + 0.002), { radius: 0.1 }));
  return {
    pieces: [
      ...bars,
      strip('in', [-1.8, 0.3], [-1.2, 0.3], 'blue', 0.2), head('arrow-in', [-1.8, 0.3], [-1.05, 0.3], 'blue', 0.45),
      card('phone', 'blue', 1.75, 3.1, 0, 0.3, {
        radius: 0.3, marks: [
          { x: 0, y: 0, w: 1.5, h: 2.6, ink: 'warm', radius: 0.18 },
          // A chip: the work happens here.
          { x: 0, y: 0, w: 0.72, h: 0.72, ink: 'blue', over: true, radius: 0.1 },
          ...[-0.18, 0.18].flatMap((n): Mark[] => [
            { x: n, y: 0.46, w: 0.09, h: 0.2, ink: 'blue', over: true }, { x: n, y: -0.46, w: 0.09, h: 0.2, ink: 'blue', over: true },
            { x: 0.46, y: n, w: 0.2, h: 0.09, ink: 'blue', over: true }, { x: -0.46, y: n, w: 0.2, h: 0.09, ink: 'blue', over: true },
          ]),
        ],
      }),
      strip('out', [1.05, 0.3], [1.5, 0.3], 'blue', 0.2), head('arrow-out', [1.05, 0.3], [1.65, 0.3], 'blue', 0.45),
      card('text', 'warm', 2.55, 1.9, 3.15, 0.3, { marks: [bar(0, -0.2, 1.9, 'blue', 0.13), bar(-0.3, -0.55, 1.3, 'pale', 0.13)] }),
    ],
    labels: [{ on: 'text', text: 'See you soon', size: 0.36, y: 0.38 }],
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
  const night = plate('night', 'Backup', 1.75, -3.1, 1.75), copy = plate('copy', 'Scratch copy', 2.5, 0.15, 2.25);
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

export const scenes = { sales, identity, attribution, patient, housing, schedule, voice, signals, backup };