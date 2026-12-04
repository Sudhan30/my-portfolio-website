import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanTitle, decodeEntities, oneSentence, parseRss } from '../src/content/notes-parser.ts';

const long = 'Word '.repeat(60).trim();
const fixture = `<?xml version="1.0"?><rss version="2.0"><channel><title>Blog</title>
<item><title><![CDATA[Older post: CDATA & raw | Engineering Blog]]></title><link>https://blog.sudharsana.dev/post/older</link>
<pubDate>Mon, 03 Nov 2026 00:00:00 GMT</pubDate>
<description><![CDATA[First sentence here. Second sentence is dropped.]]></description></item>
<item><title>Newest &amp; best &#8212; entities &quot;ok&quot;</title><link>https://blog.sudharsana.dev/post/newest</link>
<pubDate>Tue, 01 Dec 2026 00:00:00 GMT</pubDate>
<description>It&apos;s &lt;b&gt;plain&lt;/b&gt; text with entities! More follows.</description></item>
<item><title>No description</title><link>https://blog.sudharsana.dev/post/nodesc</link><pubDate>Sat, 14 Nov 2026 00:00:00 GMT</pubDate></item>
<item><title>Broken: no date</title><link>https://blog.sudharsana.dev/post/nodate</link><description>x</description></item>
<item><title>Broken: bad link</title><link>not a url</link><pubDate>Sat, 14 Nov 2026 00:00:00 GMT</pubDate></item>
<item><title>Long</title><link>https://blog.sudharsana.dev/post/long</link><pubDate>Fri, 06 Nov 2026 00:00:00 GMT</pubDate><description>${long}</description></item>
</channel></rss>`;

test('maps items, skips malformed ones, orders newest first', () => {
  const entries = parseRss(fixture);
  assert.deepEqual(entries.map((e) => [e.order, e.date, e.url.split('/').pop()]), [
    [1, '2026-12-01', 'newest'], [2, '2026-11-14', 'nodesc'], [3, '2026-11-06', 'long'], [4, '2026-11-03', 'older'],
  ]);
});

test('handles CDATA, entities and trailing site names', () => {
  const [newest, , , older] = parseRss(fixture);
  assert.equal(newest.title, 'Newest & best — entities "ok"');
  assert.equal(newest.summary, "It's plain text with entities!");
  assert.equal(older.title, 'Older post: CDATA & raw');
  assert.equal(older.summary, 'First sentence here.');
});

test('a missing description gives an empty summary, never the title', () => {
  assert.equal(parseRss(fixture)[1].summary, '');
});

test('oneSentence returns only a complete sentence', () => {
  assert.equal(oneSentence('Short one. And more.'), 'Short one.');
  assert.equal(oneSentence('No full stop here'), '');
  assert.equal(oneSentence(''), '');
  assert.equal(oneSentence('a'.repeat(300) + '.', 200), '');
  assert.equal(oneSentence('Version 1.2 ships today. Next.'), 'Version 1.2 ships today.');
});

test('a long unfinished description gives an empty summary, not a cut fragment', () => {
  assert.equal(parseRss(fixture)[2].summary, '');
});

test('empty and garbage input yield no entries', () => {
  assert.deepEqual(parseRss(''), []);
  assert.deepEqual(parseRss('<html>not a feed</html>'), []);
});

test('helpers', () => {
  assert.equal(decodeEntities('&#x41;&#66;&unknown;'), 'AB&unknown;');
  assert.equal(cleanTitle('Post - Sudharsana Rajasekaran, Engineering Blog'), 'Post');
  assert.equal(cleanTitle('A fix - and a retry'), 'A fix - and a retry');
});

test('rejects foreign origins, lookalike hosts and far future dates; stores href', () => {
  const item = (link, date, title = 'T') => `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item>`;
  const now = Date.parse('2026-12-04T00:00:00Z');
  const xml = '<rss>' + [
    item('https://blog.sudharsana.dev/post/ok', 'Thu, 03 Dec 2026 00:00:00 GMT'),
    item('http://blog.sudharsana.dev/post/http', 'Thu, 03 Dec 2026 00:00:00 GMT'),
    item('https://blog.sudharsana.dev.evil.com/post/x', 'Thu, 03 Dec 2026 00:00:00 GMT'),
    item('https://evil.com/blog.sudharsana.dev', 'Thu, 03 Dec 2026 00:00:00 GMT'),
    item('https://user@blog.sudharsana.dev@evil.com/x', 'Thu, 03 Dec 2026 00:00:00 GMT'),
    item('https://blog.sudharsana.dev/post/future', 'Mon, 01 Jan 2029 00:00:00 GMT'),
    item('https://blog.sudharsana.dev/post/longtitle', 'Thu, 03 Dec 2026 00:00:00 GMT', 'x'.repeat(201)),
  ].join('') + '</rss>';
  assert.deepEqual(parseRss(xml, now).map((e) => e.url), ['https://blog.sudharsana.dev/post/ok']);
});

test('a 1 MB hostile feed parses in under 500 ms', () => {
  const parts = [
    '<item>'.repeat(60_000),
    '<item><title>x</title><description><![CDATA[' + '<'.repeat(200_000) + ']]></description>',
    '<item><title>' + 'a - blog '.repeat(20_000) + '</title><link>https://blog.sudharsana.dev/p</link><pubDate>Thu, 03 Dec 2026 00:00:00 GMT</pubDate>',
    '<item><title>x<' + 'a'.repeat(100_000),
  ];
  const input = parts.join('').slice(0, 1_048_576).padEnd(1_048_576, '<');
  const start = performance.now();
  const result = parseRss(input);
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 500, `took ${elapsed} ms`);
  assert.deepEqual(result, []);
});

const item = (title, link = 'https://blog.sudharsana.dev/post/x', date = 'Tue, 01 Dec 2026 00:00:00 GMT') =>
  `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item>`;
const feed = (...items) => `<rss><channel><title>Blog</title>${items.join('')}</channel></rss>`;

test('a dotted capital I in the channel and item titles does not shift slicing', () => {
  const xml = `<rss><channel><title>İİİ Blog</title>${item('İstanbul notes')}${item('Second İ post', 'https://blog.sudharsana.dev/post/y', 'Mon, 30 Nov 2026 00:00:00 GMT')}</channel></rss>`;
  const entries = parseRss(xml);
  assert.deepEqual(entries.map((e) => e.title), ['İstanbul notes', 'Second İ post']);
  assert.equal(entries[1].url, 'https://blog.sudharsana.dev/post/y');
});

test('cleanTitle returns quickly on a crafted 20,000 character title', () => {
  for (const crafted of [' - '.repeat(6667), ' | blog'.repeat(2858), ' -'.repeat(10000), ' '.repeat(20000) + '-x']) {
    const start = performance.now();
    cleanTitle(crafted);
    assert.ok(performance.now() - start < 50, 'cleanTitle too slow');
  }
});

test('rejects links that are not plain https on the blog host', () => {
  for (const link of [
    'blob:https://blog.sudharsana.dev/uuid',
    'https://user@blog.sudharsana.dev/post/x',
    'https://user:pass@blog.sudharsana.dev/post/x',
    'http://blog.sudharsana.dev/post/x',
    'https://blog.sudharsana.dev.evil.example/post/x',
    'https://blog.sudharsana.dev:8443/post/x',
  ]) assert.deepEqual(parseRss(feed(item('Post', link))), [], link);
  assert.equal(parseRss(feed(item('Post'))).length, 1);
});

test('drops items whose date is not a plausible year', () => {
  const entries = parseRss(feed(item('Old', undefined, 'Mon, 01 Jan -0001 00:00:00 GMT'), item('Negative', undefined, '-000001-01-01T00:00:00Z'), item('Fine')));
  assert.deepEqual(entries.map((e) => e.title), ['Fine']);
  assert.equal(entries[0].date, '2026-12-01');
});
