import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// The side panel row for a case must carry its first outcome's own label, never a
// sentence assembled from the value. Reads the built pages, so run it after `npm run build`.
const workDir = new URL('../src/content/work/', import.meta.url);
const buildDir = new URL('../../build/work/', import.meta.url);

const firstLabel = (markdown) => markdown.match(/^outcomes:\s*\n\s*- label: "([^"]+)"/m)?.[1];
const decode = (text) => text.replaceAll('&#39;', "'").replaceAll('&amp;', '&').replaceAll('&quot;', '"');

test('every case panel row is labelled with its first outcome label', async () => {
  const slugs = (await readdir(fileURLToPath(workDir))).filter((file) => file.endsWith('.md')).map((file) => file.slice(0, -3));
  assert.ok(slugs.length >= 7, 'found the case files');
  for (const slug of slugs) {
    const label = firstLabel(await readFile(new URL(`${slug}.md`, workDir), 'utf8'));
    assert.ok(label, `${slug}: first outcome label found in the case file`);
    const html = await readFile(new URL(`${slug}/index.html`, buildDir), 'utf8');
    const panel = html.match(/<dl class="meta-rail">([\s\S]*?)<\/dl>/)?.[1];
    assert.ok(panel, `${slug}: built page has a side panel`);
    const rows = [...panel.matchAll(/<dt>([^<]*)<\/dt>/g)].map((match) => decode(match[1]));
    assert.ok(rows.includes(label), `${slug}: panel rows ${JSON.stringify(rows)} lack the first outcome label "${label}"`);
  }
});
