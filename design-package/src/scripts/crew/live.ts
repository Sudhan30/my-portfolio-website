// Mounts the hero's live stage over its still: builds it, plays the argument and
// listens.
import { createStage } from '../stage/stage.ts';
import { RAD } from './agents.ts';
import { DURATION, pose, SHEET } from './argument.ts';
import { KINDS, look as gazeAt, SINK } from './gaze.ts';
import { aim, CAMERA, crewSet, HERO_VIEW, light } from './set.ts';
import { ease, watching } from './watch.ts';

/** How long the resting pose is held before it plays by itself. */
const HOLD = 1000;
/** A press this soon after a story began is the second half of a double click. */
const EARLY = 0.4;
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
  // A story that is stopped is still `playing`. Once stopped, the gaze stays on
  // top of it to its end, so that the eyes slide back instead of jumping.
  let paused = false, stopped = false;
  /** It plays by itself once: then, or when pressed, this is spent. */
  let spent = false, waiting: number | undefined, share = 0;
  // What a pointer or the keyboard does to the resting pose, and where each part is now.
  let pointer: { x: number; y: number } | null = null, focused = false;
  const now = { sheet: 0, mix: 0, sink: 0, grip: 0 };

  function apply() {
    const at = pose(playing ? time : DURATION);
    // The overlay is gone before the next answer leaves the slot.
    const k = playing && !stopped ? Math.max(0, 1 - time / 0.2) : 1;
    at.writer.sheet += (0.3 - SHEET) * now.sheet * k;
    const sink = now.sink * (playing && stopped ? now.grip : 1);
    for (const kind of KINDS) gazeAt(at[kind], watch.gazes[kind], now.mix, k, SINK[kind] * sink);
    crew.set(at);
    host.dataset.time = (playing ? time : 0).toFixed(2);
  }

  const NAMES = { rest: 'Play the argument again', playing: 'Pause the argument', paused: 'Continue the argument', done: 'Play the argument again' };
  const state = (argument: keyof typeof NAMES) => {
    host.dataset.argument = argument;
    button.setAttribute('aria-label', NAMES[argument]);
  };

  function play() {
    clearTimeout(waiting);
    waiting = undefined;
    spent = true;
    if (playing) return;
    playing = true;
    paused = stopped = false;
    time = 0;
    host.dataset.plays = String(++plays);
    state('playing');
    apply();
    stage.invalidate();
  }

  /** A press plays the story, stops it where it is, or carries it on. */
  function tap() {
    if (!playing) return play();
    if (!paused && time < EARLY) return;
    if (!stopped) {
      stopped = true;
      // Whatever is left of an earlier gaze was out of sight.
      for (const gaze of Object.values(watch.gazes)) gaze.turn = gaze.nod = 0;
      now.mix = now.sheet = now.grip = 0;
    }
    paused = !paused;
    state(paused ? 'paused' : 'playing');
    stage.invalidate();
  }

  /** Jump to the resting pose. */
  function finish() {
    clearTimeout(waiting);
    waiting = undefined;
    if (!playing) return;
    playing = paused = false;
    dirty = true;
    state('done');
    apply();
    stage.invalidate();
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
      if (playing && !paused) {
        time += dt;
        moving = true;
        if (time >= DURATION) {
          playing = false;
          state('done');
        }
      }
      // A stopped story looks at the pointer, or at the reader when there is none.
      const over = paused ? pointer ?? 'reader' : playing ? null : pointer;
      if (ease(now, 'sheet', (over || focused) && !playing ? 1 : 0, 14, dt)) moving = true;
      if (ease(now, 'mix', over ? 1 : 0, 8, dt)) moving = true;
      if (watch.turn(over, pose(playing ? time : DURATION), dt)) moving = true;
      if (stopped && playing && ease(now, 'grip', paused ? 1 : 0, 8, dt)) moving = true;
      if (moving) apply();
      return moving;
    },
    pointer(at) { pointer = at; },
    click() { tap(); },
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

  const watch = watching(crew.group, stage.camera);

  const abort = new AbortController();
  const signal = abort.signal;
  const look = () => stage.aimAt(aim(narrow.matches ? CAMERA.compact : CAMERA.wide, host.clientWidth / host.clientHeight || 1), true);
  const resize = new ResizeObserver(look);
  const sight = new IntersectionObserver((entries) => {
    // Several reports can arrive together, oldest first: the last one is true.
    const entry = entries[entries.length - 1];
    share = entry?.isIntersecting ? entry.intersectionRatio : 0;
    consider();
  }, { threshold: [0, 0.25, 0.6] });

  function stop() {
    clearTimeout(waiting);
    abort.abort();
    resize.disconnect();
    sight.disconnect();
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
  sight.observe(host);

  // A keyboard or a screen reader presses the button; a mouse or a finger is
  // the stage's own click, so that one press never plays twice.
  button.addEventListener('click', (event) => { if (event.detail === 0) tap(); }, { signal });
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
