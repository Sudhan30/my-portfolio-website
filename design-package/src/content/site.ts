export const site = {
  name: 'Sudharsana',
  fullName: 'Sudharsana Rajasekaran',
  role: 'Staff Data Engineer',
  location: 'Bay Area',
  introduction:
    'Sudharsana Rajasekaran is a Staff Data Engineer at Walmart Global Tech. He builds AI agents, creates open-source Android software and writes about experiments with generative AI at hackathons.',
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
    title: 'Who gets credit for a sale?',
    summary:
      'One buyer might follow several referrals before placing an order. I worked with sales leaders to agree on a rule for assigning credit before I wrote the reporting logic.',
    href: '/work/affiliate-pipeline/',
    action: 'Compare attribution rules',
  },
  {
    ordinal: '02',
    title: 'What should an agent see?',
    summary:
      'A sales agent can overlook a busy account if the activity is split across records. I joined the signals before the agent ranked the accounts.',
    href: '/work/gtm-agents/',
    action: 'Compare the agent’s answers',
  },
  {
    ordinal: '03',
    title: 'Will last night’s backup restore?',
    summary:
      'A database dump can pass every file check and still fail during recovery. Each night I restore a database into a temporary copy and compare it with the original.',
    href: '/work/data-platform/',
    action: 'Simulate a failed restore',
  },
] as const;

export const focusPillars = [
  {
    ordinal: '01',
    diagram: 2,
    title: 'AI agents',
    summary:
      'When a seller asks who to call next, an agent looks up recent activity. I use feedback on its answers to find missing tools and build new test cases.',
    tags: ['LangGraph', 'Tool use', 'Evaluation'],
    alt: 'An agent checks a response against documents and database records.',
  },
  {
    ordinal: '02',
    diagram: 0,
    title: 'Data platforms',
    summary:
      'I build batch and streaming pipelines and check what arrives at the other end. A job can finish successfully even when a feed goes quiet.',
    tags: ['Spark', 'BigQuery', 'Airflow'],
    alt: 'Three data streams feed a layered lakehouse and emerge as a chart.',
  },
  {
    ordinal: '03',
    diagram: 3,
    title: 'Privacy and trust',
    summary:
      'For partner reporting, I match events using hashed identifiers. In BabbleScribe, I give people the option to keep speech on their phone.',
    tags: ['Attribution', 'Hashing', 'Local inference'],
    alt: 'Two partners match hashed identifiers without exchanging raw customer records.',
  },
  {
    ordinal: '04',
    diagram: 1,
    title: 'Account matching',
    summary:
      'I connect records for the same company while keeping subsidiaries distinct. Sales teams can see the group and still work with each account.',
    tags: ['Entity resolution', 'Account hierarchies'],
    alt: 'Separate account records connect to a parent company and its subsidiaries.',
  },
] as const;

export const careerHorizon = [
  {
    id: 'walmart',
    company: 'Walmart Global Tech',
    role: 'Staff Data Engineer',
    domain: 'Building data platforms and AI agents for Walmart Business.',
  },
  {
    id: 'google',
    company: 'Google (Contract)',
    role: 'Data Engineer',
    domain: 'Automated reporting for data center construction planning.',
  },
  {
    id: 'ericsson',
    company: 'Ericsson',
    role: 'Data Analyst Intern',
    domain: 'Used computer vision to help plan 5G deployments.',
  },
  {
    id: 'cognizant',
    company: 'Cognizant',
    role: 'Business Intelligence Consultant',
    domain: 'Led client projects from requirements through delivery and support.',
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
