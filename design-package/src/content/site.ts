export const site = {
  name: 'Sudharsana',
  fullName: 'Sudharsana Rajasekaran',
  role: 'Staff Data Engineer',
  location: 'Bay Area',
  introduction:
    'Architecting enterprise data platforms, entity intelligence, and production AI systems.',
  linkedin: 'https://www.linkedin.com/in/sudharsanarajasekaran/',
  github: 'https://github.com/Sudhan30',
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
    title: '0-to-1 Business Translation',
    summary:
      'Embedding with product, sales, and risk teams early to turn ambiguous business goals into durable data contracts.',
  },
  {
    ordinal: '02',
    title: 'Ephemeral, Cost-Conscious Scale',
    summary:
      'Designing cloud-native compute that spins up on demand, enforces data quality SLOs, and scales cleanly without idle waste.',
  },
  {
    ordinal: '03',
    title: 'Privacy & Deterministic Boundaries',
    summary:
      'Hashing external partner signals, enforcing governance at the foundation, and placing strict deterministic guardrails around AI agents.',
  },
] as const;

export const focusPillars = [
  {
    ordinal: '01',
    title: 'Enterprise Data Platforms',
    summary:
      'From pre-revenue 0-to-1 foundations to enterprise scale: ephemeral cloud compute, streaming and batch lakehouses, and operational SLO governance.',
    tags: ['Ephemeral Compute', 'Cloud Lakehouse', 'Data Governance'],
    alt: 'Three data streams feed a layered lakehouse and emerge as a chart.',
  },
  {
    ordinal: '02',
    title: 'Customer 360 & Entity Intelligence',
    summary:
      'Unifying fragmented account, telemetry, and firmographic signals into a canonical organization hierarchy powering SalesTech and RevOps.',
    tags: ['Entity Resolution', 'Org Hierarchy', 'Privacy & Retention'],
    alt: 'Account records resolve into an organization hierarchy shared across teams.',
  },
  {
    ordinal: '03',
    title: 'Grounded Multi-Agent AI',
    summary:
      'Architecting deterministic guardrails, curated entity retrieval, read-only SQL boundaries, and evaluation loops around production AI workflows.',
    tags: ['Multi-Agent Systems', 'Deterministic Gates', 'Evaluation Loops'],
    alt: 'AI agents connect source documents and a database to a verified result.',
  },
  {
    ordinal: '04',
    title: 'Attribution & Trust Architecture',
    summary:
      'Privacy-preserving hashing across partner boundaries, ML-assisted fraud vetting, and auditable attribution frameworks for MarTech and Risk.',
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
