export const site = {
  name: 'Sudharsana',
  fullName: 'Sudharsana Rajasekaran',
  role: 'Staff Data Engineer',
  location: 'Bay Area',
  introduction:
    'Sudharsana Rajasekaran is a Staff Data Engineer building enterprise data platforms and AI agents. Explore BabbleScribe and his generative AI hackathon projects.',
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
    title: 'Keep the data where it belongs',
    summary:
      'Sales wanted raw customer data in the CRM. I asked what they needed to see and built a view that answered the question without copying the underlying records.',
  },
  {
    title: 'Agree on credit before writing the query',
    summary:
      'A buyer can follow several referrals before placing an order. I worked with sales leaders to decide which touchpoint earns credit before I built the reporting logic.',
    href: '/work/affiliate-pipeline/',
    action: 'Compare attribution rules',
  },
  {
    title: 'Own the fix and the follow-up',
    summary:
      'When a revenue pipeline breaks on my watch, I lead the incident response. Once the data is flowing again, I add the check that would have caught the failure.',
  },
] as const;

export const focusPillars = [
  {
    diagram: 2,
    title: 'Agents in production',
    summary:
      'Before an agent reaches a seller, it has to pass an evaluation suite. After launch, I trace each thumbs-down and turn it into a new test.',
    tags: ['Human approval', 'Cost-aware routing', 'Tracing'],
    alt: 'An agent checks a response against documents and database records.',
  },
  {
    diagram: 0,
    title: 'Reliable streaming',
    summary:
      'Real-time syncs can miss events. Every night I compare what arrived with the source records and replay the missing changes.',
    tags: ['Spark', 'Kafka', 'Reconciliation'],
    alt: 'Incoming streams feed a shared data platform and a reporting view.',
  },
  {
    diagram: 3,
    title: 'Fraud and trust',
    summary:
      'When a business signs up, I combine signals that are weak on their own. A reviewer can see why a registration needs a closer look.',
    tags: ['Business verification', 'Risk scoring'],
    alt: 'Independent signals feed a shared verification step.',
  },
  {
    diagram: 1,
    title: 'Connected systems',
    summary:
      'Sales, marketing and finance each trust a different system. I keep customer records in sync across CRM, marketing, compensation and partner tools.',
    tags: ['CRM integration', 'Account matching'],
    alt: 'Separate accounts connect to an organization shared across teams.',
  },
  {
    diagram: 4,
    title: 'Revenue attribution',
    summary:
      'Partner clicks, visits and orders arrive on their own schedules. I connect them so sales can see which partners bring in new customers, and a late file gets flagged as late instead of showing up as a dip.',
    tags: ['Partner data', 'Data freshness', 'Last touch credit'],
    alt: 'Partner visits and orders join into one path that ends in agreed credit.',
  },
  {
    diagram: 5,
    title: 'Private, on-device AI',
    summary:
      'BabbleScribe can turn speech into text on the phone, so a message never has to leave it. I test how it handles spoken corrections in English and Tamil.',
    tags: ['Android', 'Speech recognition', 'Local models'],
    alt: 'A voice waveform enters a phone, is processed there and comes out as text.',
  },
] as const;

export const careerHorizon = [
  {
    id: 'walmart',
    company: 'Walmart Global Tech',
    role: 'Data Scientist → Senior Data Engineer → Staff Data Engineer',
    domain: 'I grew from building the first pipelines to leading work on production AI agents.',
  },
  {
    id: 'google',
    company: 'Google (Contract)',
    role: 'Data Engineer',
    domain: 'I standardized field reports before combining them so planners could compare construction progress across data centers.',
  },
  {
    id: 'ericsson',
    company: 'Ericsson',
    role: 'Data Analyst Intern',
    domain: 'I combined geospatial analysis with computer vision to help teams plan mobile network deployments.',
  },
  {
    id: 'cognizant',
    company: 'Cognizant',
    role: 'Business Intelligence Consultant',
    domain: 'I led client teams from the first requirements meeting through support after launch, building data warehouses for large enterprises.',
  },
] as const;

export const recognition = [
  { label: 'Anthropic × Snowflake hackathon winner', href: 'https://blog.sudharsana.dev/post/healthforce-snowflake-anthropic-hackathon' },
  { label: 'Ford Global ITO Recognition' },
  { label: 'Associate of the Quarter' },
  { label: 'Dean’s Excellence Scholarship' },
];

export const publications = [
  { label: 'IEEE · Energy detection under uncertain noise', href: 'https://doi.org/10.1109/ICRTIT.2014.6996150' },
  { label: 'Springer · Spectrum sensing in cognitive radios', href: 'https://doi.org/10.1007/978-81-322-2135-7_33' },
];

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
