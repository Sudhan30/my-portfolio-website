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
    entries.push({ title, date, summary: oneSentence(readTag(item, 'description')), url });
  }
  entries.sort((a, b) => b.date.localeCompare(a.date));
  return entries.map((entry, index) => ({ ...entry, order: index + 1 }));
}
