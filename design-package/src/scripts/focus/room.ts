// A live room: its object on a stage of its own. The six rooms share the one
// canvas, and a room that gives it up keeps its last frame as a picture.
import type { ObjectId } from '../../content/focus-objects.ts';
import type { PaperObject } from '../objects/types.ts';
import { createStage } from '../stage/stage.ts';
import { fit, roomFraming } from './frame.ts';
import { pointing } from './pointer.ts';
import { buildRoom } from './room-model.ts';

// One chunk each.
const load: Record<ObjectId, () => Promise<{ object: PaperObject }>> = {
  answer: () => import('../objects/answer.ts'),
  stream: () => import('../objects/stream.ts'),
  signals: () => import('../objects/signals.ts'),
  records: () => import('../objects/records.ts'),
  path: () => import('../objects/path.ts'),
  phone: () => import('../objects/phone.ts'),
};

export interface RoomEvents {
  /** The action has played to its end; `chosen` if the visitor asked for it. */
  finished(chosen: boolean): void;
  lost(): void;
}

/** The room that was last given the canvas, and what it does as it gives it up. */
interface Holder { level(): void; left(): void }
let holder: Holder | null = null;

export async function createRoom(host: HTMLElement, id: ObjectId, events: RoomEvents) {
  const { object } = await load[id]();
  const model = buildRoom(object);
  const { framing, wide } = roomFraming(model);
  const narrow = matchMedia('(max-width: 799px)').matches;
  // How far the action has played, or -1 when nothing is playing.
  let acting = -1, chosen = false;
  // A room that was jumped to its end has no last frame worth keeping.
  let jumped = false;
  const live = () => host.dataset.live !== undefined;

  const pointer = pointing(host, () => ({ model, turn: object.turn }), () => stage);
  const state = (action: 'rest' | 'playing' | 'done') => { host.dataset.action = action; };

  /** Take away the picture left behind, so that the still shows again. */
  const drop = () => {
    if (live()) return;
    host.querySelectorAll('canvas').forEach((canvas) => canvas.remove());
    host.classList.remove('is-pictured', 'is-drawn');
  };

  const complete = () => {
    acting = -1;
    model.set(model.seconds);
    state('done');
    host.dataset.plays = String(Number(host.dataset.plays ?? 0) + 1);
  };

  const stage = createStage({
    host,
    pixelRatio: 2,
    shadowSize: narrow ? 512 : 1024,
    shadow: 'close',
    claim: 'manual',
    still: false,
    update(_now, dt) {
      let moving = false;
      // The first frame drawn is the start itself, the same picture as the still.
      if (acting >= 0 && host.classList.contains('is-drawn')) {
        acting = Math.min(model.seconds, acting + dt);
        if (acting === model.seconds) {
          complete();
          events.finished(chosen);
        } else model.set(acting);
        moving = true;
      } else if (acting >= 0) moving = true;
      if (pointer.update(dt, acting >= 0)) moving = true;
      return moving;
    },
    pointer(at) {
      pointer.move(at);
    },
    // The whole room is the click area; see RoomStage.
    click() {},
    touched() {},
    lost: () => events.lost(),
    shown: () => host.classList.add('is-drawn', 'is-pictured'),
  });
  stage.group.add(model.group);

  const aim = () => {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    fit(stage.camera, wide, width, height);
    stage.aimAt(framing, true);
  };
  aim();
  // A picture left behind would be stretched by a new size; the still is exact at any.
  const resize = new ResizeObserver(() => {
    drop();
    aim();
  });
  resize.observe(host);

  /** Level again, so that what is left behind stands square. */
  const flat = () => {
    pointer.reset();
    pointer.update(1, true);
  };

  const room: Holder = {
    level: flat,
    left() {
      if (!jumped) return;
      jumped = false;
      drop();
    },
  };

  /** Have the canvas, and leave the room that had it looking right. */
  function hold() {
    const before = holder === room ? null : holder;
    before?.level();
    holder = room;
    if (!live()) host.classList.remove('is-drawn');
    stage.take();
    before?.left();
  }

  // The engine may hand the canvas to another stage, such as the hero's, in the
  // middle of an action; what cannot be drawn jumps to its end.
  const canvasWatch = new MutationObserver(() => {
    if (live() || acting < 0) return;
    complete();
    jumped = true;
    drop();
    events.finished(chosen);
  });
  canvasWatch.observe(host, { attributeFilter: ['data-live'] });

  return {
    play(asked: boolean) {
      chosen = asked;
      jumped = false;
      flat();
      acting = 0;
      model.set(0);
      state('playing');
      hold();
      stage.invalidate();
    },
    /** Jump to the last frame. */
    end() {
      complete();
      jumped = true;
      drop();
      stage.invalidate();
    },
    /** Back to the start, as a still. */
    fold() {
      acting = -1;
      jumped = false;
      flat();
      model.set(0);
      state('rest');
      if (holder === room) holder = null;
      stage.give();
      drop();
    },
    /** A finished room takes the canvas back and answers the pointer. */
    attend() {
      jumped = false;
      hold();
      stage.invalidate();
    },
    dispose() {
      resize.disconnect();
      canvasWatch.disconnect();
      if (holder === room) holder = null;
      stage.dispose();
      drop();
    },
  };
}
