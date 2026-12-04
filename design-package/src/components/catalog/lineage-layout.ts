// Layered layout for the lineage graph, computed at build time. Columns come
// from the longest path from a source; rows come from the order within a
// column, pulled toward the average row of each node's upstream neighbours.
// The same layout is drawn twice: columns left to right on wide screens, and
// the same layers top to bottom on narrow ones, with rows becoming lanes.

export interface GraphNode { id: string; label: string; href?: string }
export interface GraphEdge { from: string; to: string }

export function layers(nodes: readonly GraphNode[], edges: readonly GraphEdge[]): Map<string, number> {
  const layer = new Map<string, number>();
  const visit = (id: string, stack: string[]): number => {
    if (layer.has(id)) return layer.get(id)!;
    if (stack.includes(id)) throw new Error(`lineage has a cycle through ${id}`);
    const incoming = edges.filter((edge) => edge.to === id);
    const value = incoming.length === 0 ? 0 : Math.max(...incoming.map((edge) => visit(edge.from, [...stack, id]))) + 1;
    layer.set(id, value);
    return value;
  };
  nodes.forEach((node) => visit(node.id, []));
  return layer;
}

/** Row position of every node, in lane units (0 is the first lane, fractions sit between lanes). */
export function rows(nodes: readonly GraphNode[], edges: readonly GraphEdge[], layer: Map<string, number>): Map<string, number> {
  const row = new Map<string, number>();
  const depth = Math.max(...layer.values());
  for (let column = 0; column <= depth; column++) {
    const members = nodes.filter((node) => layer.get(node.id) === column);
    if (column === 0) { members.forEach((node, index) => row.set(node.id, index)); continue; }
    const wanted = members.map((node) => {
      const upstream = edges.filter((edge) => edge.to === node.id).map((edge) => row.get(edge.from)!);
      return { id: node.id, at: upstream.reduce((sum, value) => sum + value, 0) / upstream.length };
    }).sort((a, b) => a.at - b.at);
    let floor = -Infinity;
    for (const item of wanted) { floor = Math.max(item.at, floor + 1); row.set(item.id, floor); }
  }
  return row;
}

/** Every node upstream of `id`, and every node downstream, by walking the edges. */
export function related(id: string, edges: readonly GraphEdge[]) {
  const walk = (start: string, next: (edge: GraphEdge) => [string, string]) => {
    const seen = new Set<string>();
    const queue = [start];
    while (queue.length) {
      const current = queue.pop()!;
      for (const edge of edges) { const [here, there] = next(edge); if (here === current && !seen.has(there)) { seen.add(there); queue.push(there); } }
    }
    return seen;
  };
  const up = walk(id, (edge) => [edge.to, edge.from]);
  const down = walk(id, (edge) => [edge.from, edge.to]);
  return { up, down };
}

/** The ids whose hover or focus lights this node: itself, and every node on its upstream or downstream path. */
export function lit(nodeId: string, edges: readonly GraphEdge[]): Set<string> {
  const { up, down } = related(nodeId, edges);
  return new Set([nodeId, ...up, ...down]);
}

/** Does hovering `hovered` light this edge? True when the edge sits on the hovered node's upstream or downstream path. */
export function edgeLit(hovered: string, edge: GraphEdge, edges: readonly GraphEdge[]): boolean {
  const { up, down } = related(hovered, edges);
  return edge.to === hovered || up.has(edge.to) || edge.from === hovered || down.has(edge.from);
}
