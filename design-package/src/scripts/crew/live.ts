// Mounts the hero's live stage over its still: builds it, plays the argument and
// listens.
import { createStage } from '../stage/stage.ts';
import { RAD } from './agents.ts';
import { DURATION, pose, SHEET } from './argument.ts';
import { aim, CAMERA, crewSet, HERO_VIEW, light } from './set.ts';

/** How long the resting pose is held before it plays by itself. */
const HOLD = 1000;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function mount(root: HTMLElement) {
  const host = root.querySelector<HTMLElement>('[data-stage]')!;
  const button = root.querySelector<HTMLButtonElement>('[data-play]')!;
  const story = root.querySelector<HTMLElement>('[data-story]')!;
  const press = document.querySelector<HTMLElement>('[data-crew-press]');
  const narrow = matchMedia('(max-width: 960px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const crew = crewSet();
  crew.group.rotation.y = HERO_VIEW.azimuth;

  let time = 0, playing = false, plays = 0, dirty = true;
  /** It plays by itself once: then, or when pressed, this is spent. */
  let spent = false, waiting: number | undefined, share = 0;
  // What a pointer or the keyboard does to the resting pose, and where each part is now.
  let pointer: { x: number; y: number } | null = null, focused = false;
  const now = { sheet: 0, across: 0, up: 0, turn: 0, mix: 0, sink: 0 };

  function apply() {
    const at = pose(playing ? time : DURATION);
    // The overlay is gone before the next answer leaves the slot.
    const k = playing ? Math.max(0, 1 - time / 0.2) : 1;
    at.writer.sheet += (0.3 - SHEET) * now.sheet * k;
    const eyes = at.finder.eyes, follow = now.mix * k;
    eyes[0] += (now.across - eyes[0]) * follow;
    eyes[1] += (now.up - eyes[1]) * follow;
    at.finder.head += now.turn * k;
    at.finder.chin -= 16 * now.sink * k;
    crew.set(at);
    host.dataset.time = (playing ? time : 0).toFixed(2);
  }

  const state = (argument: 'rest' | 'playing' | 'done') => { host.dataset.argument = argument; };

  function play() {
    clearTimeout(waiting);
    waiting = undefined;
    spent = true;
    if (playing) return;
    playing = true;
    time = 0;
    host.dataset.plays = String(++plays);
    state('playing');
    apply();
    stage.invalidate();
  }

  /** Jump to the resting pose. */
  function finish() {
    clearTimeout(waiting);
    waiting = undefined;
    if (!playing) return;
    playing = false;
    dirty = true;
    state('done');
    apply();
    stage.invalidate();
  }

  /** Ease a value towards another; true while it moves. */
  function ease(part: keyof typeof now, to: number, rate: number, dt: number) {
    if (now[part] === to) return false;
    now[part] = Math.abs(to - now[part]) < 0.002 ? to : now[part] + (to - now[part]) * (1 - Math.exp(-rate * dt));
    return true;
  }

  const stage = createStage({
    host,
    pixelRatio: 2,
    shadowSize: 1024,
    still: false,
    view: HERO_VIEW,
    shadow: 'none',
    swing: { limit: 15 * RAD, back: 0.5 },
    update(_now, dt) {
      let moving = dirty;
      dirty = false;
      if (playing) {
        time += dt;
        moving = true;
        if (time >= DURATION) {
          playing = false;
          state('done');
        }
      }
      // The finder's head is left of the middle and above it.
      const over = pointer && !playing ? pointer : null;
      const eased = [
        ease('sheet', (over || focused) && !playing ? 1 : 0, 14, dt),
        ease('mix', over ? 1 : 0, 8, dt),
        ease('across', over ? clamp((over.x + 0.6) * 0.25, -0.2, 0.2) : now.across, 14, dt),
        ease('up', over ? clamp((over.y - 0.45) * 0.12, -0.1, 0.06) : now.up, 14, dt),
        ease('turn', over ? clamp((over.x + 0.6) * 8, -8, 8) : 0, 4, dt),
      ];
      if (eased.includes(true)) moving = true;
      if (moving) apply();
      return moving;
    },
    pointer(at) { pointer = at; },
    click() { play(); },
    touched() {},
    lost: () => stop(),
    // Reveal once the first frame is on screen, over the still.
    shown: () => {
      root.classList.add('is-live');
      button.hidden = false;
      story.hidden = false;
      if (press) press.hidden = false;
      consider();
    },
  });

  /** Play by itself when enough of the stage is seen, and give up when it goes. */
  function consider() {
    if (!root.classList.contains('is-live')) return;
    const gone = document.hidden || share < 0.25;
    if (gone && (playing || waiting !== undefined)) {
      spent = true;
      finish();
    } else if (!gone && !spent && waiting === undefined && share >= 0.6) waiting = window.setTimeout(play, HOLD);
  }

  const abort = new AbortController();
  const signal = abort.signal;
  const look = () => stage.aimAt(aim(narrow.matches ? CAMERA.compact : CAMERA.wide, host.clientWidth / host.clientHeight || 1), true);
  const resize = new ResizeObserver(look);
  const watch = new IntersectionObserver(([entry]) => {
    share = entry?.isIntersecting ? entry.intersectionRatio : 0;
    consider();
  }, { threshold: [0, 0.25, 0.6] });

  function stop() {
    clearTimeout(waiting);
    abort.abort();
    resize.disconnect();
    watch.disconnect();
    stage.dispose();
    root.classList.remove('is-live');
    button.hidden = true;
    story.hidden = true;
    if (press) press.hidden = true;
    for (const name of ['data-argument', 'data-time', 'data-plays']) host.removeAttribute(name);
  }

  try {
    light(stage);
    stage.group.add(crew.group);
    state('rest');
    host.dataset.plays = '0';
    apply();
    look();
  } catch (error) {
    // The still stays.
    stop();
    throw error;
  }
  resize.observe(host);
  watch.observe(host);

  // A keyboard or a screen reader presses the button; a mouse or a finger is
  // the stage's own click, so that one press never plays twice.
  button.addEventListener('click', (event) => { if (event.detail === 0) play(); }, { signal });
  button.addEventListener('focus', () => { focused = button.matches(':focus-visible'); stage.invalidate(); }, { signal });
  button.addEventListener('blur', () => { focused = false; stage.invalidate(); }, { signal });
  window.addEventListener('scroll', () => {
    const box = host.getBoundingClientRect();
    const sink = clamp(-box.top / (box.height || 1), 0, 1);
    if (sink === now.sink) return;
    now.sink = sink;
    dirty = true;
    stage.invalidate();
  }, { signal, passive: true });
  document.addEventListener('visibilitychange', consider, { signal });
  still.addEventListener('change', () => { if (still.matches) stop(); }, { signal });
  window.addEventListener('pagehide', (event) => { if (!event.persisted) stop(); }, { signal });
}
