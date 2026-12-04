import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Loader } from 'astro/loaders';
import { parseRss, type NoteEntry } from './notes-parser.ts';

const FEED = 'https://blog.sudharsana.dev/rss.xml';
const CURATED_DIR = new URL('./notes/', import.meta.url);

async function fromFeed(): Promise<NoteEntry[]> {
  const response = await fetch(FEED, { signal: AbortSignal.timeout(5000), headers: { accept: 'application/rss+xml, application/xml, text/xml' } });
  if (response.status !== 200) throw new Error(`feed answered ${response.status}`);
  const entries = parseRss(await response.text());
  if (entries.length === 0) throw new Error('feed had zero usable items');
  return entries;
}

async function fromFiles(): Promise<NoteEntry[]> {
  const names = (await readdir(fileURLToPath(CURATED_DIR))).filter((name) => name.endsWith('.json')).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await readFile(new URL(name, CURATED_DIR), 'utf8')) as NoteEntry));
}

/**
 * The live feed decides which posts exist and when they were published.
 * Display title and summary come from committed JSON keyed by URL, because feed titles are Title Case
 * and feed descriptions are not written as one line. A post without a curated entry keeps its feed
 * title and shows no summary.
 */
export function notesLoader(): Loader {
  return {
    name: 'notes-loader',
    async load({ store, parseData, generateDigest, logger }) {
      const curated = await fromFiles();
      const byUrl = new Map(curated.map((entry) => [entry.url, entry]));
      let entries: NoteEntry[];
      let source = 'curated JSON only';
      let reason = '';
      if (process.env.NOTES_SOURCE === 'fallback') { entries = curated; reason = ' (forced by NOTES_SOURCE)'; }
      else {
        try {
          const feed = await fromFeed();
          entries = feed.map((entry) => {
            const pick = byUrl.get(entry.url);
            if (!pick) logger.warn(`notes: no curated entry for ${entry.url}; showing the feed title and no summary`);
            return { ...entry, title: pick?.title ?? entry.title, summary: pick?.summary ?? '' };
          });
          source = 'live RSS feed with curated titles';
        } catch (error) { entries = curated; reason = ` (feed failed: ${error instanceof Error ? error.message : String(error)})`; }
      }
      store.clear();
      for (const entry of entries) {
        const id = new URL(entry.url).pathname.split('/').filter(Boolean).pop() ?? String(entry.order);
        const data = await parseData({ id, data: entry });
        store.set({ id, data, digest: generateDigest(entry) });
      }
      logger.info(`notes source: ${source}, ${entries.length} entries${reason}`);
    },
  };
}
