// Small RSS 2.0 parser for the notes loader. No dependencies, no I/O.
// Maps feed items to the notes schema and skips any item it cannot trust.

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

/** Read one tag's text: CDATA stays literal, plain text is entity decoded. */
export function readTag(xml: string, tag: string): string {
  const found = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(xml);
  if (!found) return '';
  const body = found[1].trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(body);
  const text = cdata ? cdata[1] : decodeEntities(body);
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Trim a trailing site name such as " | Engineering Blog" from a title. */
export function cleanTitle(title: string): string {
  return title.replace(/\s+[|·–—-]\s+[^|·–—]*(?:sudharsana|blog)[^|·–—]*$/i, '').trim();
}

/** First sentence, at most `limit` characters, never cut mid word. */
export function oneSentence(text: string, limit = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const end = /[.!?](?=\s|$)/.exec(clean);
  let out = end ? clean.slice(0, end.index + 1) : clean;
  if (out.length > limit) {
    // Reserve one character for the ellipsis, then back up to the last space.
    const room = out.slice(0, limit);
    const cut = room.lastIndexOf(' ');
    out = (cut > 0 ? room.slice(0, cut) : room.slice(0, limit - 1)).replace(/[\s,;:\u2013\u2014-]+$/, '') + '\u2026';
  }
  return out;
}

function toIsoDate(raw: string): string {
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}

/** Parse RSS text into entries, newest first, order 1 = newest. Malformed items are skipped. */
export function parseRss(xml: string): NoteEntry[] {
  const items = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map((m) => m[1]);
  const entries: Omit<NoteEntry, 'order'>[] = [];
  for (const item of items) {
    const title = cleanTitle(readTag(item, 'title'));
    const url = readTag(item, 'link') || readTag(item, 'guid');
    const date = toIsoDate(readTag(item, 'pubDate'));
    if (!title || !date || !/^https?:\/\/\S+$/.test(url)) continue;
    try { new URL(url); } catch { continue; }
    entries.push({ title, date, summary: oneSentence(readTag(item, 'description')) || title, url });
  }
  entries.sort((a, b) => b.date.localeCompare(a.date));
  return entries.map((entry, index) => ({ ...entry, order: index + 1 }));
}
