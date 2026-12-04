import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { edges, nodes } from '../src/content/lineage.ts';

const workDir = new URL('../src/content/work/', import.meta.url);

test('every edge endpoint is a declared node', () => {
  const ids = new Set(nodes.map(node => node.id));
  assert.equal(ids.size, nodes.length, 'node ids are unique');
  for (const edge of edges) {
    assert.ok(ids.has(edge.from), `unknown source node "${edge.from}"`);
    assert.ok(ids.has(edge.to), `unknown target node "${edge.to}"`);
  }
});

test('every edge quote appears verbatim in its case file', async () => {
  for (const edge of edges) {
    const file = fileURLToPath(new URL(`${edge.slug}.md`, workDir));
    const text = await readFile(file, 'utf8');
    assert.ok(text.includes(edge.quote), `quote for ${edge.from} to ${edge.to} not found in ${edge.slug}.md: "${edge.quote}"`);
  }
});

test('every node with a link points at a case page', () => {
  for (const node of nodes.filter(node => node.href)) assert.match(node.href, /^\/work\/[a-z-]+\/$/);
});
