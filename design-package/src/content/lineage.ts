// Lineage of the professional work. Every edge rests on a quote copied
// verbatim from the case file named in `slug`; lineage.test.mjs checks it.
export interface LineageNode { id: string; label: string; href?: string }
export interface LineageEdge { from: string; to: string; slug: string; quote: string }

export const nodes: LineageNode[] = [
  { id: 'source-records', label: 'Source records' },
  { id: 'customer-identity', label: 'Customer identity, 1.8M organizations', href: '/work/customer-identity/' },
  { id: 'people', label: '150+ people in sales, marketing and fraud' },
  { id: 'agents', label: 'Sales and Marketing agents', href: '/work/gtm-agents/' },
  { id: 'partner-activity', label: 'Partner activity' },
  { id: 'affiliate-pipeline', label: 'Affiliate pipeline and attribution rule', href: '/work/affiliate-pipeline/' },
  { id: 'b2b-platform', label: 'B2B data platform and revenue reporting' },
];

export const edges: LineageEdge[] = [
  { from: 'source-records', to: 'customer-identity', slug: 'customer-identity', quote: 'Tens of millions of source records resolve into 1.8 million distinct organizations' },
  { from: 'customer-identity', to: 'people', slug: 'customer-identity', quote: 'more than 150 people across sales, marketing, and fraud work from that shared picture' },
  { from: 'customer-identity', to: 'agents', slug: 'customer-identity', quote: 'It is also the base the go-to-market agents stand on.' },
  { from: 'partner-activity', to: 'affiliate-pipeline', slug: 'affiliate-pipeline', quote: 'from partner activity to the B2B data platform' },
  { from: 'affiliate-pipeline', to: 'b2b-platform', slug: 'affiliate-pipeline', quote: 'from partner activity to the B2B data platform' },
  { from: 'b2b-platform', to: 'agents', slug: 'gtm-agents', quote: 'These agents run on the same platform as the revenue reporting' },
];
