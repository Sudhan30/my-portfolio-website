// Small RSS 2.0 parser for the notes loader. No dependencies, no I/O.
// Maps feed items to the notes schema and skips any item it cannot trust.

/** `summary` is '' when the feed offers no complete sentence. */
export type NoteEntry = { title: string; date: string; summary: string; url: string; order: number };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === '#') {
      const code = body[1].toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[body.toLowerCase()] ?? match;
  });
}

const MAX_TITLE = 200;
const DAY_MS = 86_400_000;
const HOST = 'blog.sudharsana.dev';

/** Lowercase ASCII only. String#toLowerCase changes the length of some characters (U+0130), which would shift every slice index. */
function asciiLower(text: string): string {
  return text.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
}

/** Find the open tag `<tag` followed by `>` or whitespace. Returns [start, contentStart] or null. Linear: indexOf only. */
function openTag(xml: string, tag: string, from: number): [number, number] | null {
  const needle = `<${tag}`;
  let at = xml.indexOf(needle, from);
  while (at !== -1) {
    const next = xml[at + needle.length];
    if (next === '>' || next === ' ' || next === '\t' || next === '\n' || next === '\r') {
      const close = xml.indexOf('>', at + needle.length);
      if (close === -1) return null;
      return [at, close + 1];
    }
    at = xml.indexOf(needle, at + needle.length);
  }
  return null;
}

/** Read one tag's text: CDATA stays literal, plain text is entity decoded. */
export function readTag(xml: string, tag: string): string {
  const lower = asciiLower(xml);
  const name = tag.toLowerCase();
  const open = openTag(lower, name, 0);
  if (!open) return '';
  const end = lower.indexOf(`</${name}>`, open[1]);
  if (end === -1) return '';
  const body = xml.slice(open[1], end).trim();
  const text = body.startsWith('<![CDATA[') && body.endsWith(']]>') ? body.slice(9, -3) : decodeEntities(body);
  return text.replace(/<[^<>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Trim a trailing site name such as " | Engineering Blog" from a title. */
export function cleanTitle(title: string): string {
  if (title.length > MAX_TITLE) return title.trim();
  return title.replace(/\s+[|·–—-]\s+[^|·–—]*(?:sudharsana|blog)[^|·–—]*$/i, '').trim();
}

/** First complete sentence, or '' when none ends within `limit` characters. Never cuts a sentence. */
export function oneSentence(text: string, limit = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const end = /[.!?](?=\s|$)/.exec(clean);
  if (!end) return '';
  const sentence = clean.slice(0, end.index + 1);
  return sentence.length <= limit ? sentence : '';
}

function toIsoDate(raw: string): string {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  const iso = parsed.toISOString();
  // Years outside 0000 to 9999 serialise with a sign and six digits; reject them so the schema's YYYY-MM-DD check holds.
  return /^\d{4}-\d{2}-\d{2}T/.test(iso) ? iso.slice(0, 10) : '';
}

/** Split RSS text into item bodies. Stops at the first opener with no closing tag. */
function itemBodies(xml: string): string[] {
  const lower = asciiLower(xml);
  const bodies: string[] = [];
  let from = 0;
  for (;;) {
    const open = openTag(lower, 'item', from);
    if (!open) break;
    const end = lower.indexOf('</item>', open[1]);
    if (end === -1) break;
    bodies.push(xml.slice(open[1], end));
    from = end + 7;
  }
  return bodies;
}

/**
 * Parse RSS text into entries, newest first, order 1 = newest. Malformed items are skipped.
 * Only links on exactly https://blog.sudharsana.dev are kept, and items dated more than a day after `now` are dropped.
 */
export function parseRss(xml: string, now: number = Date.now()): NoteEntry[] {
  const entries: Omit<NoteEntry, 'order'>[] = [];
  for (const item of itemBodies(xml)) {
    const rawTitle = readTag(item, 'title');
    if (rawTitle.length > MAX_TITLE) continue;
    const title = cleanTitle(rawTitle);
    const date = toIsoDate(readTag(item, 'pubDate'));
    if (!title || !date || Date.parse(date) > now + DAY_MS) continue;
    let url: URL;
    try { url = new URL(readTag(item, 'link') || readTag(item, 'guid')); } catch { continue; }
    if (url.protocol !== 'https:' || url.host !== HOST || url.username || url.password) continue;
    entries.push({ title, date, summary: oneSentence(readTag(item, 'description')), url: url.href });
  }
  entries.sort((a, b) => b.date.localeCompare(a.date));
  return entries.map((entry, index) => ({ ...entry, order: index + 1 }));
}
