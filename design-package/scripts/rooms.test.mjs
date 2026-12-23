// The conductor's rules: what plays, in which order, and what is dropped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conduct, BEAT, PATIENCE } from '../src/scripts/focus/rooms.ts';

/** Six rooms with their objects here, and a clock that moves only when told. */
function stage({ ready = true } = {}) {
  const log = [];
  let pending = [];
  const wait = (ms, run) => {
    assert.ok(ms === BEAT || ms === PATIENCE);
    const timer = { run, ms };
    pending.push(timer);
    return () => { pending = pending.filter((other) => other !== timer); };
  };
  const note = (what) => (room, chosen) => log.push(chosen ? `${what} ${room} chosen` : `${what} ${room}`);
  const rooms = conduct(6, { play: note('play'), end: note('end'), fold: note('fold'), attend: note('attend') }, wait);
  if (ready) for (let i = 0; i < 6; i++) rooms.ready(i);
  const run = (ms) => {
    const due = pending.filter((timer) => timer.ms === ms);
    pending = pending.filter((timer) => timer.ms !== ms);
    for (const timer of due) timer.run();
  };
  /** A beat goes by. */
  const tick = () => run(BEAT);
  /** A due room that is still loading has been waited for long enough. */
  const tire = () => run(PATIENCE);
  /** What has happened since last asked. */
  const took = () => log.splice(0);
  return { rooms, tick, tire, took, waiting: () => pending.length };
}

test('a room is due at 60 percent and not before', () => {
  const { rooms, tick, took } = stage();
  rooms.seen(0, 0.59);
  tick();
  assert.deepEqual(took(), []);
  rooms.seen(0, 0.6);
  tick();
  assert.deepEqual(took(), ['play 0']);
});

test('due rooms play one after the other in reading order, a beat apart', () => {
  const { rooms, tick, took, waiting } = stage();
  rooms.seen(1, 1);
  rooms.seen(0, 0.9);
  rooms.seen(2, 0.7);
  assert.equal(waiting(), 1, 'one beat is pending, however many are due');
  tick();
  assert.deepEqual(took(), ['play 0'], 'left before right');
  tick();
  assert.deepEqual(took(), [], 'nothing overtakes a playing room');
  rooms.finished(0);
  assert.deepEqual(took(), [], 'not before the beat');
  tick();
  assert.deepEqual(took(), ['play 1']);
  rooms.finished(1);
  tick();
  rooms.finished(2);
  tick();
  assert.deepEqual(took(), ['play 2']);
  assert.equal(waiting(), 0);
});

test('a click plays at once, from the start, and the other jumps to its end', () => {
  const { rooms, tick, took } = stage();
  rooms.seen(0, 1);
  rooms.seen(1, 1);
  tick();
  took();
  rooms.choose(1);
  assert.deepEqual(took(), ['end 0', 'play 1 chosen']);
  assert.equal(rooms.phase(0), 'done');
  rooms.choose(1);
  assert.deepEqual(took(), ['play 1 chosen'], 'again while it plays starts over');
  rooms.finished(1);
  rooms.choose(1);
  assert.deepEqual(took(), ['play 1 chosen'], 'again once done too');
});

test('a click before the object is here plays as soon as it arrives, and nothing else starts first', () => {
  const { rooms, tick, took } = stage({ ready: false });
  rooms.ready(0);
  rooms.choose(3);
  rooms.seen(0, 1);
  tick();
  assert.deepEqual(took(), []);
  rooms.ready(3);
  assert.deepEqual(took(), ['play 3 chosen']);
});

test('a room that left the screen folds and plays again next time', () => {
  const { rooms, tick, took } = stage();
  rooms.seen(0, 1);
  tick();
  rooms.finished(0);
  rooms.seen(0, 0.4);
  rooms.seen(0, 1);
  tick();
  assert.deepEqual(took(), ['play 0'], 'partly off screen is not gone');
  rooms.seen(0, 0);
  assert.deepEqual(took(), ['fold 0']);
  rooms.seen(0, 1);
  tick();
  assert.deepEqual(took(), ['play 0']);
});

test('rooms passed in a fast scroll are dropped', () => {
  const { rooms, tick, took } = stage();
  for (const room of [0, 1, 2, 3]) {
    rooms.seen(room, 1);
    rooms.seen(room, 0);
  }
  rooms.seen(5, 1);
  tick();
  assert.deepEqual(took(), ['play 5']);
});

test('a playing room that is no longer drawn jumps to its end', () => {
  const { rooms, tick, took } = stage();
  rooms.seen(0, 1);
  tick();
  rooms.seen(1, 1);
  took();
  rooms.seen(0, 0.1);
  assert.deepEqual(took(), ['end 0']);
  tick();
  assert.deepEqual(took(), ['play 1']);
});

test('reading order waits for a room that is still loading', () => {
  const { rooms, tick, took } = stage({ ready: false });
  rooms.ready(1);
  rooms.seen(0, 1);
  rooms.seen(1, 1);
  tick();
  assert.deepEqual(took(), []);
  rooms.ready(0);
  tick();
  assert.deepEqual(took(), ['play 0']);
});

test('a finished room takes the pointer only when nothing else plays', () => {
  const { rooms, tick, took } = stage();
  rooms.seen(0, 1);
  rooms.seen(1, 1);
  tick();
  rooms.finished(0);
  tick();
  took();
  rooms.attend(0);
  assert.deepEqual(took(), [], 'room 1 is playing');
  rooms.attend(1);
  assert.deepEqual(took(), []);
  rooms.finished(1);
  rooms.attend(0);
  rooms.attend(2);
  assert.deepEqual(took(), ['attend 0'], 'a waiting room is left alone');
});

test('a failed room is left out for good', () => {
  const { rooms, tick, took } = stage({ ready: false });
  rooms.ready(1);
  rooms.seen(0, 1);
  rooms.seen(1, 1);
  rooms.choose(0);
  rooms.fail(0);
  tick();
  assert.deepEqual(took(), ['play 1']);
  rooms.choose(0);
  rooms.seen(0, 0);
  assert.deepEqual(took(), []);
});

test('a room that is late is overtaken, and plays when it arrives if still due', () => {
  const { rooms, tick, tire, took } = stage({ ready: false });
  rooms.ready(1);
  rooms.ready(2);
  rooms.seen(0, 1);
  rooms.seen(1, 1);
  rooms.seen(2, 1);
  tick();
  assert.deepEqual(took(), []);
  tire();
  tick();
  assert.deepEqual(took(), ['play 1']);
  rooms.ready(0);
  assert.deepEqual(took(), [], 'it does not cut in');
  rooms.finished(1);
  tick();
  assert.deepEqual(took(), ['play 0'], 'reading order again');
});

test('a late room that has left the screen is waited for afresh', () => {
  const { rooms, tick, tire, took } = stage({ ready: false });
  rooms.ready(1);
  rooms.seen(0, 1);
  tire();
  rooms.seen(0, 0);
  rooms.seen(0, 1);
  rooms.seen(1, 1);
  tick();
  assert.deepEqual(took(), []);
  tire();
  tick();
  assert.deepEqual(took(), ['play 1']);
});

test('a clicked room that never arrives does not hold up the others for good', () => {
  const { rooms, tick, tire, took } = stage({ ready: false });
  rooms.ready(1);
  rooms.seen(0, 0.3);
  rooms.choose(0);
  rooms.seen(1, 1);
  tick();
  assert.deepEqual(took(), []);
  tire();
  tick();
  assert.deepEqual(took(), ['play 1']);
  rooms.ready(0);
  assert.deepEqual(took(), ['end 1', 'play 0 chosen']);
});
