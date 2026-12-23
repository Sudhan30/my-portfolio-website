// Draws one end of a room's object as the live room draws it: `?id=` says which
// object and `?at=` whether its `start` or its `done` pose.
import type { PaperObject } from '../../src/scripts/objects/types.ts';
import { fit, roomFraming } from '../../src/scripts/focus/frame.ts';
import { buildRoom } from '../../src/scripts/focus/room-model.ts';
import { createStage } from '../../src/scripts/stage/stage.ts';

/** The tallest room, at 1440. Smaller rooms scale the picture down. */
const HIGH = 314;
/** A narrow object gets this much width, so that its shadow is whole. No stage is narrower. */
const LEAST = 1.4;

const query = new URLSearchParams(location.search);
const host = document.querySelector<HTMLElement>('#host')!;

async function draw() {
  const { object } = await import(`../../src/scripts/objects/${query.get('id')}.ts`) as { object: PaperObject };
  const model = buildRoom(object);
  const { framing, wide } = roomFraming(model);
  const width = Math.ceil(HIGH * Math.max(wide, LEAST));
  host.style.width = `${width}px`;
  host.style.height = `${HIGH}px`;
  model.set(query.get('at') === 'done' ? model.seconds : 0);
  const stage = createStage({
    host, pixelRatio: 2, shadowSize: 2048, shadow: 'close', claim: 'manual', still: true,
    update: () => false,
    pointer() {}, click() {}, touched() {}, lost() {},
    shown: () => { document.body.dataset.ready = ''; },
  });
  stage.group.add(model.group);
  stage.aimAt(framing, true);
  fit(stage.camera, wide, width, HIGH);
  // The canvas is taken once the stage knows that it is on screen.
  const watch = new IntersectionObserver(() => requestAnimationFrame(() => {
    stage.take();
    watch.disconnect();
  }));
  watch.observe(host);
}

void draw();
