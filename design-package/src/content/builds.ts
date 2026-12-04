// Personal builds shown on the home page. Case builds point at their case page.
export interface Build {
  id: string;
  name: string;
  kind: 'case' | 'external';
  href: string;
  summary: string;
  credit?: string;
  date: string;
}

export const builds: Build[] = [
  { id: 'ai-chat', name: 'AI chat agent', kind: 'case', href: '/work/ai-chat/', date: '2026-09-27',
    summary: 'A self-hosted chat agent that scores every question, reaches for a tool when the answer lives in a real system, and says so when nothing can see it.' },
  { id: 'data-platform', name: 'Data platform', kind: 'case', href: '/work/data-platform/', date: '2026-09-27',
    summary: 'Every night a pipeline restores a database from last night’s backup into a scratch copy, compares it with the live one, and alerts when anything is off.' },
  { id: 'argus', name: 'Argus', kind: 'case', href: '/work/argus/', date: '2026-09-22',
    summary: 'Argus watches my homelab around the clock. Deterministic rules set every severity. A model may add a note, never change a level.' },
  { id: 'freshprobe', name: 'freshprobe', kind: 'case', href: '/work/freshprobe/', date: '2026-04-02',
    summary: 'freshprobe checks the evidence behind a successful response and returns a repeatable verdict an agent can act on: FRESH, STALE, or UNKNOWN.' },
  { id: 'healthforce', name: 'HealthForce', kind: 'external', href: 'https://blog.sudharsana.dev/post/healthforce-snowflake-anthropic-hackathon', date: '2026-10-23',
    credit: 'First place at the Anthropic and Snowflake hackathon, with a team',
    summary: 'A hackathon project built with a team. The write-up is on the blog.' },
  { id: 'babblescribe', name: 'BabbleScribe', kind: 'external', href: 'https://babblescribe.com/', date: '2026-11-23',
    summary: 'Private voice typing for Android. Dictate in any app with a voice keyboard or floating mic. Speech is recognized on the phone, on your own server, or with a service you choose, and polishing can run on the phone. It supports many languages, with no ads, no tracking and no account.' },
];
