import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { notesLoader } from './content/notes-loader.ts';

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    title: z.string(), subtitle: z.string(), date: z.string(),
    status: z.literal('draft'), source: z.url().optional(),
    sourceLabel: z.string(), illustration: z.enum(['chat', 'sql', 'probe', 'agents', 'identity', 'pipeline', 'platform', 'sentinel']).optional(),
    headline: z.string(), role: z.string(), alternatives: z.array(z.string()).min(1),
    outcomes: z.array(z.object({ label: z.string(), value: z.string(), qualifier: z.string(), evidence: z.enum(['public', 'self-reported']), href: z.url().optional() })),
    updated: z.string(), domains: z.array(z.string()),
    references: z.array(z.object({ title: z.string(), url: z.url(), date: z.string() })).default([]),
    change: z.string().optional(),
    figure: z.enum(['ask-account', 'resolve-records', 'follow-click', 'decide-answer', 'verified-backup', 'severity-gate', 'fresh-vote']).optional(),
    closing: z.string().default('Good systems start with good questions.'),
    group: z.enum(['professional', 'personal']), order: z.number(),
    summary: z.string(), decision: z.string(), category: z.string(),
    displayLabel: z.string(), evidenceLabel: z.string(), evidenceNote: z.string(), caption: z.string(),
    metrics: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
  }),
});
const notes = defineCollection({
  loader: notesLoader(),
  schema: z.object({ title: z.string(), date: z.string(), summary: z.string(), url: z.url(), order: z.number() }),
});
const experience = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/experience' }),
  schema: z.object({ company: z.string(), role: z.string(), period: z.string(), order: z.number(), summary: z.string(), chapter: z.string() }),
});
export const collections = { work, notes, experience };
