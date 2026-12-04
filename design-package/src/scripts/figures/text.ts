// SVG text does not wrap. These helpers wrap a label into lines at build time
// (in the Astro component) and at run time (when a script swaps the words), so
// both draw the same tspans.

/** Greedy word wrap to at most `max` characters a line. */
export function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ').filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Replace a <text> element's content with one tspan per line, starting at its own y. */
export function setLines(el: SVGTextElement, lines: readonly string[], x: number, y: number, lineHeight: number) {
  const key = lines.join('\n');
  if (el.dataset.lines === key) return;
  el.dataset.lines = key;
  el.replaceChildren(...lines.map((line, index) => {
    const span = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
    span.setAttribute('x', String(x));
    span.setAttribute('y', String(y + index * lineHeight));
    span.textContent = line;
    return span;
  }));
}
