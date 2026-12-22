// The Engineering focus stage: one paper object at a time, and its action.
import { Raycaster, Vector2 } from 'three';
import type { ObjectId } from '../../content/focus-objects.ts';
import type { PaperObject } from '../objects/types.ts';
import { createStage } from '../stage/stage.ts';
import { build, framing } from './model.ts';

// One chunk each, fetched when its topic is first looked at.
const load: Record<ObjectId, () => Promise<{ object: PaperObject }>> = {
  answer: () => import('../objects/answer.ts'),
  stream: () => import('../objects/stream.ts'),
  phone: () => import('../objects/phone.ts'),
};
const OUT = 0.18, IN = 0.3;
/** How much smaller an object is as it leaves or arrives. */
const SINK = 0.18;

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
  // `swap` counts down through the old object leaving, then the new one rising.
  // `acting` is how far the action has played, in the direction of `way`.
  let swap = 0, leaving = false, acting = -1, way = 1, wanted = 0;
  const ray = new Raycaster();
  const point = new Vector2();

  const aim = () => { if (object) stage.aimAt(framing(object, host.clientWidth / host.clientHeight || 1), true); };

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

  /** The action has reached an end: say so and offer the way back. */
  const finish = () => {
    acting = -1;
    host.dataset.action = way > 0 ? 'done' : 'rest';
    button.textContent = way > 0 ? 'Reset' : topic?.action ?? '';
    caption.textContent = way > 0 ? topic?.caption ?? '' : '';
  };

  const act = () => {
    const at = host.dataset.action;
    if (!shown || !topic || next || (at !== 'rest' && at !== 'done')) return;
    way = at === 'rest' ? 1 : -1;
    caption.textContent = '';
    host.dataset.action = way > 0 ? 'playing' : 'returning';
    acting = way > 0 ? 0 : shown.seconds;
    if (reduced) acting = way > 0 ? shown.seconds : 0;
    shown.set(acting);
    stage.aimAt(framing(object!, host.clientWidth / host.clientHeight || 1));
  };

  /** Put the stage away, leaving the topic's drawing. */
  const rest = () => {
    leaving = false;
    view.classList.remove('is-live');
    view.removeAttribute('data-out');
    stage.enable(false);
  };

  const stage = createStage({
    host,
    pixelRatio: matchMedia('(max-width: 799px)').matches ? 1.5 : 2,
    shadowSize: matchMedia('(max-width: 799px)').matches ? 512 : 1024,
    still: reduced,
    update(_now, dt) {
      let moving = false;
      if (swap > 0) {
        swap = Math.max(0, swap - dt);
        if (next && swap <= IN) arrive();
        // The old object fades as it sinks back, the new one fades up into place.
        const out = leaving || swap > IN;
        const away = leaving ? 1 - swap / OUT : swap > IN ? 1 - (swap - IN) / OUT : (swap / IN) ** 3;
        shown?.group.scale.setScalar(1 - SINK * away);
        view.toggleAttribute('data-out', out || swap > IN * 0.85);
        moving = true;
        if (leaving && swap === 0) queueMicrotask(() => { if (leaving) rest(); });
      }
      if (acting >= 0 && shown) {
        acting = Math.max(0, Math.min(shown.seconds, acting + way * dt));
        shown.set(acting);
        moving = true;
        if (acting === (way > 0 ? shown.seconds : 0)) finish();
      }
      return moving;
    },
    pointer() {},
    click(at) {
      if (!shown) return;
      ray.setFromCamera(point.set(at.x, at.y), stage.camera);
      if (ray.intersectObject(shown.group, true).some(({ object: hit }) => hit.visible && hit.parent?.visible)) act();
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
    // Only an object that is on screen can leave it with any ceremony.
    const watched = () => !reduced && !!shown && view.classList.contains('is-live') && stage.seen();
    if (!to) {
      next = null;
      host.removeAttribute('tabindex');
      if (watched()) { leaving = true; swap = OUT; stage.invalidate(); }
      else rest();
      return;
    }
    const { object: wantedObject } = await load[to.id]();
    if (ticket !== wanted) return;
    host.tabIndex = 0;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', 'Paper object. Arrow keys turn it.');
    const first = !shown;
    const live = view.classList.contains('is-live') && !leaving;
    const sinking = watched() && !leaving && host.dataset.object !== to.id;
    leaving = false;
    if (host.dataset.object === to.id && !next) {
      shown!.set(0);
      host.dataset.action = 'rest';
    } else next = { model: build(wantedObject), object: wantedObject, id: to.id };
    // The first object takes over from its still at full size; later ones rise.
    swap = first || reduced ? 0 : sinking ? OUT + IN : IN;
    if (swap <= IN) arrive();
    shown!.group.scale.setScalar(swap > IN || !swap ? 1 : 1 - SINK);
    // Out of sight before the canvas is back, so that it can fade up.
    view.toggleAttribute('data-out', swap > 0 && swap <= IN);
    stage.enable(true);
    // Coming from a drawing, clear the stage for the object to rise into.
    if (!live && !first && host.dataset.live !== undefined) view.classList.add('is-live');
    stage.invalidate();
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
