// Every listed piece of work, in one place, so the homepage and the three list
// pages cannot drift apart. The wording is taken from the case studies, the
// homepage and the posts; a page that repeats an item tells it from another side.

export type Visual =
  | 'sales' | 'identity' | 'attribution' | 'patient' | 'housing' | 'schedule' | 'voice' | 'signals' | 'backup';
export type PageId = 'work' | 'ai' | 'projects';

export interface Entry {
  name: string;
  href: string;
  link: string;
  visual: Visual;
  alt: string;
  pages: Partial<Record<PageId, { text: string; meta: string }>>;
}

const post = 'https://blog.sudharsana.dev/post/';

export const entries = {
  sales: {
    name: 'The buyer the agent missed', href: '/work/gtm-agents/', link: 'See who the agent missed',
    visual: 'sales', alt: 'Three signals join one company, which moves onto a call list.',
    pages: {
      work: { text: 'A sales agent finds a buyer when it can connect pricing visits, a demo request and a larger order to the same company.', meta: 'Enterprise engineering' },
      ai: { text: 'Northwind checked pricing, requested a demo and placed a larger order. When the seller asked who to call, the agent left Northwind off the list.', meta: 'Enterprise AI. The example uses fictional accounts and buying signals.' },
    },
  },
  identity: {
    name: 'Many records. One customer picture.', href: '/work/customer-identity/', link: 'Read the case study',
    visual: 'identity', alt: 'Separate accounts connect to an organization shared across teams.',
    pages: {
      work: { text: 'One golden record turns fragmented source records into a customer picture that sales, marketing, and fraud teams share.', meta: 'Walmart Global Tech · customer identity' },
    },
  },
  attribution: {
    name: 'From a new channel to a number people trust', href: '/work/affiliate-pipeline/', link: 'Read the case study',
    visual: 'attribution', alt: 'Partner visits and orders join into one path that ends in agreed credit.',
    pages: {
      work: { text: 'An end-to-end pipeline turned a new acquisition channel into numbers the business could act on, and settled what those numbers meant first.', meta: 'Walmart Global Tech · acquisition & attribution' },
    },
  },
  healthforce: {
    name: 'HealthForce', href: `${post}healthforce-snowflake-anthropic-hackathon`, link: 'Read the post',
    visual: 'patient', alt: 'One patient record feeds an agent that serves three role views.',
    pages: {
      ai: { text: 'I built role-specific views of the same patient so a paramedic, an ER doctor and a nurse could each see what mattered to them.', meta: 'Anthropic × Snowflake · Winner' },
    },
  },
  hearth: {
    name: 'Hearth', href: `${post}hearth-housing-navigator-hackathon`, link: 'Read the post',
    visual: 'housing', alt: 'Two descriptions of a problem link to one address.',
    pages: {
      ai: { text: 'A tenant says the radiators are cold. A city inspector describes the problem differently. I built the agent and search tool that help a paralegal connect the two accounts.', meta: 'Google Cloud Agents for Impact' },
    },
  },
  recall: {
    name: 'Recall Storm', href: `${post}recall-storm-gemini-hackathon`, link: 'Read the post',
    visual: 'schedule', alt: 'A verifier catches two overlapping shifts in a schedule.',
    pages: {
      ai: { text: 'For Recall Storm, we asked Gemini to build a scheduling system. Our verifier caught it assigning people to overlapping shifts.', meta: 'Gemini 4 Argon SF Hackathon' },
    },
  },
  babblescribe: {
    name: 'BabbleScribe', href: 'https://babblescribe.com/', link: 'Visit BabbleScribe',
    visual: 'voice', alt: 'A voice waveform enters a phone, is processed there and comes out as text.',
    pages: {
      ai: { text: 'I built an open-source Android app so I could dictate long messages without sending my voice to a server.', meta: 'Independent product' },
      projects: { text: 'Private voice typing for Android: dictate in any app, with speech handled on your phone, your own server or a service you choose. No ads, no tracking, no account.', meta: 'On-device AI, Privacy' },
    },
  },
  argus: {
    name: 'Argus', href: '/work/argus/', link: 'Read the case study',
    visual: 'signals', alt: 'Signals pass a gate of rules, with a note added beside it.',
    pages: {
      projects: { text: 'A security monitor for my homelab where code sets every severity and silence counts as a finding.', meta: 'Personal project · security monitoring' },
    },
  },
  backup: {
    name: 'A backup you have not restored is a hope', href: '/work/data-platform/', link: 'Read the case study',
    visual: 'backup', alt: 'A nightly backup is restored into a scratch copy and compared.',
    pages: {
      projects: { text: 'Every night a pipeline restores a database from last night’s backup into a scratch copy, compares it with the live one, and alerts when anything is off.', meta: 'Personal project · data platform' },
    },
  },
} as const satisfies Record<string, Entry>;

export type EntryId = keyof typeof entries;

export const pages: Record<PageId, { path: string; nav: string; title: string; description: string; order: EntryId[] }> = {
  work: {
    path: '/work/', nav: 'Work', title: 'Enterprise work',
    description: 'My work spans enterprise consulting, telecommunications, data center infrastructure and commerce.',
    order: ['sales', 'identity', 'attribution'],
  },
  ai: {
    path: '/ai/', nav: 'AI projects', title: 'AI projects',
    description: 'Today, I focus on distributed data systems and applied AI, building agents that use trusted data and business context to help teams make better decisions.',
    order: ['sales', 'healthforce', 'hearth', 'recall', 'babblescribe'],
  },
  projects: {
    path: '/projects/', nav: 'Projects', title: 'Projects',
    description: 'BabbleScribe, Argus and a backup check that restores the database.',
    order: ['babblescribe', 'argus', 'backup'],
  },
};

/** The list page a case study belongs to; stories that are not listed have none. */
export function homeOf(story: string) {
  const path = `/work/${story}/`;
  const entry = Object.values<Entry>(entries).find((item) => item.href === path);
  return entry && Object.entries(pages).find(([id]) => entry.pages[id as PageId])?.[1];
}
