// Who plays, and when: the rules that run the six rooms from one conductor. No
// browser and no three.js in here, so every rule can be tested.

/** How much of a room's stage has to be on screen before it is due. */
export const DUE = 0.6;
/** Below this the engine draws nothing, so nothing can be seen to play. */
export const DRAWN = 0.15;
/** The beat between one room finishing and the next setting off, in ms. */
export const BEAT = 100;
/** How long a due room still on its way holds up the ones after it, in ms. */
export const PATIENCE = 2000;

export type Phase = 'rest' | 'playing' | 'done';

export interface Rooms {
  /** Play from the start; `chosen` when the visitor asked for it. */
  play(room: number, chosen: boolean): void;
  /** Jump to the last frame. */
  end(room: number): void;
  /** Back to the start, ready to play again. */
  fold(room: number): void;
  /** Give a finished room the canvas, so that it answers the pointer. */
  attend(room: number): void;
}

export type Wait = (ms: number, run: () => void) => () => void;

export function conduct(count: number, rooms: Rooms, wait: Wait) {
  const ratio = Array<number>(count).fill(0);
  const phase = Array<Phase>(count).fill('rest');
  const ready = Array<boolean>(count).fill(false);
  const failed = Array<boolean>(count).fill(false);
  let playing: number | null = null;
  // A room that was clicked while its object was still on the way.
  let wanted: number | null = null;
  let cancel: (() => void) | null = null;
  // Rooms that have been waited for long enough to be overtaken.
  const late = Array<boolean>(count).fill(false);
  const patience = Array<(() => void) | null>(count).fill(null);

  /** The first room in reading order that is on screen and has not played. */
  const due = () => ratio.findIndex((seen, i) => seen >= DUE && phase[i] === 'rest' && !failed[i] && !late[i]);

  const stop = () => {
    cancel?.();
    cancel = null;
  };

  /** Only one beat is ever pending, and who plays is decided when it is over, so nothing queues. */
  function next() {
    if (cancel || playing !== null || (wanted !== null && !late[wanted]) || due() < 0) return;
    cancel = wait(BEAT, () => {
      cancel = null;
      const room = due();
      // Reading order holds: a room still loading is waited for, until it is late.
      if (room >= 0 && ready[room]) start(room, false);
    });
  }

  /** Time a room that is due, or was clicked, while its object is not here yet. */
  function watch(room: number) {
    const due = ratio[room]! >= DUE && phase[room] === 'rest';
    if (ready[room] || failed[room] || (!due && wanted !== room)) {
      patience[room]?.();
      patience[room] = null;
      late[room] = false;
      return;
    }
    patience[room] ??= wait(PATIENCE, () => {
      late[room] = true;
      next();
    });
  }

  function cut() {
    if (playing === null) return;
    phase[playing] = 'done';
    rooms.end(playing);
    playing = null;
  }

  function start(room: number, chosen: boolean) {
    stop();
    if (playing !== room) cut();
    phase[room] = 'playing';
    playing = room;
    rooms.play(room, chosen);
  }

  return {
    /** How much of a room's stage is on screen, from 0 to 1. */
    seen(room: number, part: number) {
      ratio[room] = part;
      if (part === 0) {
        if (wanted === room) wanted = null;
        if (phase[room] !== 'rest' && !failed[room]) {
          if (playing === room) playing = null;
          phase[room] = 'rest';
          rooms.fold(room);
        }
      } else if (part < DRAWN && playing === room) cut();
      watch(room);
      next();
    },
    /** A click or a press of the button: at once, from the start. */
    choose(room: number) {
      if (failed[room]) return;
      stop();
      const before = wanted;
      if (ready[room]) {
        wanted = null;
        if (before !== null) watch(before);
        start(room, true);
        return;
      }
      cut();
      wanted = room;
      if (before !== null) watch(before);
      watch(room);
    },
    ready(room: number) {
      ready[room] = true;
      watch(room);
      if (wanted !== room) {
        next();
        return;
      }
      wanted = null;
      start(room, true);
    },
    finished(room: number) {
      if (playing !== room) return;
      phase[room] = 'done';
      playing = null;
      next();
    },
    /** A fine pointer or the keyboard is on a room. */
    attend(room: number) {
      if (playing === null && phase[room] === 'done' && ready[room] && !failed[room]) rooms.attend(room);
    },
    /** The room shows its finished picture from now on. */
    fail(room: number) {
      failed[room] = true;
      if (wanted === room) wanted = null;
      if (playing === room) playing = null;
      phase[room] = 'done';
      watch(room);
      next();
    },
    phase: (room: number) => phase[room]!,
  };
}
