// Builds shown on the home page, in the copy deck's words.
// `href` is the page the name links to. `source` is an optional public link.
export interface BuildLink { label: string; href: string }
export interface Build {
  id: string;
  name: string;
  /** Case builds open a page on this site; external builds leave it. */
  kind: 'case' | 'external';
  href: string;
  /** What it is. */
  what: string;
  /** What it shows. */
  summary: string;
  source?: BuildLink;
  date: string;
}

export const builds: Build[] = [
  { id: 'healthforce', name: 'HealthForce', kind: 'external', href: 'https://blog.sudharsana.dev/post/healthforce-snowflake-anthropic-hackathon', date: '2026-10-23',
    what: 'First place at the Anthropic and Snowflake hackathon, with a team',
    summary: 'One Snowflake Cortex Agent for the paramedic, the ER doctor and the nurse on the same patient.' },
  { id: 'ai-chat', name: 'AI chat agent', kind: 'case', href: '/work/ai-chat/', date: '2026-09-27',
    what: 'My self-hosted chat agent',
    summary: 'Decides in plain, tested code whether a question needs a tool before the model answers.' },
  { id: 'freshprobe', name: 'freshprobe', kind: 'case', href: '/work/freshprobe/', date: '2026-04-02',
    what: 'Open source freshness probe',
    summary: 'Answers FRESH, STALE or UNKNOWN instead of guessing.',
    source: { label: 'GitHub repository', href: 'https://github.com/Sudhan30/freshprobe' } },
  { id: 'babblescribe', name: 'BabbleScribe', kind: 'external', href: 'https://babblescribe.com/', date: '2026-11-23',
    what: 'Open source voice typing for Android',
    summary: 'Speech handled on the phone, your own server or a service you choose.',
    source: { label: 'GitHub repository', href: 'https://github.com/Sudhan30/babblescribe' } },
  { id: 'data-platform', name: 'Data platform', kind: 'case', href: '/work/data-platform/', date: '2026-09-27',
    what: 'My homelab’s nightly backup check',
    summary: 'Proves the backup by restoring it every night.' },
  { id: 'argus', name: 'Argus', kind: 'case', href: '/work/argus/', date: '2026-09-22',
    what: 'Security monitor for my homelab',
    summary: 'Rules decide every severity; a model may add a note.' },
];
