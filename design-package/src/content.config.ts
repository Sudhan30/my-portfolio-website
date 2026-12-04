import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { notesLoader } from './content/notes-loader.ts';

// Committed content links must be https. z.httpUrl() would also accept http.
const httpsUrl = z.url({ protocol: /^https$/ });

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    subtitle: z.string(), date: z.string(), updated: z.string(),
    /** Public link to the project's own source; builds without one read "Private repository". */
    source: httpsUrl.optional(),
    headline: z.string(), summary: z.string(), decision: z.string(),
    role: z.string(),
    /** Short form of the role for the side panel. */
    roleShort: z.string(),
    alternatives: z.array(z.string()).min(1),
    /** An outcome row, or for builds a key fact. A non numeric value renders in the sans face. */
    outcomes: z.array(z.object({ label: z.string(), value: z.string(), qualifier: z.string().default(''), evidence: z.enum(['public', 'self-reported']), href: httpsUrl.optional() })),
    domains: z.array(z.string()),
    references: z.array(z.object({ title: z.string(), url: httpsUrl, date: z.string().optional() })).default([]),
    figure: z.enum(['ask-account', 'resolve-records', 'follow-click', 'decide-answer', 'verified-backup', 'severity-gate', 'fresh-vote']).optional(),
    /** True when the outcomes are design properties, not results: shown as key facts, with no evidence label. */
    keyFacts: z.boolean().default(false),
    group: z.enum(['professional', 'personal']), order: z.number(),
  }),
});
const notes = defineCollection({
  loader: notesLoader(),
  schema: z.object({ title: z.string(), date: z.iso.date(), summary: z.string(), url: httpsUrl, order: z.number() }),
});
const experience = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/experience' }),
  schema: z.object({ company: z.string(), role: z.string(), period: z.string(), order: z.number(), line: z.string().optional() }),
});
export const collections = { work, notes, experience };
