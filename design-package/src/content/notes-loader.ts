import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Loader } from 'astro/loaders';
import { parseRss, type NoteEntry } from './notes-parser.ts';

const FEED = 'https://blog.sudharsana.dev/rss.xml';
const CURATED_DIR = new URL('./notes/', import.meta.url);

const MAX_BYTES = 512 * 1024;

/** Read a response body through a byte counter. Throws as soon as the cap is passed. */
async function readCapped(response: Response): Promise<string> {
  if (!response.body) throw new Error('feed had no body');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) { await reader.cancel(); throw new Error(`feed larger than ${MAX_BYTES} bytes`); }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function fromFeed(): Promise<NoteEntry[]> {
  const response = await fetch(FEED, { signal: AbortSignal.timeout(5000), redirect: 'error', headers: { accept: 'application/rss+xml, application/xml, text/xml' } });
  if (response.status !== 200) throw new Error(`feed answered ${response.status}`);
  if (new URL(response.url).origin !== new URL(FEED).origin) throw new Error('feed origin changed');
  const entries = parseRss(await readCapped(response));
  if (entries.length === 0) throw new Error('feed had zero usable items');
  return entries;
}

async function fromFiles(): Promise<NoteEntry[]> {
  const names = (await readdir(fileURLToPath(CURATED_DIR))).filter((name) => name.endsWith('.json')).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await readFile(new URL(name, CURATED_DIR), 'utf8')) as NoteEntry));
}

/**
 * The live feed decides which curated posts exist and when they were published, nothing more.
 * Display title and summary come from committed JSON keyed by URL, because feed titles are Title Case
 * and feed descriptions are not written as one line. Posts without a curated entry are dropped.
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
          const dropped = feed.filter((entry) => !byUrl.has(entry.url)).map((entry) => entry.url);
          if (dropped.length) logger.warn(`notes: dropped ${dropped.length} feed items with no curated entry: ${dropped.join(', ')}`);
          entries = feed.filter((entry) => byUrl.has(entry.url)).map((entry, index) => {
            const pick = byUrl.get(entry.url)!;
            return { ...entry, title: pick.title, summary: pick.summary, order: index + 1 };
          });
          if (entries.length === 0) throw new Error('feed had no curated posts');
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
