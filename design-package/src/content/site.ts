export const site = {
  name: 'Sudharsana',
  fullName: 'Sudharsana Rajasekaran',
  role: 'Staff Data Engineer',
  location: 'Bay Area',
  introduction:
    'Staff Data Engineer and founding data architect building customer identity systems, data platforms, and AI agents for B2B teams.',
  linkedin: 'https://www.linkedin.com/in/sudharsanarajasekaran/',
  github: 'https://github.com/Sudhan30',
  reddit: 'https://www.reddit.com/user/sudhan03/',
  blog: 'https://blog.sudharsana.dev',
};

export const projects = [
  {
    name: 'BabbleScribe',
    slug: 'babblescribe',
    url: 'https://babblescribe.com/',
    category: 'On-device AI, Privacy',
    summary:
      'Privacy-first voice typing for Android. Speech is recognized on-device, on your own server, or with a provider you choose, with optional local polishing, zero ads, and zero tracking.',
    description:
      'Private voice typing for Android: dictate in any app, with speech handled on your phone, your own server or a service you choose. No ads, no tracking, no account.',
    linkLabel: 'Visit BabbleScribe',
  },
] as const;

export const operatingPrinciples = [
  {
    ordinal: '01',
    title: 'When should two accounts merge?',
    summary:
      'A duplicate splits a customer’s history. A false match gives one company another’s history. I set the matching threshold by asking which error the team would be less likely to catch.',
    href: '/work/customer-identity/',
    action: 'Adjust the match threshold',
  },
  {
    ordinal: '02',
    title: 'Should an AI agent wake me up?',
    summary:
      'A model can explain why a signal matters. In Argus, I put the decision to page someone in testable rules so an alert still goes out if the model fails.',
    href: '/work/argus/',
    action: 'Test the alert rules',
  },
  {
    ordinal: '03',
    title: 'Can I recover from this backup?',
    summary:
      'A fresh, intact dump can still fail to restore. I test it in a scratch database and keep the backup job independent of the system it protects.',
    href: '/work/data-platform/',
    action: 'Try a failed restore',
  },
] as const;

export const focusPillars = [
  {
    ordinal: '01',
    title: 'Enterprise Data Platforms',
    summary:
      'I run batch and streaming workloads on shared data. Compute scales down after a job finishes, and freshness checks flag late feeds.',
    tags: ['Ephemeral Compute', 'Cloud Lakehouse', 'Data Governance'],
    alt: 'Three data streams feed a layered lakehouse and emerge as a chart.',
  },
  {
    ordinal: '02',
    title: 'Customer 360 & Entity Intelligence',
    summary:
      'I connect accounts to their parent companies and subsidiaries. When a record changes or gets deleted, the shared view has to change with it.',
    tags: ['Entity Resolution', 'Org Hierarchy', 'Privacy & Retention'],
    alt: 'Account records resolve into an organization hierarchy shared across teams.',
  },
  {
    ordinal: '03',
    title: 'Grounded Multi-Agent AI',
    summary:
      'I limit what agents can retrieve, keep database access read-only, and test answers against the records behind them.',
    tags: ['Multi-Agent Systems', 'Deterministic Gates', 'Evaluation Loops'],
    alt: 'AI agents connect source documents and a database to a verified result.',
  },
  {
    ordinal: '04',
    title: 'Attribution & Trust Architecture',
    summary:
      'I use hashed identifiers to match partner events without sharing raw customer details. Teams can trace how an order earned credit.',
    tags: ['Privacy Hashing', 'Fraud & Trust', 'Attribution Systems'],
    alt: 'Two partners match hashed keys to attribute an event without exchanging raw records.',
  },
] as const;

export const careerHorizon = [
  {
    id: 'walmart',
    company: 'Walmart Global Tech',
    role: 'Staff Data Engineer',
    domain: 'Enterprise Data Platforms & Applied AI',
  },
  {
    id: 'google',
    company: 'Google (Contract)',
    role: 'Data Engineer',
    domain: 'Global Infrastructure Pipelines',
  },
  {
    id: 'ericsson',
    company: 'Ericsson',
    role: 'Data & ML Analytics',
    domain: '5G Network & Computer Vision',
  },
  {
    id: 'cognizant',
    company: 'Cognizant',
    role: 'BI & Data Consulting',
    domain: 'Enterprise Reporting & ETL',
  },
] as const;

export const credentialsList = [
  {
    id: 'gcp',
    institution: 'Google Cloud',
    title: 'Google Cloud Certified Professional Data Engineer',
    subtitle: 'Certification · Google Cloud',
  },
  {
    id: 'utd',
    institution: 'The University of Texas at Dallas',
    title: 'M.S. in Business Analytics (Data Science)',
    subtitle: 'Graduate Degree',
  },
  {
    id: 'anna',
    institution: 'Anna University',
    title: 'B.E. in Electronics & Communication Engineering',
    subtitle: 'Undergraduate Degree',
  },
] as const;
