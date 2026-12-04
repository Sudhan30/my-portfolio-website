import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Loader } from 'astro/loaders';
import { parseRss, type NoteEntry } from './notes-parser.ts';

const FEED = 'https://blog.sudharsana.dev/rss.xml';
const FALLBACK_DIR = new URL('./notes/', import.meta.url);

async function fromFeed(): Promise<NoteEntry[]> {
  const response = await fetch(FEED, { signal: AbortSignal.timeout(5000), headers: { accept: 'application/rss+xml, application/xml, text/xml' } });
  if (response.status !== 200) throw new Error(`feed answered ${response.status}`);
  const entries = parseRss(await response.text());
  if (entries.length === 0) throw new Error('feed had zero usable items');
  return entries;
}

async function fromFiles(): Promise<NoteEntry[]> {
  const names = (await readdir(fileURLToPath(FALLBACK_DIR))).filter((name) => name.endsWith('.json')).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await readFile(new URL(name, FALLBACK_DIR), 'utf8')) as NoteEntry));
}

/** Notes come from the blog feed at build time; committed JSON is the fallback. Writes no files. */
export function notesLoader(): Loader {
  return {
    name: 'notes-loader',
    async load({ store, parseData, generateDigest, logger }) {
      let entries: NoteEntry[];
      let source = 'fallback JSON';
      let reason = '';
      if (process.env.NOTES_SOURCE === 'fallback') { entries = await fromFiles(); reason = ' (forced by NOTES_SOURCE)'; }
      else {
        try { entries = await fromFeed(); source = 'live RSS feed'; }
        catch (error) { entries = await fromFiles(); reason = ` (feed failed: ${error instanceof Error ? error.message : String(error)})`; }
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
