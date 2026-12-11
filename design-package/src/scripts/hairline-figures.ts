import {
  patch,
  query,
  relay,
  riffle,
  sieve,
  stack,
  terrain,
  vault,
  type Figure,
  type HairlineOptions,
} from '@lucasmarkes/hairline';

export type HairlineFigureId =
  | 'platform-stack'
  | 'terrain'
  | 'query'
  | 'relay'
  | 'riffle'
  | 'stack'
  | 'vault'
  | 'sieve'
  | 'patch';

export const CASE_FIGURE_MAP: Record<string, HairlineFigureId> = {
  'customer-identity': 'sieve',
  'gtm-agents': 'relay',
  'data-platform': 'terrain',
  'affiliate-pipeline': 'patch',
  'ai-chat': 'query',
  argus: 'vault',
  freshprobe: 'stack',
  BabbleScribe: 'riffle',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

type Vec2 = [number, number];

interface IsoCam {
  c: number;
  s: number;
  k: number;
  zf: number;
  scale: number;
  ox: number;
  oy: number;
}

function createCam(azDeg: number, k: number, scale: number, ox: number, oy: number): IsoCam {
  const az = (azDeg * Math.PI) / 180;
  return {
    c: Math.cos(az),
    s: Math.sin(az),
    k,
    zf: Math.sqrt(1 - k * k),
    scale,
    ox,
    oy,
  };
}

function proj(cam: IsoCam, x: number, y: number, z: number): Vec2 {
  const rx = x * cam.c - y * cam.s;
  const ry = x * cam.s + y * cam.c;
  return [
    Math.round((cam.ox + cam.scale * rx) * 100) / 100,
    Math.round((cam.oy + cam.scale * (ry * cam.k - z * cam.zf)) * 100) / 100,
  ];
}

function polyPath(pts: Vec2[]): string {
  return `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}Z`;
}

function segPath(a: Vec2, b: Vec2): string {
  return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
}

function mkSvg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent: Element,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) {
    el.setAttribute(key, String(val));
  }
  parent.appendChild(el);
  return el;
}

interface SlabPaths {
  sil: SVGPathElement;
  crease: SVGPathElement;
}

function createSlabGroup(parent: Element): SlabPaths {
  const g = mkSvg('g', {}, parent);
  const sil = mkSvg('path', { class: 'sil' }, g);
  const crease = mkSvg('path', { class: 'nf lo' }, g);
  return { sil, crease };
}

function updateSlab(
  cam: IsoCam,
  slab: SlabPaths,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z0: number,
  z1: number,
  highlight = false,
): void {
  // Isometric box with top face, front-left face (y = y1), and front-right face (x = x1)
  const t00 = proj(cam, x0, y0, z1);
  const t10 = proj(cam, x1, y0, z1);
  const t11 = proj(cam, x1, y1, z1);
  const t01 = proj(cam, x0, y1, z1);

  const b10 = proj(cam, x1, y0, z0);
  const b11 = proj(cam, x1, y1, z0);
  const b01 = proj(cam, x0, y1, z0);

  // Outer silhouette clockwise around visible faces
  slab.sil.setAttribute('d', polyPath([t00, t10, b10, b11, b01, t01]));
  slab.sil.setAttribute('class', highlight ? 'hi' : 'sil');

  // Internal visible creases (front top edges + front vertical edge)
  const creaseD = [
    segPath(t01, t11),
    segPath(t11, t10),
    segPath(t11, b11),
  ].join('');
  slab.crease.setAttribute('d', creaseD);
  slab.crease.setAttribute('class', highlight ? 'nf' : 'nf lo');
}

const LAYER_READOUTS = {
  rest: '3 layers · 50+ pipelines -> 1.8M orgs -> LangGraph agents',
  0: 'layer 01 · data platform · 50+ pipelines · $750M+ GMV',
  1: 'layer 02 · golden record · 1.8M orgs resolved · 150+ users',
  2: 'layer 03 · langgraph agents · grounded sales & marketing',
} as const;

/**
 * Custom pointer-reactive isometric hero figure matching Hairline's exact visual grammar.
 * Zero runtime <style> tags, zero element.style.* mutations, pure SVG d/cx/cy updates.
 */
export function platformStack(el: HTMLElement, options: HairlineOptions = {}): Figure {
  const opts: HairlineOptions = { ...options };
  const doc = el.ownerDocument;
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  el.setAttribute('data-hairline', 'platform-stack');
  el.setAttribute('role', 'img');
  el.setAttribute(
    'aria-label',
    opts.label ??
      'Isometric three-layer architecture: 50+ data pipelines at base, 1.8M golden-record organizations in middle, LangGraph agents on top.',
  );

  const svg = mkSvg('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, el);

  // Back-to-front painter groups
  const baseGroup = mkSvg('g', {}, svg);
  const baseSlab = createSlabGroup(baseGroup);
  const baseGrid = mkSvg('path', { class: 'nf lo' }, baseGroup);

  // 4x4 pipeline pillars on top of base slab
  const pillars: Array<{ x: number; y: number; slab: SlabPaths }> = [];
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      pillars.push({
        x: -1.35 + gx * 0.9,
        y: -1.35 + gy * 0.9,
        slab: createSlabGroup(baseGroup),
      });
    }
  }

  // Vertical data bus connectors from base to middle plane
  const lowerLinks = mkSvg('path', { class: 'nf dash' }, svg);

  // Middle plane: Golden Record (1.8M orgs)
  const midGroup = mkSvg('g', {}, svg);
  const midSlab = createSlabGroup(midGroup);
  const midLinks = mkSvg('path', { class: 'nf lo' }, midGroup);
  const sourceCoords: Array<[number, number]> = [
    [-1.15, -0.95],
    [1.1, -0.95],
    [-1.15, 0.95],
    [1.1, 0.95],
    [0.0, -1.1],
  ];
  const sourceDots = sourceCoords.map(() =>
    mkSvg('ellipse', { rx: 3.2, ry: 1.8, class: 'dot m' }, midGroup),
  );
  const goldenDot = mkSvg('ellipse', { rx: 4.8, ry: 2.7, class: 'dot' }, midGroup);

  // Grounding links from Golden Record up to Agents
  const upperLinks = mkSvg('path', { class: 'nf' }, svg);

  // Top layer: LangGraph Agents (3 tiles)
  const topGroup = mkSvg('g', {}, svg);
  const agentSpecs: Array<{ x0: number; y0: number; x1: number; y1: number; node: [number, number] }> = [
    { x0: -1.45, y0: -1.15, x1: -0.35, y1: -0.15, node: [-0.9, -0.65] },
    { x0: 0.35, y0: -1.15, x1: 1.45, y1: -0.15, node: [0.9, -0.65] },
    { x0: -0.55, y0: 0.25, x1: 0.55, y1: 1.25, node: [0, 0.75] },
  ];
  const agentSlabs = agentSpecs.map(() => createSlabGroup(topGroup));
  const agentDots = agentSpecs.map(() =>
    mkSvg('ellipse', { rx: 3.4, ry: 1.9, class: 'dot' }, topGroup),
  );

  // State
  let targetNx = 0;
  let targetNy = 0;
  let curNx = 0;
  let curNy = 0;
  let targetHover = 0;
  let curHover = 0;
  let activeLayer: -1 | 0 | 1 | 2 = -1;
  let lastRead = '';
  let rafId = 0;
  let dead = false;

  function emitRead(text: string): void {
    if (text === lastRead) return;
    lastRead = text;
    opts.onRead?.(text);
  }

  function render(): void {
    const intensity = Math.max(0, Math.min(1, opts.intensity ?? 0.6));
    const cam = createCam(36 + curNx * 5 * intensity, 0.56, 44, 200, 174);

    // Layer elevations expand subtly on hover
    const lift = curHover * 0.26 * intensity;
    const zBase0 = -0.55;
    const zBase1 = -0.22;
    const zMid0 = 0.62 + (activeLayer === 1 ? lift * 0.8 : lift * 0.35);
    const zMid1 = zMid0 + 0.18;
    const zTop0 = 1.65 + (activeLayer === 2 ? lift * 1.45 : lift * 0.75);
    const zTop1 = zTop0 + 0.22;

    // 1. Base data-platform plinth
    updateSlab(cam, baseSlab, -1.85, -1.85, 1.85, 1.85, zBase0, zBase1, activeLayer === 0);

    // Subtle grid lines on top of base
    const gridSegs: string[] = [];
    for (const c of [-0.9, 0, 0.9]) {
      gridSegs.push(segPath(proj(cam, c, -1.75, zBase1), proj(cam, c, 1.75, zBase1)));
      gridSegs.push(segPath(proj(cam, -1.75, c, zBase1), proj(cam, 1.75, c, zBase1)));
    }
    baseGrid.setAttribute('d', gridSegs.join(''));

    // Pipeline pillars respond to pointer proximity
    for (const p of pillars) {
      const dx = p.x - curNx * 1.6;
      const dy = p.y - curNy * 1.6;
      const dist = Math.hypot(dx, dy);
      const pulse = curHover * Math.max(0, 1 - dist / 2.2) * 0.32 * intensity;
      const h = 0.1 + pulse + (activeLayer === 0 ? 0.08 : 0);
      updateSlab(
        cam,
        p.slab,
        p.x - 0.18,
        p.y - 0.18,
        p.x + 0.18,
        p.y + 0.18,
        zBase1,
        zBase1 + h,
        activeLayer === 0 && pulse > 0.12,
      );
    }

    // 2. Links from base to golden record
    const lowerSegs = sourceCoords.map(([sx, sy]) =>
      segPath(proj(cam, sx, sy, zBase1 + 0.08), proj(cam, sx, sy, zMid0)),
    );
    lowerLinks.setAttribute('d', lowerSegs.join(''));

    // 3. Middle golden-record plane
    updateSlab(cam, midSlab, -1.55, -1.55, 1.55, 1.55, zMid0, zMid1, activeLayer === 1);

    const centerPt = proj(cam, 0, 0, zMid1);
    const midLinkSegs: string[] = [];
    sourceCoords.forEach(([sx, sy], idx) => {
      const pt = proj(cam, sx, sy, zMid1);
      midLinkSegs.push(segPath(pt, centerPt));
      sourceDots[idx].setAttribute('cx', String(pt[0]));
      sourceDots[idx].setAttribute('cy', String(pt[1]));
      sourceDots[idx].setAttribute('class', activeLayer === 1 ? 'dot' : 'dot m');
    });
    midLinks.setAttribute('d', midLinkSegs.join(''));
    midLinks.setAttribute('class', activeLayer === 1 ? 'nf hi' : 'nf lo');

    goldenDot.setAttribute('cx', String(centerPt[0]));
    goldenDot.setAttribute('cy', String(centerPt[1]));

    // 4. Grounding links from golden record to top agents
    const upperSegs = agentSpecs.map((spec) =>
      segPath(centerPt, proj(cam, spec.node[0], spec.node[1], zTop0)),
    );
    upperLinks.setAttribute('d', upperSegs.join(''));
    upperLinks.setAttribute('class', activeLayer === 2 ? 'nf hi' : 'nf');

    // 5. Top LangGraph agent tiles
    agentSpecs.forEach((spec, idx) => {
      const localLift =
        activeLayer === 2 ? Math.max(0, 1 - Math.hypot(spec.node[0] - curNx, spec.node[1] - curNy) * 0.5) * 0.12 : 0;
      updateSlab(
        cam,
        agentSlabs[idx],
        spec.x0,
        spec.y0,
        spec.x1,
        spec.y1,
        zTop0 + localLift,
        zTop1 + localLift,
        activeLayer === 2,
      );
      const nodePt = proj(cam, spec.node[0], spec.node[1], zTop1 + localLift);
      agentDots[idx].setAttribute('cx', String(nodePt[0]));
      agentDots[idx].setAttribute('cy', String(nodePt[1]));
      agentDots[idx].setAttribute('class', activeLayer === 2 ? 'dot' : 'dot m');
    });
  }

  function tick(): void {
    rafId = 0;
    if (dead) return;

    if (reducedMotion) {
      curNx = targetNx;
      curNy = targetNy;
      curHover = targetHover;
      render();
      return;
    }

    const ease = 0.14;
    curNx += (targetNx - curNx) * ease;
    curNy += (targetNy - curNy) * ease;
    curHover += (targetHover - curHover) * ease;
    render();

    if (
      Math.abs(targetNx - curNx) > 0.002 ||
      Math.abs(targetNy - curNy) > 0.002 ||
      Math.abs(targetHover - curHover) > 0.002
    ) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function schedule(): void {
    if (dead || rafId) return;
    rafId = requestAnimationFrame(tick);
  }

  function onPointerMove(e: PointerEvent): void {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;

    targetNx = Math.max(-1, Math.min(1, rx * 2 - 1));
    targetNy = Math.max(-1, Math.min(1, ry * 2 - 1));
    targetHover = 1;

    if (ry < 0.36) {
      activeLayer = 2;
      emitRead(LAYER_READOUTS[2]);
    } else if (ry < 0.64) {
      activeLayer = 1;
      emitRead(LAYER_READOUTS[1]);
    } else {
      activeLayer = 0;
      emitRead(LAYER_READOUTS[0]);
    }

    schedule();
  }

  function onPointerLeave(): void {
    targetNx = 0;
    targetNy = 0;
    targetHover = 0;
    activeLayer = -1;
    emitRead(LAYER_READOUTS.rest);
    schedule();
  }

  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerleave', onPointerLeave);

  // Initial render & readout
  render();
  emitRead(LAYER_READOUTS.rest);

  // Return clean handle
  return {
    update(next: HairlineOptions) {
      Object.assign(opts, next);
      if (typeof next.label === 'string') {
        el.setAttribute('aria-label', next.label);
      }
      render();
    },
    destroy() {
      if (dead) return;
      dead = true;
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      while (el.firstChild && el.firstChild === svg) {
        el.removeChild(el.firstChild);
      }
      svg.remove();
      el.removeAttribute('data-hairline');
      el.removeAttribute('role');
      el.removeAttribute('aria-label');
      void doc;
    },
  };
}

const VANILLA_FIGURES: Record<Exclude<HairlineFigureId, 'platform-stack'>, (el: HTMLElement, options?: HairlineOptions) => Figure> = {
  terrain,
  query,
  relay,
  riffle,
  stack,
  vault,
  sieve,
  patch,
};

export function mountHairlineStage(
  el: HTMLElement,
  figureId: HairlineFigureId,
  options: HairlineOptions = {},
): Figure {
  if (figureId === 'platform-stack') {
    return platformStack(el, options);
  }
  const mounter = VANILLA_FIGURES[figureId] ?? terrain;
  return mounter(el, options);
}
