// Mounts the hero: the card cast on a stage, the three states and their captions.
import { createCards } from '../stage/cards.ts';
import { createStage } from '../stage/stage.ts';
import { faces, formations, makeCast, ORANGE, type HeroState, type Tone } from './formations.ts';

const colour: Record<Tone, string> = { white: '#ffffff', pale: '#d5e2fb', blue: '#204fc7', orange: '#ee8140' };

export async function mount(root: HTMLElement) {
  const host = root.querySelector<HTMLElement>('[data-stage]')!;
  const controls = root.querySelector<HTMLElement>('[data-controls]')!;
  const buttons = [...controls.querySelectorAll<HTMLButtonElement>('button')];
  const list = root.querySelector<HTMLElement>('[data-captions]')!;
  const caption = root.querySelector<HTMLElement>('[data-caption]')!;
  const words = Object.fromEntries([...list.children].map((p) => [(p as HTMLElement).dataset.for, p.textContent]));

  await Promise.all(['500', '600'].map((weight) => document.fonts.load(`${weight} 64px Geist`)));

  const compact = matchMedia('(max-width: 799px)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cast = makeCast(compact ? 90 : 96);
  const arrange = formations(compact);
  const poses = { records: arrange.records(cast), matched: arrange.matched(cast), answer: arrange.answer(cast) };

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let state: HeroState = 'records';
  let auto: number | undefined;
  let autoDone = reduced;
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
    stage.invalidate();
  };

  const stage = createStage({
    canvas, host,
    pixelRatio: compact ? 1.5 : 2,
    still: reduced,
    update(now, dt) {
      if (!cards) return { moving: false, low: 0 };
      const wantDrift = state === 'records' && !reduced ? 1 : 0;
      drift += (wantDrift - drift) * (1 - Math.exp(-3 * dt));
      if (Math.abs(wantDrift - drift) < 0.01) drift = wantDrift;
      if (pointer) {
        cards.hover(cards.pick(pointer, stage.camera));
        pointer = null;
      }
      const { moving, low } = cards.update(now, dt, drift);
      if (!autoDone && auto === undefined) auto = window.setTimeout(() => {
        // Nobody would see it: wait until the hero is back.
        if (!stage.seen()) { auto = undefined; return; }
        autoDone = true;
        show('matched');
      }, 1500);
      return { moving: moving || drift > 0, low };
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

  cards = createCards(stage.group, faces, cast.map((card) => colour[card.tone]), poses.records, {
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
  window.addEventListener('pagehide', (event) => { if (!event.persisted) stop(); }, { signal: abort.signal });
}
