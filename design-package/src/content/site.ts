export const site = {
  name: 'Sudharsana',
  fullName: 'Sudharsana Rajasekaran',
  role: 'Staff Data Engineer',
  company: 'Walmart Global Tech',
  location: 'Sunnyvale, CA',
  introduction:
    'I architect revenue-critical data platforms, entity-resolution golden records, and production multi-agent AI systems.',
  curiosity:
    'The hard part of applied AI is everything around the model: canonical identity, deterministic grounding gates, latency budgets, and freshness guarantees that hold up after launch.',
  biography:
    'I am Sudharsana Rajasekaran, Staff Data Engineer at Walmart Global Tech. Over 10+ years across retail, cloud infrastructure, and telecom, I have built and owned the data foundations and agentic workflows that teams rely on for revenue decisions.',
  career:
    'My path spans business intelligence at Cognizant, 5G rollout analytics at Ericsson, global data center pipelines at Google, and Walmart’s B2B data platform across SalesTech, MarTech, and Fraud & Strategy.',
  linkedin: 'https://www.linkedin.com/in/sudharsanarajasekaran/',
  github: 'https://github.com/Sudhan30',
  blog: 'https://blog.sudharsana.dev',
};

export const projects = [
  {
    name: 'BabbleScribe',
    slug: 'babblescribe',
    url: 'https://babblescribe.com/',
    illustration: 'voice',
    hairlineFigure: 'riffle',
    displayLabel: 'Android app · private voice typing',
    category: 'On-device AI · Privacy',
    summary:
      'Private voice typing for Android. Dictate in any app with a voice keyboard or floating mic. Speech is recognized on-device, on your own server, or with a provider you choose, with optional local polishing, zero ads, and zero tracking.',
    description:
      'Private voice typing for Android: dictate in any app, with speech handled on your phone, your own server or a service you choose. No ads, no tracking, no account.',
    linkLabel: 'Visit BabbleScribe',
  },
] as const;

export const careerScale = [
  { value: '50+', label: 'Production pipelines', context: 'Walmart B2B SalesTech, MarTech & Fraud' },
  { value: '1.8M', label: 'Resolved B2B organizations', context: 'Customer golden record for 150+ stakeholders' },
  { value: '$750M+', label: 'Order GMV surfaced', context: 'Bidirectional CRM & revenue intelligence' },
] as const;
