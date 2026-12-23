// The closing band's crew: its picture, live, and watching the mouse from the
// band's top edge down to the end of the page. No story, no press: at rest it is the picture itself.
import { createStage } from '../stage/stage.ts';
import { KINDS, look as gazeAt } from './gaze.ts';
import { aim, CAMERA, CLOSING_REACH, closingPose, crewSet, HERO_VIEW, light } from './set.ts';
import { ease, watching } from './watch.ts';

/** The last place of a mouse or pen in the window, kept since before this code arrived. */
export interface Mouse { at: { x: number; y: number } | null; moved(): void }

export function mount(host: HTMLElement, mouse: Mouse) {
  const band = host.closest<HTMLElement>('.closing')!;
  const crew = crewSet();
  crew.group.rotation.y = HERO_VIEW.azimuth;
  /** Where the mouse is that they watch, in halves of the picture from its middle. */
  let over: { x: number; y: number } | null = null;
  const now = { mix: 0 };

  const stage = createStage({
    host,
    pixelRatio: 2,
    shadowSize: 1024,
    still: false,
    view: HERO_VIEW,
    shadow: 'none',
    update(_now, dt) {
      let moving = ease(now, 'mix', over ? 1 : 0, 8, dt);
      if (watch.turn(over, closingPose(), dt)) moving = true;
      if (moving) apply();
      return moving;
    },
    // The band listens for itself: the picture takes no pointer and no press.
    pointer() {},
    click() {},
    touched() {},
    lost: () => stop(),
    shown: () => host.classList.add('is-live'),
    // What stays behind when the canvas goes elsewhere is the resting picture.
    parting() {
      now.mix = 0;
      for (const gaze of Object.values(watch.gazes)) gaze.turn = gaze.nod = 0;
      apply();
    },
  });
  const watch = watching(crew.group, stage.camera, CLOSING_REACH);

  function apply() {
    const at = closingPose();
    for (const kind of KINDS) gazeAt(at[kind], watch.gazes[kind], now.mix);
    crew.set(at);
  }

  /** The footer under the band is theirs too; only over the band do they ask for the canvas. */
  function place() {
    const point = mouse.at;
    if (!point) return null;
    const around = band.getBoundingClientRect();
    if (point.y < around.top) return null;
    const box = host.getBoundingClientRect();
    return { x: ((point.x - box.left) / box.width) * 2 - 1, y: 1 - ((point.y - box.top) / box.height) * 2, onBand: point.y <= around.bottom };
  }

  /** The mouse moved, or the page under it. */
  function look() {
    const next = place();
    if (next?.x === over?.x && next?.y === over?.y) return;
    // Another stage may still hold the canvas.
    if (next?.onBand) stage.claim();
    over = next;
    stage.invalidate();
  }

  const abort = new AbortController();
  const signal = abort.signal;
  const frame = () => {
    stage.aimAt(aim(CAMERA.closing, host.clientWidth / host.clientHeight || 1), true);
    look();
  };
  const resize = new ResizeObserver(frame);

  function stop() {
    abort.abort();
    resize.disconnect();
    mouse.moved = () => {};
    stage.dispose();
    host.classList.remove('is-live');
  }

  try {
    light(stage);
    stage.group.add(crew.group);
    apply();
    frame();
  } catch (error) {
    // The picture stays.
    stop();
    throw error;
  }
  resize.observe(host);
  mouse.moved = look;
  window.addEventListener('scroll', look, { signal, passive: true });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => { if (event.matches) stop(); }, { signal });
  window.addEventListener('pagehide', (event) => { if (!event.persisted) stop(); }, { signal });
}
