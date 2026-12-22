// The hero story: scattered records become one customer, then an answer.
// Everything stands on a table at height zero.
import { CARD, overlaps, random, screenBox, VIEW, type Formation, type Pose } from '../stage/formation.ts';

export type Company = 'northwind' | 'contoso' | 'fabrikam';
/** Northwind is blue from the first moment, so the eye can follow it. */
export type Tone = 'blue' | 'pale' | 'warm' | 'mist' | 'orange';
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
export const NAMED = 6;

export function makeCast(compact: boolean): Card[] {
  const named: Card[] = [
    { company: 'northwind', tone: 'orange', tile: 2, answerTile: 9 },
    { company: 'northwind', tone: 'blue', tile: 4, answerTile: 10 },
    { company: 'northwind', tone: 'blue', tile: 5, answerTile: 11 },
    { company: 'northwind', tone: 'blue', tile: 6, answerTile: 12 },
    { company: 'contoso', tone: 'warm', tile: 7, answerTile: 7 },
    { company: 'fabrikam', tone: 'mist', tile: 8, answerTile: 8 },
  ];
  // Deck sizes, counting the named cards. Northwind is the tallest.
  const sizes = compact ? { northwind: 14, contoso: 8, fabrikam: 8 } : { northwind: 18, contoso: 13, fabrikam: 13 };
  const next = random(11);
  const rest = (company: Company, count: number) => Array.from({ length: count }, (_, i): Card => {
    const tone: Tone = company === 'northwind' ? (i % 2 ? 'blue' : 'pale') : company === 'contoso' ? (i % 4 === 2 ? 'mist' : 'warm') : (i % 4 === 2 ? 'warm' : 'mist');
    const tile = Math.floor(next() * 4);
    return { company, tone, tile, answerTile: tile };
  });
  return [...named, ...rest('northwind', sizes.northwind - 4), ...rest('contoso', sizes.contoso - 1), ...rest('fabrikam', sizes.fabrikam - 1)];
}

const AZ = VIEW.azimuth;
const FLAT = -Math.PI / 2;

/** A pose from table coordinates: across the view, up, and towards the viewer. */
function pose(across: number, y: number, towards: number, tile: number, rest: Partial<Pose> = {}): Pose {
  return {
    x: across * Math.cos(AZ) + towards * Math.sin(AZ), y, z: -across * Math.sin(AZ) + towards * Math.cos(AZ),
    rx: 0, ry: 0, rz: 0, scale: 1, ...rest, tile,
  };
}

/** Height at which a tilted card just touches the table. */
function standing(rx: number, rz: number, scale: number) {
  const reach = Math.abs(Math.cos(rx)) * (Math.abs(Math.cos(rz)) * CARD.height + Math.abs(Math.sin(rz)) * CARD.width);
  return ((reach + Math.abs(Math.sin(rx)) * CARD.depth) * scale) / 2 + 0.004;
}

export function formations(compact: boolean): Record<HeroState, Formation<Card>> {
  // Records: the named cards hang in front where nothing hides them; the rest
  // lie about the table or float behind.
  const records: Formation<Card> = (cast) => {
    const next = random(7);
    const span = (limit: number) => (next() * 2 - 1) * limit;
    // across, height on screen, towards the viewer
    const front: [number, number, number][] = compact
      ? [[-1.2, 0.55, 1.6], [-1.2, 4.4, 1.2], [1.2, 2.9, 1.5], [-1.2, 2.45, 1.8], [1.2, 1.05, 2], [1.2, 4.75, 0.8]]
      : [[2.9, 2.55, 1.2], [-2.5, 3.9, 1.3], [0.25, 2.55, 1.7], [-2.6, 1.3, 2], [2.6, 0.6, 2.1], [1.9, 4.35, 0.8]];
    const lift = (high: number, towards: number) => (high + towards * Math.sin(VIEW.elevation)) / Math.cos(VIEW.elevation);
    const placed: Pose[] = cast.slice(0, NAMED).map((card, i) => {
      const [across, high, towards] = front[i]!;
      // The orange card lies face down, so it does not give the answer away.
      return i === ORANGE
        ? pose(across, lift(high, towards), towards, card.tile, { rx: Math.PI / 2 - 0.35, ry: AZ - 0.7, rz: 0.2 })
        : pose(across, lift(high, towards), towards, card.tile, { rx: -0.36 + span(0.08), ry: AZ - 0.22 + span(0.14), rz: span(0.07), scale: compact ? 1.08 : 1.12 });
    });
    const titles = placed.slice(1).map(screenBox);
    const wide = compact ? 2.5 : 4.4;
    for (let index = NAMED; index < cast.length; index++) {
      const card = cast[index]!;
      const onTable = index % 5 < 2;
      let best: Pose | undefined;
      let room = -Infinity;
      for (let attempt = 0, found = 0; attempt < 600 && found < 24; attempt++) {
        const scale = compact ? 0.66 : 0.78;
        const candidate = onTable
          ? pose(span(wide), (CARD.depth * scale) / 2 + 0.004, -3.6 + next() * 6, card.tile, { rx: FLAT, rz: span(Math.PI), scale })
          : pose(span(wide), 0.9 + next() * (compact ? 4.6 : 4.2), -4.6 + next() * 5, card.tile,
            { rx: -0.7 + span(0.7), ry: span(1.1), rz: span(0.6), scale });
        if (placed.some((other) => overlaps(candidate, other))) continue;
        const box = screenBox(candidate);
        const hides = titles.some((title) => box.near > title.near - 0.8 && box.left < title.right && box.right > title.left && box.bottom < title.top && box.top > title.bottom);
        if (hides) continue;
        found++;
        const gap = Math.min(...placed.map((other) => {
          const near = screenBox(other);
          return Math.hypot((box.left + box.right - near.left - near.right) / 2, (box.bottom + box.top - near.bottom - near.top) / 2);
        }));
        if (gap > room) { room = gap; best = candidate; }
      }
      if (!best) throw new Error('no room left for a card');
      placed.push(best);
    }
    return placed;
  };

  const spots = compact
    ? { northwind: [0, -0.4], contoso: [-2.5, -3.9], fabrikam: [2.5, -3.9] } as const
    : { northwind: [0, -0.7], contoso: [-3.2, -1.6], fabrikam: [3.2, -1.6] } as const;
  const turn = { northwind: AZ * 0.5, contoso: AZ * 0.15, fabrikam: AZ * 0.8 };
  const sizes = { northwind: 1.3, contoso: compact ? 1 : 1.1, fabrikam: compact ? 1 : 1.1 };

  /** A deck on the table, listed from the bottom up, never quite squared. */
  function deck(result: Pose[], cast: readonly Card[], company: Company, order: number[], at: readonly [number, number]) {
    const next = random(company.length * 17);
    const scale = sizes[company];
    order.forEach((index, level) => {
      const flat = pose(at[0], (level + 0.5) * (CARD.depth * scale + 0.004), at[1], cast[index]!.tile,
        { rx: FLAT, ry: turn[company] + (next() - 0.5) * 0.1, scale });
      flat.x += (next() - 0.5) * 0.1;
      flat.z += (next() - 0.5) * 0.1;
      result[index] = flat;
    });
  }

  /** On a phone the other companies' names stand up on their decks, where they can be read. */
  function sign(result: Pose[], cast: readonly Card[], index: number, deckOf: number, at: readonly [number, number], company: Company) {
    const top = deckOf * (CARD.depth * sizes[company] + 0.004);
    result[index] = pose(at[0], top + standing(-0.3, 0, 1.1), at[1], cast[index]!.tile, { rx: -0.3, ry: AZ - 0.2, scale: 1.1 });
  }

  /** The two companies that are not being called. */
  function others(result: Pose[], cast: readonly Card[], contoso: readonly [number, number], fabrikam: readonly [number, number]) {
    for (const [company, named, at] of [['contoso', 4, contoso], ['fabrikam', 5, fabrikam]] as const) {
      const pile = members(cast, company);
      deck(result, cast, company, compact ? pile : [...pile, named], at);
      if (compact) sign(result, cast, named, pile.length, at, company);
    }
  }

  // Where the three Northwind cards are propped: across, towards. The parallel
  // tilt keeps each name above the card in front; on a phone none overlaps.
  const rack: [number, number][] = compact ? [[-1.4, 1.7], [1.4, 1.7], [0, 5.2]] : [[-1.3, 1.1], [0, 2.7], [1.3, 4.3]];

  const members = (cast: readonly Card[], company: Company) => cast.flatMap((card, i) => (i >= NAMED && card.company === company ? [i] : []));

  // Matched: three decks, Northwind the tallest and in front. Its three names
  // step out towards the viewer, propped like cards in a rack.
  const matched: Formation<Card> = (cast) => {
    const result: Pose[] = [];
    deck(result, cast, 'northwind', [...members(cast, 'northwind'), ORANGE], spots.northwind);
    others(result, cast, spots.contoso, spots.fabrikam);
    EVIDENCE.forEach((index, n) => {
      const [across, towards] = rack[n]!;
      const rx = -0.95, scale = compact ? 1.15 : 1.3;
      result[index] = pose(across, standing(rx, 0, scale), towards, cast[index]!.tile, { rx, ry: compact ? AZ - 0.1 : turn.northwind, scale });
    });
    return result;
  };

  // Answer: one card stands up out of the Northwind deck with its evidence
  // leaning in front; the other decks step back.
  const answer: Formation<Card> = (cast) => {
    const result: Pose[] = [];
    const home: [number, number] = [0, compact ? -1.1 : -0.9];
    const pile = members(cast, 'northwind');
    deck(result, cast, 'northwind', pile, home);
    others(result, cast, compact ? [-2.7, -4.6] : [-3.9, -3], compact ? [2.7, -4.6] : [3.9, -3]);
    const top = pile.length * (CARD.depth * sizes.northwind + 0.004);
    const tall = compact ? 1.5 : 1.55;
    result[ORANGE] = pose(home[0], top + standing(0, 0, tall), home[1], cast[ORANGE]!.answerTile, { ry: AZ - 0.16, scale: tall });
    // across, towards, turn, lean, size
    const fan: [number, number, number, number, number][] = compact
      ? rack.map(([across, towards]) => [across, towards, 0, -0.95, 1.15])
      : [[-2.45, 1.75, 0.22, -0.62, 1.15], [0, 2.3, -0.06, -0.62, 1.15], [2.45, 1.75, -0.34, -0.62, 1.15]];
    EVIDENCE.forEach((index, n) => {
      const [across, towards, turned, rx, scale] = fan[n]!;
      result[index] = pose(across, standing(rx, 0, scale), towards, cast[index]!.answerTile, { rx, ry: AZ + turned - (compact ? 0.1 : 0), scale });
    });
    return result;
  };

  return { records, matched, answer };
}
