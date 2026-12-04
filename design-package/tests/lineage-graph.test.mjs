import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { edges, nodes } from '../src/content/lineage.ts';
import { layers, rows, lit, edgeLit } from '../src/components/catalog/lineage-layout.ts';

test('every edge points forward and every node gets a layer and a row', () => {
  const layer = layers(nodes, edges);
  const row = rows(nodes, edges, layer);
  for (const node of nodes) {
    assert.ok(layer.has(node.id), `${node.id} has a layer`);
    assert.ok(row.has(node.id), `${node.id} has a row`);
  }
  for (const edge of edges) assert.ok(layer.get(edge.to) > layer.get(edge.from), `${edge.from} to ${edge.to} runs forward`);
});

test('nodes in one layer never share a row', () => {
  const layer = layers(nodes, edges);
  const row = rows(nodes, edges, layer);
  const seen = new Set();
  for (const node of nodes) {
    const key = `${layer.get(node.id)}:${row.get(node.id)}`;
    assert.ok(!seen.has(key), `two nodes share ${key}`);
    seen.add(key);
  }
});

test('a node lights its upstream and downstream path and nothing beside it', () => {
  const sample = [
    { from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'b', to: 'd' }, { from: 'x', to: 'd' },
  ];
  assert.deepEqual([...lit('b', sample)].sort(), ['a', 'b', 'c', 'd']);
  assert.equal(edgeLit('b', sample[3], sample), false, 'x to d is a sibling path, not b\'s');
  assert.equal(edgeLit('b', sample[2], sample), true);
  assert.equal(edgeLit('d', sample[3], sample), true);
});

test('lineage.css has a hover and focus rule for every node in lineage.ts', async () => {
  const css = await readFile(new URL('../src/styles/lineage.css', import.meta.url), 'utf8');
  for (const node of nodes) {
    assert.ok(css.includes(`[data-node="${node.id}"]:hover, [data-node="${node.id}"]:focus-visible`), `no :has() rule for ${node.id} in lineage.css`);
    assert.ok(css.includes(`.r-${node.id}`), `no lit-state rule for ${node.id} in lineage.css`);
  }
});
