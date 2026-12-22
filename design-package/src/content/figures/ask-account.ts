// Ask the account: a seller's question, the sources an agent reads, and the
// answer it gives. Every company, signal and count here is illustrative.

export const sources = [
  { id: 'behavior', name: 'Behavior' },
  { id: 'intent', name: 'Intent' },
  { id: 'engagement', name: 'Engagement' },
  { id: 'identity', name: 'Shared identity' },
] as const;
export type SourceId = typeof sources[number]['id'];

/** Signals an account needs before the agent surfaces it. */
export const threshold = 3;

export interface Bar { name: string; value: number; fragment?: boolean; }

export function barFill(bar?: Bar) {
  if (bar?.fragment) return '#c45738';
  return (bar?.value ?? 0) >= threshold ? '#2358cc' : '#98add1';
}

export const scenarios = [
  {
    id: 'split', label: 'Separate records',
    question: 'Who should I call this morning?',
    used: ['behavior', 'intent'], identity: false,
    meter: 'Buying signals per record',
    bars: [
      { name: 'Northwind Traders', value: 1, fragment: true },
      { name: 'NORTHWIND TRADERS', value: 1, fragment: true },
      { name: 'Northwind Trading Co.', value: 1, fragment: true },
      { name: 'Contoso', value: 2 },
      { name: 'Fabrikam', value: 1 },
    ],
    answer: ['Nothing to report', 'No account', 'reaches the', 'cutoff.', ''],
    cites: 'Missed buyer',
    heading: 'A lead slips through',
    body: 'The pricing visit, demo request and larger order sit under different names. No record reaches the cutoff for a call.',
    note: 'The dotted line marks how much activity it takes to make the call list.',
  },
  {
    id: 'intent', label: 'Shared account',
    question: 'Who should I call this morning?',
    used: ['behavior', 'intent', 'identity'], identity: true,
    meter: 'Buying signals per account',
    bars: [{ name: 'Northwind Traders', value: 3 }, { name: 'Contoso', value: 2 }, { name: 'Fabrikam', value: 1 }],
    answer: ['Northwind Traders', 'Signals this week:', 'pricing visits,', 'a demo request,', 'a larger order.'],
    cites: 'Intent + activity',
    heading: 'Northwind moves onto the call list',
    body: 'The same activity now clears the cutoff. The agent recommends a call and points to the pricing visit, demo request and larger order.',
    note: 'The seller can open with the demo request and ask what the buyer wants to see.',
  },
  {
    id: 'reengage', label: 'Follow-up',
    question: 'Who should we check in with?',
    used: ['behavior', 'engagement', 'identity'], identity: true,
    meter: 'Fading signals per account',
    bars: [{ name: 'Fabrikam', value: 3 }, { name: 'Contoso', value: 1 }, { name: 'Northwind Traders', value: 0 }],
    answer: ['Fabrikam', 'Going quiet:', 'orders slowing,', 'emails unopened,', 'renewal is near.'],
    cites: 'Engagement',
    heading: 'Fabrikam has gone quiet',
    body: 'Orders are slowing and emails are going unopened just as renewal approaches. Marketing has a reason to check in.',
    note: 'An account can need attention even when it shows little interest in a new purchase.',
  },
] as const satisfies readonly {
  id: string; label: string; question: string; used: readonly SourceId[]; identity: boolean;
  meter: string; bars: readonly Bar[]; answer: readonly string[]; cites: string;
  heading: string; body: string; note: string;
}[];
