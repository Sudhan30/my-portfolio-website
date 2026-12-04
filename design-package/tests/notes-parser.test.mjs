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
