// The Engineering focus stage: one paper object at a time, which unfolds by
// itself when its topic is chosen or reached.
import { Raycaster, Vector2 } from 'three';
import type { ObjectId } from '../../content/focus-objects.ts';
import type { PaperObject } from '../objects/types.ts';
import { createStage } from '../stage/stage.ts';
import { build, framing } from './model.ts';

// One chunk each.
const load: Record<ObjectId, () => Promise<{ object: PaperObject }>> = {
  answer: () => import('../objects/answer.ts'),
  stream: () => import('../objects/stream.ts'),
  signals: () => import('../objects/signals.ts'),
  records: () => import('../objects/records.ts'),
  path: () => import('../objects/path.ts'),
  phone: () => import('../objects/phone.ts'),
};
const OUT = 0.18, IN = 0.3;
/** How much smaller an object is as it leaves or arrives. */
const SINK = 0.18;
/** How long the problem is held in view before the action plays. */
const HOLD = 0.35;

export interface Topic { id: ObjectId; caption: string; next: ObjectId[] }

export function mount(view: HTMLElement, events: { lost(): void }) {
  const host = view.querySelector<HTMLElement>('[data-stage]')!;
  const button = view.querySelector<HTMLButtonElement>('[data-replay]')!;
  const caption = view.querySelector<HTMLElement>('[data-caption]')!;
  const announcer = view.querySelector<HTMLElement>('[data-announce]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const abort = new AbortController();

  let topic: Topic | null = null;
  let shown: ReturnType<typeof build> | null = null;
  let object: PaperObject | null = null;
  let next: { model: ReturnType<typeof build>; object: PaperObject; id: ObjectId } | null = null;
  // `swap` counts down through the old object leaving, then the new one rising;
  // `hold` through the pause before the action; `acting` is how far it has played.
  let swap = 0, hold = 0, acting = -1, wanted = 0;
  // Whether the action is to be played, and whether its end is to be read out.
  let due = false, aloud = false, aimed = false;
  const ray = new Raycaster();
  const point = new Vector2();
  const tilt = { x: 0, y: 0, toX: 0, toY: 0 };
  let hovered = -1;

  const aspect = () => host.clientWidth / host.clientHeight || 1;
  /** Frame the resting object, or what is left once it has acted. */
  const aim = (instant: boolean) => {
    if (!object || !shown) return;
    const rest = framing(object, aspect(), 0);
    if (host.dataset.action === 'rest' || !aimed) { stage.aimAt(rest, instant); return; }
    const end = framing(object, aspect(), shown.seconds);
    // One small move: the centre follows, the distance barely changes.
    stage.aimAt({ ...end, distance: Math.max(rest.distance * 0.9, Math.min(rest.distance * 1.04, end.distance)) }, instant);
  };

  const finish = () => {
    acting = -1;
    host.dataset.action = 'done';
    host.dataset.plays = String(Number(host.dataset.plays ?? 0) + 1);
    caption.textContent = topic?.caption ?? '';
    if (aloud) {
      const words = caption.textContent;
      // A moment apart from the clearing, so the same words are read again.
      setTimeout(() => { if (caption.textContent === words) announcer.textContent = words; }, 60);
    }
  };

  /** Back to the resting pose, ready to unfold. */
  const reset = (wait: number) => {
    if (!shown) return;
    acting = -1;
    host.dataset.action = 'rest';
    caption.textContent = announcer.textContent = '';
    aimed = false;
    shown.set(0);
    hold = due ? wait : 0;
    if (due && reduced) {
      // No animation: the end is simply there.
      due = false;
      hold = 0;
      host.dataset.action = 'playing';
      aimed = true;
      shown.set(shown.seconds);
      finish();
    }
    aim(reduced);
    stage.invalidate();
  };

  const arrive = () => {
    if (!next) return;
    if (shown) stage.group.remove(shown.group);
    ({ model: shown, object } = next);
    host.dataset.object = next.id;
    host.dataset.pieces = String(shown.pieces);
    stage.group.add(shown.group);
    next = null;
    tilt.x = tilt.y = tilt.toX = tilt.toY = 0;
    hovered = -1;
    reset(HOLD);
    aim(true);
  };

  /** Play the current object's action from the start. */
  const play = (announce: boolean) => {
    due = true;
    aloud = announce;
    if (!next) reset(reduced ? 0 : 0.12);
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
        const away = swap > IN ? 1 - (swap - IN) / OUT : (swap / IN) ** 3;
        shown?.group.scale.setScalar(1 - SINK * away);
        view.toggleAttribute('data-out', swap > IN * 0.85);
        moving = true;
      } else if (hold > 0) {
        hold = Math.max(0, hold - dt);
        if (hold === 0 && due) {
          due = false;
          acting = 0;
          host.dataset.action = 'playing';
        }
        moving = true;
      } else if (acting >= 0 && shown) {
        acting = Math.min(shown.seconds, acting + dt);
        shown.set(acting);
        // The camera sets off once the action is well under way.
        if (!aimed && acting > shown.seconds * 0.4) { aimed = true; aim(false); }
        moving = true;
        if (acting === shown.seconds) finish();
      }
      if (shown && object) {
        // The object leans a few degrees towards the pointer, and eases back.
        const ease = 1 - Math.exp(-8 * dt);
        for (const axis of ['x', 'y'] as const) {
          const to = axis === 'x' ? tilt.toX : tilt.toY;
          if (tilt[axis] === to) continue;
          tilt[axis] = Math.abs(to - tilt[axis]) < 0.001 ? to : tilt[axis] + (to - tilt[axis]) * ease;
          moving = true;
        }
        shown.group.rotation.set(tilt.x, object.turn + tilt.y, 0);
        if (shown.lift(acting < 0 ? hovered : -1, dt)) moving = true;
      }
      return moving;
    },
    pointer(at) {
      if (reduced || !shown) return;
      tilt.toY = at ? at.x * 0.09 : 0;
      tilt.toX = at ? -at.y * 0.035 : 0;
      hovered = at ? under(at) : -1;
    },
    click(at) {
      if (shown && !next && under(at) >= 0) play(true);
    },
    touched() {},
    lost: () => { dispose(); events.lost(); },
    shown: () => { view.classList.add('is-live'); button.hidden = false; },
  });

  /** Which piece is under a point of the stage, or -1. */
  function under(at: { x: number; y: number }) {
    if (!shown) return -1;
    ray.setFromCamera(point.set(at.x, at.y), stage.camera);
    for (const { object: hit } of ray.intersectObject(shown.group, true)) {
      const mesh = hit.parent === shown.group ? hit : hit.parent!;
      if (mesh.visible) return shown.meshes.indexOf(mesh as (typeof shown.meshes)[number]);
    }
    return -1;
  }

  button.addEventListener('click', () => play(true), { signal: abort.signal });
  const resize = new ResizeObserver(() => aim(true));
  resize.observe(host);

  /** Show a topic's object, unfolding it if `playing`. Nothing is ever queued. */
  async function show(to: Topic, { playing, announce }: { playing: boolean; announce: boolean }) {
    const ticket = ++wanted;
    topic = to;
    due = playing;
    aloud = announce;
    acting = -1;
    hold = 0;
    caption.textContent = announcer.textContent = '';
    const { object: wantedObject } = await load[to.id]();
    if (ticket !== wanted) return;
    // Fetch the neighbours now, so that the next swap never waits.
    for (const id of to.next) void load[id]().catch(() => {});
    host.tabIndex = 0;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', 'Paper object. Arrow keys turn it.');
    const first = !shown;
    if (host.dataset.object === to.id) {
      // Back before it had left.
      next = null;
      swap = Math.min(swap, IN);
      reset(HOLD);
    } else {
      next = { model: build(wantedObject), object: wantedObject, id: to.id };
      // The first object takes over from its still at full size; later ones
      // rise. One already on its way out keeps going.
      const watched = !reduced && !first && view.classList.contains('is-live') && stage.seen();
      if (first || reduced) swap = 0;
      else if (swap <= IN) swap = watched ? IN + OUT * (1 - (swap / IN) ** 3) : IN;
      if (swap <= IN) arrive();
      if (swap > 0 && swap <= IN) {
        shown!.group.scale.setScalar(1 - SINK);
        // Out of sight before the canvas is back, so that it can fade up.
        view.setAttribute('data-out', '');
      }
    }
    stage.invalidate();
  }

  function dispose() {
    abort.abort();
    resize.disconnect();
    stage.dispose();
    button.hidden = true;
    caption.textContent = announcer.textContent = '';
    view.classList.remove('is-live');
    for (const name of ['tabindex', 'role', 'aria-label']) host.removeAttribute(name);
  }

  return { show, play };
}
