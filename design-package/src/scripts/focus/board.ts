// The Engineering focus stage: one paper object at a time, and its action.
import { Raycaster, Vector2 } from 'three';
import type { ObjectId } from '../../content/focus-objects.ts';
import type { PaperObject } from '../objects/types.ts';
import { createStage } from '../stage/stage.ts';
import { build, framing, type Moment } from './model.ts';

// One chunk each, fetched when its topic is first looked at.
const load: Record<ObjectId, () => Promise<{ object: PaperObject }>> = {
  answer: () => import('../objects/answer.ts'),
  stream: () => import('../objects/stream.ts'),
  phone: () => import('../objects/phone.ts'),
};
const OUT = 0.16, IN = 0.3;

export interface Topic { id: ObjectId; action: string; caption: string }

export function mount(view: HTMLElement, events: { lost(): void }) {
  const host = view.querySelector<HTMLElement>('[data-stage]')!;
  const button = view.querySelector<HTMLButtonElement>('[data-act]')!;
  const caption = view.querySelector<HTMLElement>('[data-caption]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const abort = new AbortController();

  let topic: Topic | null = null;
  let shown: ReturnType<typeof build> | null = null;
  let object: PaperObject | null = null;
  let next: { model: ReturnType<typeof build>; object: PaperObject; id: ObjectId } | null = null;
  let swap = 0, acting = -1, wanted = 0;
  const ray = new Raycaster();
  const point = new Vector2();

  const aim = (instant = true) => {
    if (!object) return;
    const moment = (host.dataset.action ?? 'rest') as Moment;
    stage.aimAt(framing(object, host.clientWidth / host.clientHeight || 1, moment), instant);
  };

  const arrive = () => {
    if (!next) return;
    if (shown) stage.group.remove(shown.group);
    ({ model: shown, object } = next);
    host.dataset.object = next.id;
    host.dataset.pieces = String(shown.pieces);
    host.dataset.action = 'rest';
    stage.group.add(shown.group);
    next = null;
    aim();
  };

  const act = () => {
    if (!shown || !topic || next) return;
    caption.textContent = '';
    acting = reduced ? shown.seconds : 0;
    host.dataset.action = 'playing';
    shown.set(acting);
    aim(reduced);
  };

  const stage = createStage({
    host,
    pixelRatio: matchMedia('(max-width: 799px)').matches ? 1.5 : 2,
    shadowSize: matchMedia('(max-width: 799px)').matches ? 512 : 1024,
    still: reduced,
    update(_now, dt) {
      let moving = false;
      if (swap > 0 && shown) {
        swap = Math.max(0, swap - dt);
        if (next && swap <= IN) arrive();
        // The old object sinks away, the new one rises.
        const size = swap > IN ? (swap - IN) / OUT : 1 - (swap / IN) ** 3;
        shown!.group.scale.setScalar(Math.max(0.001, size));
        moving = true;
      }
      if (acting >= 0 && shown) {
        acting = Math.min(shown.seconds, acting + dt);
        shown.set(acting);
        moving = true;
        if (acting === shown.seconds) {
          acting = -1;
          host.dataset.action = 'done';
          caption.textContent = topic?.caption ?? '';
          aim(reduced);
        }
      }
      return moving;
    },
    pointer() {},
    click(at) {
      if (!shown) return;
      ray.setFromCamera(point.set(at.x, at.y), stage.camera);
      if (ray.intersectObject(shown.group, true).length) act();
    },
    touched() {},
    lost: () => { dispose(); events.lost(); },
    shown: () => view.classList.add('is-live'),
  });

  button.addEventListener('click', act, { signal: abort.signal });
  const resize = new ResizeObserver(() => aim());
  resize.observe(host);

  /** Show a topic's object, or none for a topic that only has a drawing. */
  async function show(to: Topic | null) {
    const ticket = ++wanted;
    topic = to;
    acting = -1;
    caption.textContent = '';
    button.textContent = to?.action ?? '';
    button.hidden = !to;
    if (!to) {
      view.classList.remove('is-live');
      stage.enable(false);
      host.removeAttribute('tabindex');
      return;
    }
    const { object: wantedObject } = await load[to.id]();
    if (ticket !== wanted) return;
    const resting = host.dataset.object !== to.id;
    host.tabIndex = 0;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', 'Paper object. Arrow keys turn it.');
    const live = view.classList.contains('is-live');
    if (resting) {
      next = { model: build(wantedObject), object: wantedObject, id: to.id };
      // Only an object that is on screen can leave it.
      if (!shown || reduced || !live) { swap = 0; arrive(); shown!.group.scale.setScalar(1); }
      else swap = OUT + IN;
    } else {
      shown!.set(0);
      host.dataset.action = 'rest';
    }
    stage.enable(true);
    if (!live && host.dataset.live !== undefined) view.classList.add('is-live');
    aim();
  }

  function dispose() {
    abort.abort();
    resize.disconnect();
    stage.dispose();
    button.hidden = true;
    caption.textContent = '';
    view.classList.remove('is-live');
    for (const name of ['tabindex', 'role', 'aria-label']) host.removeAttribute(name);
  }

  return { show };
}
