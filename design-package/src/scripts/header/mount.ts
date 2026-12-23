// A list page's header object: it unfolds once by itself, then answers to the
// pointer, to dragging and to a click.
import type { HeaderId } from '../../content/page-objects.ts';
import type { PaperObject } from '../objects/types.ts';
import { build, framing } from '../focus/model.ts';
import { pointing } from '../focus/pointer.ts';
import { createStage } from '../stage/stage.ts';

// One chunk each.
const load: Record<HeaderId, () => Promise<{ object: PaperObject }>> = {
  tower: () => import('../objects/tower.ts'),
  notebook: () => import('../objects/notebook.ts'),
  bench: () => import('../objects/bench.ts'),
};
/** How long the closed object is held before it unfolds. */
const HOLD = 0.45;

export async function mount(box: HTMLElement, id: HeaderId, { choose, lost }: { choose(part: string): void; lost(): void }) {
  const host = box.querySelector<HTMLElement>('[data-stage]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { object } = await load[id]();
  const model = build(object);
  // With reduced motion it is simply open.
  let hold = HOLD, acting = reduced ? model.seconds : 0;
  let playing = !reduced;
  // Whether most of the stage is on screen; it unfolds for someone who can see it.
  let inView = false;
  const pointer = pointing(host, () => ({ model, turn: object.turn }), () => stage);
  const state = (action: 'rest' | 'playing' | 'done') => { host.dataset.action = action; };

  const stage = createStage({
    host,
    pixelRatio: matchMedia('(max-width: 799px)').matches ? 1.5 : 2,
    shadowSize: matchMedia('(max-width: 799px)').matches ? 512 : 1024,
    still: reduced,
    update(_now, dt) {
      let moving = false;
      if (playing && inView && !document.hidden) {
        if (hold > 0) hold = Math.max(0, hold - dt);
        else {
          state('playing');
          acting = Math.min(model.seconds, acting + dt);
          model.set(acting);
          if (acting === model.seconds) {
            playing = false;
            state('done');
          }
        }
        moving = true;
      }
      if (pointer.update(dt, playing)) moving = true;
      return moving;
    },
    pointer(at) {
      if (reduced) return;
      pointer.move(at);
      host.toggleAttribute('data-part', !!at && !!object.pieces[pointer.under(at)]?.part);
    },
    click(at) {
      const hit = object.pieces[pointer.under(at)];
      if (!hit) return;
      if (hit.part) choose(hit.part);
      else if (!reduced && !playing) {
        // Fold it away and open it again.
        acting = 0;
        hold = 0.12;
        playing = true;
        model.set(0);
        state('rest');
        stage.invalidate();
      }
    },
    touched() {},
    lost: () => {
      dispose();
      lost();
    },
    shown: () => box.classList.add('is-live'),
  });

  let aim = () => {};
  let resize: ResizeObserver | undefined, watch: IntersectionObserver | undefined;
  try {
    model.set(acting);
    state(reduced ? 'done' : 'rest');
    stage.group.add(model.group);
    // The camera holds the object both folded and unfolded, so it never has to move.
    aim = () => stage.aimAt(framing(object, host.clientWidth / host.clientHeight || 1, 0, model.seconds), true);
    aim();
    resize = new ResizeObserver(aim);
    resize.observe(host);
    watch = new IntersectionObserver((entries) => {
      // Several reports can arrive together, oldest first: the last one is true.
      const entry = entries[entries.length - 1];
      inView = !!entry && entry.intersectionRatio >= 0.6;
      if (inView) stage.invalidate();
    }, { threshold: [0, 0.6] });
    watch.observe(host);
    host.tabIndex = 0;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', `${box.querySelector('img')!.alt} Arrow keys turn it.`);
  } catch (error) {
    // The still stays.
    dispose();
    throw error;
  }

  function dispose() {
    resize?.disconnect();
    watch?.disconnect();
    stage.dispose();
    box.classList.remove('is-live');
    for (const name of ['tabindex', 'role', 'aria-label']) host.removeAttribute(name);
  }

  return {
    /** Raise a part, or none. */
    raise(part: string | null) {
      pointer.pick(part ? object.pieces.findIndex((piece) => piece.part === part) : -1);
      stage.invalidate();
    },
  };
}
