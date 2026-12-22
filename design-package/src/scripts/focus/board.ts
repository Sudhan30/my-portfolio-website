// The Engineering focus stage: one paper object at a time, which unfolds by
// itself when its topic is chosen or reached.
import type { ObjectId } from '../../content/focus-objects.ts';
import type { PaperObject } from '../objects/types.ts';
import { createStage } from '../stage/stage.ts';
import { build, framing } from './model.ts';
import { pointing } from './pointer.ts';

// One chunk each.
const load: Record<ObjectId, () => Promise<{ object: PaperObject }>> = {
  answer: () => import('../objects/answer.ts'),
  stream: () => import('../objects/stream.ts'),
  signals: () => import('../objects/signals.ts'),
  records: () => import('../objects/records.ts'),
  path: () => import('../objects/path.ts'),
  phone: () => import('../objects/phone.ts'),
};
/** How long a new object takes to rise into place; the pictures cross fade inside this. */
const IN = 0.25;
/** How much smaller an object is as it arrives. */
const SINK = 0.12;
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
  // `swap` counts down while the new object rises; `hold` through the pause before the action; `acting` is how far it has played.
  let swap = 0, hold = 0, acting = -1, wanted = 0;
  // Whether the action is to be played, and whether its end is to be read out.
  let due = false, aloud = false, aimed = false;
  const pointer = pointing(host, () => (shown && object ? { model: shown, turn: object.turn } : null), () => stage);

  const aspect = () => host.clientWidth / host.clientHeight || 1;
  /** Frame the resting object, or what is left once it has acted. */
  const aim = (instant: boolean) => {
    if (!object || !shown) return;
    const rest = framing(object, aspect(), 0);
    if (host.dataset.action === 'rest' || !aimed) { stage.aimAt(rest, instant); return; }
    const end = framing(object, aspect(), shown.seconds);
    // One small move: the centre follows, the distance barely changes.
    stage.aimAt({ ...end, distance: Math.max(rest.distance * 0.84, Math.min(rest.distance * 1.04, end.distance)) }, instant);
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
    pointer.reset();
    reset(HOLD);
    aim(true);
  };

  /** Play the current object's action from the start. */
  const play = (announce: boolean) => {
    due = true;
    aloud = announce;
    reset(reduced ? 0 : 0.12);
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
        shown?.group.scale.setScalar(1 - SINK * (swap / IN) ** 3);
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
      if (pointer.update(dt, acting >= 0)) moving = true;
      return moving;
    },
    pointer(at) {
      if (!reduced) pointer.move(at);
    },
    click(at) {
      if (shown && !next && pointer.under(at) >= 0) play(true);
    },
    touched() {},
    lost: () => { dispose(); events.lost(); },
    shown: () => { view.classList.add('is-live'); button.hidden = false; },
  });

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
      next = null;
      reset(HOLD);
    } else {
      next = { model: build(wantedObject), object: wantedObject, id: to.id };
      // The first object takes over from its still at full size. Later ones fade
      // in over a copy of the last picture, so there is never an empty stage.
      const watched = !reduced && !first && view.classList.contains('is-live') && stage.seen();
      const old = watched ? stage.snapshot() : null;
      host.querySelectorAll('.focus-leaving').forEach((copy) => copy.remove());
      arrive();
      swap = watched ? IN : 0;
      const canvas = stage.renderer.domElement;
      canvas.classList.remove('focus-arriving');
      if (old) {
        shown!.group.scale.setScalar(1 - SINK);
        old.className = 'focus-leaving';
        old.addEventListener('animationend', () => old.remove());
        host.append(old);
        // Read once, so that the fade starts again from the beginning.
        void canvas.offsetWidth;
        canvas.classList.add('focus-arriving');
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
