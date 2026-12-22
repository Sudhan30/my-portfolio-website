// Mounts the hero: the card cast on a stage, the three states and their captions.
import { createCards } from '../stage/cards.ts';
import { frame } from '../stage/formation.ts';
import { createStage } from '../stage/stage.ts';
import { faces, formations, makeCast, ORANGE, type HeroState, type Tone } from './formations.ts';

const colour: Record<Tone, string> = { blue: '#204fc7', pale: '#b4c8f6', warm: '#f4eee2', mist: '#d3dcea', orange: '#ff9350' };

export async function mount(root: HTMLElement, resume: HeroState = 'records') {
  const host = root.querySelector<HTMLElement>('[data-stage]')!;
  const controls = root.querySelector<HTMLElement>('[data-controls]')!;
  const buttons = [...controls.querySelectorAll<HTMLButtonElement>('button')];
  const list = root.querySelector<HTMLElement>('[data-captions]')!;
  const caption = root.querySelector<HTMLElement>('[data-caption]')!;
  const words = Object.fromEntries([...list.children].map((p) => [(p as HTMLElement).dataset.for, p.textContent]));

  await Promise.all(['500', '600'].map((weight) => document.fonts.load(`${weight} 64px Geist`)));

  const narrow = matchMedia('(max-width: 799px)');
  const compact = narrow.matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cast = makeCast(compact);
  const arrange = formations(compact);
  const poses = { records: arrange.records(cast), matched: arrange.matched(cast), answer: arrange.answer(cast) };

  const views = { records: frame(poses.records), matched: frame(poses.matched), answer: frame(poses.answer) };

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let state: HeroState = resume;
  let auto: number | undefined;
  let autoDone = reduced || resume !== 'records';
  let drift = 0;
  let pointer: { x: number; y: number } | null = null;
  let cards: ReturnType<typeof createCards> | undefined;

  const cancelAuto = () => { autoDone = true; clearTimeout(auto); };

  const show = (next: HeroState) => {
    if (next === state) return;
    state = next;
    host.dataset.state = next;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.value === next));
    caption.textContent = words[next] ?? '';
    pointer = null;
    cards?.hover(-1);
    cards?.arrange(poses[next], performance.now() / 1000);
    stage.aimAt(views[next], reduced);
  };

  const stage = createStage({
    canvas, host,
    pixelRatio: compact ? 1.5 : 2,
    shadowSize: compact ? 512 : 1024,
    still: reduced,
    update(now, dt) {
      if (!cards) return false;
      const wantDrift = state === 'records' && !reduced ? 1 : 0;
      drift += (wantDrift - drift) * (1 - Math.exp(-3 * dt));
      if (Math.abs(wantDrift - drift) < 0.01) drift = wantDrift;
      if (pointer) {
        cards.hover(cards.pick(pointer, stage.camera));
        pointer = null;
      }
      const moving = cards.update(now, dt, drift, state !== 'records', stage.camera);
      if (!autoDone && auto === undefined) auto = window.setTimeout(() => {
        // Nobody would see it: wait until the hero is back.
        if (!stage.seen()) { auto = undefined; return; }
        autoDone = true;
        show('matched');
      }, 1500);
      return moving || drift > 0;
    },
    pointer(at) {
      pointer = at;
      if (!at) cards?.hover(-1);
    },
    click(at) {
      const hit = cards?.pick(at, stage.camera) ?? -1;
      if (state === 'records' && hit >= 0 && cast[hit]!.company === 'northwind') show('matched');
    },
    touched: cancelAuto,
    lost: () => stop(),
  });

  cards = createCards(stage.group, faces, cast.map((card) => colour[card.tone]), poses[state], {
    tile: compact ? 448 : 640,
    anisotropy: stage.renderer.capabilities.getMaxAnisotropy(),
    still: reduced,
  });
  host.dataset.cards = String(cards.count);
  host.dataset.orange = String(ORANGE);

  const abort = new AbortController();
  for (const button of buttons) {
    button.addEventListener('click', () => { cancelAuto(); show(button.value as HeroState); }, { signal: abort.signal });
  }

  host.append(canvas);
  host.tabIndex = 0;
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Paper record cards. Arrow keys turn them.');
  host.dataset.state = state;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.value === state));
  stage.aimAt(views[state], true);
  controls.hidden = false;
  caption.textContent = words[state] ?? '';
  caption.hidden = false;
  list.hidden = true;
  // Reveal once the first frame is on screen, over the still.
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-live')));

  function stop() {
    cancelAuto();
    abort.abort();
    cards?.dispose();
    stage.dispose();
    canvas.remove();
    root.classList.remove('is-live');
    for (const name of ['tabindex', 'role', 'aria-label']) host.removeAttribute(name);
    delete host.dataset.state;
    controls.hidden = true;
    caption.hidden = true;
    list.hidden = false;
  }
  // Phones have their own composition: build it again when the width crosses over.
  narrow.addEventListener('change', () => {
    stop();
    void mount(root, state).catch(() => { root.dataset.failed = ''; });
  }, { signal: abort.signal });
  window.addEventListener('pagehide', (event) => { if (!event.persisted) stop(); }, { signal: abort.signal });
}
