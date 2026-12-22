// The hero story: scattered records become one customer, then an answer.
import { overlaps, random, type Formation, type Pose } from '../stage/formation.ts';

export type Company = 'northwind' | 'contoso' | 'fabrikam';
export type Tone = 'white' | 'pale' | 'blue' | 'orange';
export interface Card {
  company: Company;
  tone: Tone;
  /** Printed face while the card is a record, and once it is part of the answer. */
  tile: number;
  answerTile: number;
}
export type HeroState = 'records' | 'matched' | 'answer';

/** Printed faces, in atlas order. The first four carry lines only. */
export const faces = [
  { lines: 3 }, { lines: 2 }, { lines: 4 }, { lines: 1 },
  { title: 'Northwind Traders', source: 'Website' },
  { title: 'NORTHWIND TRADERS', source: 'Demo request' },
  { title: 'Northwind Trading Co.', source: 'Orders' },
  { title: 'Contoso', source: 'Website' },
  { title: 'Fabrikam', source: 'Orders' },
  { title: 'Call Northwind', call: true },
  { title: 'Checked pricing', source: 'Northwind' },
  { title: 'Requested a demo', source: 'Northwind' },
  { title: 'Larger order', source: 'Northwind' },
] as const satisfies readonly { title?: string; source?: string; lines?: number; call?: boolean }[];

/** Cast positions that carry the story. */
export const ORANGE = 0;
export const EVIDENCE = [1, 2, 3] as const;
const NAMED = 6;

export function makeCast(count: number): Card[] {
  const named: Card[] = [
    { company: 'northwind', tone: 'orange', tile: 2, answerTile: 9 },
    { company: 'northwind', tone: 'white', tile: 4, answerTile: 10 },
    { company: 'northwind', tone: 'white', tile: 5, answerTile: 11 },
    { company: 'northwind', tone: 'white', tile: 6, answerTile: 12 },
    { company: 'contoso', tone: 'white', tile: 7, answerTile: 7 },
    { company: 'fabrikam', tone: 'white', tile: 8, answerTile: 8 },
  ];
  const next = random(11);
  const companies: Company[] = ['northwind', 'contoso', 'fabrikam', 'northwind', 'contoso', 'fabrikam', 'northwind'];
  return [
    ...named,
    ...Array.from({ length: count - NAMED }, (_, i): Card => {
      const roll = next();
      const tone: Tone = i % 17 === 5 ? 'blue' : roll < 0.3 ? 'pale' : 'white';
      const tile = Math.floor(next() * 4);
      return { company: companies[i % companies.length]!, tone, tile, answerTile: tile };
    }),
  ];
}

const pose = (x: number, y: number, z: number, scale: number, tile: number, rest: Partial<Pose> = {}): Pose =>
  ({ x, y, z, rx: 0, ry: 0, rz: 0, fade: 0, ...rest, scale, tile });

export function formations(compact: boolean): Record<HeroState, Formation<Card>> {
  const big = compact ? 1.7 : 1.35;
  const front2 = compact ? 2 : 1.72;

  // Records: the named cards hold fixed places at the front; the rest fill the
  // space behind them, each as far from its neighbours as chance allows.
  const records: Formation<Card> = (cast) => {
    const next = random(7);
    const span = (limit: number) => (next() * 2 - 1) * limit;
    const front: [number, number, number, number, number, number][] = compact
      ? [[0.1, 0.2, 0.9, 0.1, -0.2, 0.08], [-1.5, 2.9, 1.6, 0.06, 0.18, 0.06], [1.35, 1.0, 1.4, -0.05, -0.2, -0.07],
         [-1.3, -0.75, 1.8, 0.05, 0.14, 0.04], [1.5, -2.85, 1.2, -0.06, -0.16, 0.07], [-1.9, -3.55, 0.6, 0.08, 0.2, -0.08]]
      : [[0.2, 0.35, 0.9, 0.12, -0.25, 0.1], [-2.1, 2.55, 1.7, 0.08, 0.22, 0.07], [2.6, 1.3, 1.5, -0.06, -0.24, -0.08],
         [-1.75, -1.55, 1.9, 0.07, 0.18, 0.05], [1.7, -2.8, 1.3, -0.08, -0.2, 0.08], [1.75, 3.15, 0.7, 0.1, -0.18, -0.07]];
    const placed: Pose[] = cast.slice(0, NAMED).map((card, i) => {
      const [x, y, z, rx, ry, rz] = front[i]!;
      return pose(x, y, z, i === ORANGE ? big * 0.8 : big, card.tile, { rx, ry, rz });
    });
    for (const card of cast.slice(NAMED)) {
      let best: Pose | undefined;
      let room = -1;
      for (let attempt = 0, found = 0; attempt < 400 && found < 12; attempt++) {
        const scale = (compact ? 0.6 : 0.52) + next() * 0.16;
        const x = span(4.6), y = span(4.5);
        if ((x / 4.6) ** 2 + (y / 4.5) ** 2 > 1) continue;
        const candidate = pose(x, y, -6.5 + next() * 6.8, scale, card.tile,
          { rx: span(0.35), ry: span(0.5), rz: span(0.3), fade: 0 });
        if (placed.some((other) => overlaps(candidate, other))) continue;
        found++;
        const nearest = Math.min(...placed.map((other) => Math.hypot(candidate.x - other.x, candidate.y - other.y, (candidate.z - other.z) * 0.35)));
        if (nearest > room) { room = nearest; best = candidate; }
      }
      if (!best) throw new Error('no room left for a card');
      best.fade = Math.min(0.55, Math.max(0, -best.z) * 0.085);
      placed.push(best);
    }
    return placed;
  };

  // Matched: one neat pile per company. Named cards lie on top, stepped down so
  // that every printed name stays in view.
  const stacks = {
    northwind: { x: 0, y: compact ? -1.75 : -1.65, z: 1.4, scale: front2, rz: 0.012 },
    contoso: { x: compact ? -2.75 : -3.25, y: compact ? 3.7 : 2.45, z: 0.2, scale: compact ? 1.55 : 1.35, rz: -0.016 },
    fabrikam: { x: compact ? 2.75 : 3.25, y: compact ? 3.7 : 2.45, z: 0.2, scale: compact ? 1.55 : 1.35, rz: 0.016 },
  };
  const matched: Formation<Card> = (cast) => {
    const order: Record<Company, number[]> = { northwind: [3, 2, 1, ORANGE], contoso: [4], fabrikam: [5] };
    cast.forEach((card, i) => { if (i >= NAMED) order[card.company].push(i); });
    const result: Pose[] = [];
    for (const company of Object.keys(order) as Company[]) {
      const stack = stacks[company];
      const named = company === 'northwind' ? 3 : 1;
      order[company].forEach((index, depth) => {
        const step = CARD_STEP * stack.scale;
        const lift = Math.min(depth, named - 1) * 0.68 * stack.scale + Math.max(0, depth - named + 1) * 0.014;
        const fan = depth < named ? 0 : Math.min(depth - named + 1, 8) * stack.rz;
        const card = cast[index]!;
        result[index] = pose(stack.x, stack.y + lift, stack.z - depth * step, stack.scale, card.tile,
          { rz: fan, fade: Math.min(0.35, Math.max(0, depth - named) * 0.012) });
      });
    }
    return result;
  };

  // Answer: the Northwind pile opens. One card comes forward with its evidence;
  // everything else steps back.
  const answer: Formation<Card> = (cast) => {
    const back = matched(cast);
    // The piles move back together, so they stay as clear of each other as before.
    const result = back.map((from) => ({ ...from, y: from.y + 0.4, z: from.z - 4, fade: 0.7 }));
    result[ORANGE] = compact
      ? pose(0, 2.55, 3, 2.3, cast[ORANGE]!.answerTile)
      : pose(0, 1.15, 3.1, 2.05, cast[ORANGE]!.answerTile);
    const evidence = compact
      ? [[0, -0.1, 1.6, 1.9, 0], [0, -1.5, 1.85, 1.9, 0], [0, -2.9, 2.1, 1.9, 0]]
      : [[-3, -1.6, 1.9, 1.42, 0.07], [0, -2.05, 2.1, 1.42, 0], [3, -1.6, 1.9, 1.42, -0.07]];
    EVIDENCE.forEach((index, n) => {
      const [x, y, z, scale, rz] = evidence[n]!;
      result[index] = pose(x!, y!, z!, scale!, cast[index]!.answerTile, { rz: rz! });
    });
    return result;
  };

  return { records, matched, answer };
}

/** Distance between neighbouring cards in a pile, per unit of scale. */
const CARD_STEP = 0.085;
