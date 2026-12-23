import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Raycaster, ShaderMaterial, Line3, Vector2, Vector3 } from 'three';
import { BEAT, DURATION, pose } from '../src/scripts/crew/argument.ts';
import { follow, KINDS, look, READER, sight } from '../src/scripts/crew/gaze.ts';
import { aim, CAMERA, CLOSING_REACH, closingPose, crewSet, FOV, HERO_VIEW, PLATFORM } from '../src/scripts/crew/set.ts';

const frames = Array.from({ length: Math.round(DURATION * 120) + 1 }, (_, i) => Math.min(DURATION, i / 120));
const crew = crewSet();
crew.group.rotation.y = HERO_VIEW.azimuth;
const show = (t) => {
  crew.set(typeof t === 'number' ? pose(t) : t);
  crew.group.updateMatrixWorld(true);
};

/** The camera of the live stage, turned by a drag of `yaw`. */
function camera(size, yaw = 0) {
  const at = aim(CAMERA[size], CAMERA[size].width / CAMERA[size].height);
  const made = new PerspectiveCamera(FOV, CAMERA[size].width / CAMERA[size].height, 1, 120);
  const azimuth = HERO_VIEW.azimuth - yaw, elevation = HERO_VIEW.elevation;
  made.position.set(
    at.x + Math.sin(azimuth) * Math.cos(elevation) * at.distance,
    at.y + Math.sin(elevation) * at.distance,
    at.z + Math.cos(azimuth) * Math.cos(elevation) * at.distance,
  );
  made.lookAt(at.x, at.y, at.z);
  made.updateMatrixWorld();
  return made;
}

/** The solid meshes now on show, under one part of the set. */
function solid(root) {
  const found = [];
  const walk = (object) => {
    if (!object.visible) return;
    if (object.isMesh && !(object.material instanceof ShaderMaterial)) found.push(object);
    object.children.forEach(walk);
  };
  walk(root);
  return found;
}

function vertices(mesh) {
  const at = mesh.geometry.getAttribute('position');
  const cut = mesh.material.clippingPlanes?.[0];
  const points = [];
  for (let i = 0; i < at.count; i++) {
    const point = new Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
    if (!cut || cut.distanceToPoint(point) >= 0) points.push(point);
  }
  return points;
}

/** Left, top, right and bottom of some meshes on a canvas. */
function box(meshes, size, view = camera(size)) {
  const { width, height } = CAMERA[size];
  const edge = [Infinity, Infinity, -Infinity, -Infinity];
  for (const point of meshes.flatMap(vertices)) {
    point.project(view);
    const x = ((point.x + 1) / 2) * width, y = ((1 - point.y) / 2) * height;
    edge[0] = Math.min(edge[0], x);
    edge[1] = Math.min(edge[1], y);
    edge[2] = Math.max(edge[2], x);
    edge[3] = Math.max(edge[3], y);
  }
  return edge;
}

const named = (name) => crew.group.getObjectByName(name);

test('the first and the last frame are the resting pose', () => {
  assert.deepEqual(pose(0).writer, pose(DURATION).writer);
  assert.deepEqual(pose(-1), pose(DURATION + 1));
  const rest = pose(DURATION), nearly = pose(DURATION - 1e-6);
  const near = (a, b, what) => {
    if (typeof a === 'number') assert.ok(Math.abs(a - b) < 1e-3, `${what}: ${a} is not ${b}`);
    else if (Array.isArray(a)) a.forEach((value, i) => near(value, b[i], `${what}.${i}`));
  };
  for (const agent of ['writer', 'checker', 'finder']) for (const key in rest[agent]) near(nearly[agent][key], rest[agent][key], `${agent} ${key}`);
  // The new answer and the new records stand where the old ones rest.
  near([nearly.card.u, nearly.card.w, nearly.card.y, nearly.card.turn, nearly.card.back, nearly.card.roll, ...nearly.card.tick], [0, 1.36, 0.51, 0, 10, 0, 1, 1], 'answer');
  nearly.records.forEach((record, n) => near([record.u, record.w, record.y, record.turn, record.grow], [0, 1.36, (n + 0.5) * 0.17, 0, 1], `record ${n}`));
  assert.deepEqual([nearly.tray.gone, Math.round(nearly.tray.under * 1000)], [0, 0]);
});

test('nothing jumps between two frames a 120th of a second apart', () => {
  // The most each may move in one frame; strikes are fast.
  const limits = { u: 0.12, w: 0.12, y: 0.12, lean: 5, forward: 4, body: 4, head: 6, chin: 6, tilt: 4, neck: 0.04, eyes: 0.07, eyeHeight: 0.25, sheet: 0.08, ring: 0.55, glass: 14, turn: 5, back: 24, roll: 4, tip: 12, grow: 0.12, gone: 3, under: 0.9, tick: 0.2, sink: 0.14, top: 0.1, front: 0.2 };
  let swapped = false;
  const walk = (a, b, key, path, t) => {
    if (typeof a === 'number') assert.ok(Math.abs(a - b) <= limits[key] * (path.startsWith('pose.card') || path.startsWith('pose.records') ? 4 : 1), `${path} at ${t.toFixed(3)}: ${a} to ${b}`);
    else if (Array.isArray(a)) a.forEach((value, i) => walk(value, b[i], key, `${path}.${i}`, t));
    else if (a && typeof a === 'object') {
      // What is hidden may move as it likes.
      if (a.show === false || b.show === false) return;
      for (const name in a) if (name !== 'show' && !(swapped && name === 'sheet')) walk(a[name], b[name], Array.isArray(a) ? key : name, `${path}.${name}`, t);
    }
  };
  for (let i = 1; i < frames.length; i++) {
    const a = pose(frames[i - 1]), b = pose(frames[i]);
    // At the start the sheet in the slot and the one that slides out change places.
    swapped = !a.card.show && b.card.show;
    walk(a, b, '', 'pose', frames[i]);
  }
});

/** How far a point is outside the sheet of the answer; negative inside it. */
function outside(card, point) {
  const local = point.clone().applyMatrix4(card.matrixWorld.clone().invert());
  const d = [Math.abs(local.x) - 0.65, Math.abs(local.y - 0.45) - 0.45, Math.abs(local.z) - 0.05];
  return Math.hypot(...d.map((v) => Math.max(v, 0))) + Math.min(Math.max(...d), 0);
}

test('the answer on the writer’s chest touches the checker’s foot as the shove lands and not before', () => {
  const gap = (t) => {
    show(t);
    const card = named('answer'), centre = new Vector3();
    named('checker foot').getWorldPosition(centre);
    let least = Infinity;
    for (let i = 0; i < 360; i += 2) {
      for (const y of [-0.08, 0, 0.08]) {
        const at = centre.clone().add(new Vector3(Math.cos((i * Math.PI) / 180) * 0.55, y, Math.sin((i * Math.PI) / 180) * 0.55));
        least = Math.min(least, outside(card, at));
      }
    }
    return least;
  };
  assert.ok(gap(BEAT.touch) < 0.04, `gap at the touch is ${gap(BEAT.touch)}`);
  for (let t = BEAT.shown; t <= BEAT.touch - 0.02; t += 1 / 120) assert.ok(gap(t) > 0.04, `touches early at ${t.toFixed(3)}: ${gap(t)}`);
});

test('the ring lies on the answer from the hit until it lets go', () => {
  for (const t of [BEAT.hit, 2.97, 2.98, 2.99, BEAT.fall]) {
    show(t);
    const card = named('answer');
    const least = Math.min(...vertices(named('ring')).map((point) => outside(card, point)));
    assert.ok(least < 0.02 && least > -0.06, `at ${t} the ring is ${least} from the answer`);
  }
});

test('no corner of the writer goes under the platform', () => {
  for (const t of frames) {
    show(t);
    const low = Math.min(...vertices(named('writer box')).map((point) => point.y));
    assert.ok(low > PLATFORM.top - 0.005, `${t.toFixed(3)}: ${low}`);
  }
});

test('no solid part leaves the canvas, at either end of a drag too', () => {
  const views = [-1, 0, 1].map((end) => camera('wide', (end * 15 * Math.PI) / 180));
  for (let i = 0; i < frames.length; i += 4) {
    show(frames[i]);
    for (const view of views) {
      const [left, , right] = box(solid(crew.group), 'wide', view);
      assert.ok(left >= 38 && right <= 690, `${frames[i].toFixed(3)}: ${left.toFixed(0)} to ${right.toFixed(0)}`);
    }
  }
});

/** The eyes among `names` that something stands in front of, at time `t`. */
function hidden(t, names = KINDS) {
  show(t);
  const view = camera('wide'), ray = new Raycaster(), all = solid(crew.group);
  const eyes = names.flatMap((kind) => solid(named(`${kind} head`)).filter((mesh) => mesh.name === 'eye'));
  assert.equal(eyes.length, names.length * 2);
  return eyes.filter((eye) => {
    const at = new Vector3(0, 0, 0.02).applyMatrix4(eye.matrixWorld).project(view);
    ray.setFromCamera(new Vector2(at.x, at.y), view);
    return ray.intersectObjects(all, false)[0]?.object !== eye;
  }).map((eye) => eye.parent.name);
}

test('nothing leaves the phone’s canvas', () => {
  const view = camera('compact');
  for (let i = 0; i < frames.length; i += 4) {
    show(frames[i]);
    const [left, top, right, bottom] = box(solid(crew.group), 'compact', view);
    assert.ok(left >= 0 && top >= 0 && right <= CAMERA.compact.width && bottom <= CAMERA.compact.height, `${frames[i].toFixed(3)}: ${[left, top, right, bottom].map(Math.round)}`);
  }
});

test('all six eyes are in view through the quarrel and at the blink', () => {
  for (let t = BEAT.talk; t <= BEAT.data; t += 1 / 30) assert.deepEqual(hidden(t), [], t.toFixed(2));
  assert.deepEqual(hidden(BEAT.blink), []);
});

test('while the checker reads the answer, the writer’s eyes stay in view', () => {
  for (let t = BEAT.stands; t <= BEAT.tick; t += 1 / 30) assert.deepEqual(hidden(t, ['writer']), [], t.toFixed(2));
});

test('the handle reaches the checker’s stem in every frame', () => {
  const ends = (name, half) => {
    const mesh = named(name);
    return [-half, half].map((y) => new Vector3(0, y, 0).applyMatrix4(mesh.matrixWorld));
  };
  for (const t of frames) {
    show(t);
    const [a, b] = ends('handle', 0.85), [c, d] = ends('checker stem', 0.71);
    const stem = new Line3(c, d), at = new Vector3();
    let least = Infinity;
    for (let i = 0; i <= 200; i++) {
      at.lerpVectors(a, b, i / 200);
      least = Math.min(least, at.distanceTo(stem.closestPointToPoint(at, true, new Vector3())));
    }
    assert.ok(least < 0.195, `${t.toFixed(3)}: the handle stops ${least.toFixed(2)} short`);
  }
});

test('the resting pose stands where it was drawn', () => {
  show(DURATION);
  const meshes = (...names) => names.flatMap((name) => solid(named(name)));
  const parts = {
    'finder head': meshes('finder head'),
    'writer head': meshes('writer head'),
    'checker head': meshes('checker head'),
    answer: [named('old answer').getObjectByName('sheet')],
    ring: meshes('ring'),
    platform: meshes('platform'),
  };
  const drawn = {
    wide: { 'finder head': [51, 91, 215, 208], 'writer head': [243, 55, 399, 170], 'checker head': [409, 89, 580, 220], answer: [269, 249, 422, 354], ring: [341, 268, 456, 383], platform: [62, 230, 630, 568] },
    compact: { 'finder head': [23, 36, 118, 103], 'writer head': [135, 16, 224, 82], 'checker head': [230, 34, 329, 110], answer: [149, 127, 239, 188], ring: [191, 137, 258, 205], platform: [30, 118, 358, 313] },
  };
  for (const [size, boxes] of Object.entries(drawn)) {
    for (const [name, expected] of Object.entries(boxes)) {
      const actual = box(parts[name], size).map(Math.round);
      assert.ok(actual.every((value, i) => Math.abs(value - expected[i]) <= 6), `${size} ${name}: ${actual} not ${expected}`);
    }
  }
});

test('the story reaches as far as it was drawn', () => {
  const head = (t, name, size = 'wide') => {
    show(t);
    return box(solid(named(name)), size);
  };
  const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) <= 8, `${what}: ${actual.toFixed(0)} not ${expected}`);
  near(head(2.46, 'checker head')[2], 660, 'checker thrown back');
  near(head(2.46, 'checker head', 'compact')[2], 376, 'checker thrown back, phone');
  near(head(3.22, 'writer head')[1], 45, 'writer thrown back');
  near(head(4.66, 'finder head')[0], 44, 'finder looks at the two');
  near(head(BEAT.blink, 'checker head')[0] - head(BEAT.blink, 'writer head')[2], 5, 'the gap between the heads');
});

/** Where the middle of each head is on the canvas, in halves of it from the middle. */
function headsAt(at, size) {
  show(at);
  const view = camera(size);
  return Object.fromEntries(KINDS.map((kind) => [kind, named(`${kind} head`).getWorldPosition(new Vector3()).project(view)]));
}

/** A pose in which all three have finished turning to `pointer`. */
function watching(t, pointer, size) {
  const heads = headsAt(t, size), posed = pose(t);
  for (const kind of KINDS) {
    const to = sight(pointer, heads[kind]);
    look(posed[kind], { ...to, ...follow(to, posed[kind]) }, 1);
  }
  return posed;
}

test('each of the three looks where the pointer is', () => {
  const rest = pose(DURATION), heads = headsAt(DURATION, 'wide');
  for (const kind of KINDS) {
    const { x, y } = heads[kind];
    const toward = (dx, dy) => watching(DURATION, { x: x + dx, y: y + dy }, 'wide')[kind];
    assert.ok(toward(0.8, 0).eyes[0] > toward(-0.8, 0).eyes[0] + 0.15, `${kind}: eyes follow to the right`);
    assert.ok(toward(0.8, 0).head > toward(-0.8, 0).head, `${kind}: the head follows`);
    assert.ok(toward(0, 0.8).eyes[1] > toward(0, -0.8).eyes[1] + 0.02, `${kind}: up is up`);
    assert.ok(toward(0, 0.8).chin > toward(0, -0.8).chin, `${kind}: the chin follows`);
    assert.deepEqual(sight({ x, y }, heads[kind]), { ...READER }, `${kind}: its own face is the reader`);
    for (const dx of [-2, -0.3, 0.3, 2]) {
      for (const dy of [-2, 0, 2]) {
        const posed = toward(dx, dy);
        assert.ok(Math.abs(posed.head - rest[kind].head) <= 14, `${kind} turns ${posed.head - rest[kind].head}`);
        assert.ok(Math.abs(posed.eyes[0]) <= 0.201 && posed.eyes[1] >= -0.101 && posed.eyes[1] <= 0.061, `${kind} eyes ${posed.eyes}`);
      }
    }
  }
});

/** Whether two heads cut into each other: the separating axis test on their boxes. */
function cut(a, b) {
  const box = (name) => {
    const at = new Vector3(), axes = [new Vector3(), new Vector3(), new Vector3()];
    named(name).matrixWorld.extractBasis(...axes);
    named(name).getWorldPosition(at);
    return { at, axes, half: [0.66, 0.45, 0.36] };
  };
  const p = box(a), q = box(b), between = q.at.clone().sub(p.at);
  const all = [...p.axes, ...q.axes, ...p.axes.flatMap((u) => q.axes.map((v) => u.clone().cross(v)))];
  return all.every((axis) => {
    if (axis.lengthSq() < 1e-8) return true;
    const radius = ({ axes, half }) => axes.reduce((sum, u, i) => sum + Math.abs(u.dot(axis)) * half[i], 0);
    return Math.abs(between.dot(axis)) < radius(p) + radius(q);
  });
}

const GRID = [-1, -0.5, 0, 0.5, 1].flatMap((x) => [-1, -0.5, 0, 0.5, 1].map((y) => ({ x, y })));

test('wherever the pointer is, no head cuts into another and nothing leaves the canvas', () => {
  // Rest, and ten moments at which the story may be paused, the closest ones among them.
  const moments = [DURATION, 0.9, 1.5, BEAT.touch, 2.46, BEAT.hit, 4.2, 4.66, BEAT.blink, 6.3, 7.56];
  for (const size of ['wide', 'compact']) {
    const view = camera(size);
    for (const t of moments) {
      for (const pointer of GRID) {
        const posed = watching(t, pointer, size);
        show(posed);
        const where = `${size} ${t.toFixed(2)} ${pointer.x},${pointer.y}`;
        for (const [a, b] of [['finder head', 'writer head'], ['writer head', 'checker head'], ['finder head', 'checker head']]) assert.ok(!cut(a, b), `${where}: ${a} cuts ${b}`);
        const [left, top, right, bottom] = box(KINDS.map((kind) => named(`${kind} head`)).flatMap(solid), size, view);
        assert.ok(left >= 0 && top >= 0 && right <= CAMERA[size].width && bottom <= CAMERA[size].height, `${where}: ${[left, top, right, bottom].map(Math.round)}`);
      }
    }
  }
});

test('in the band, wherever the mouse is, no head cuts into another and every eye is in view', () => {
  const view = camera('closing'), ray = new Raycaster();
  for (const x of [-6, -3, -1.2, 0, 1.2, 3]) {
    for (const y of [-1, 0, 1]) {
      const at = closingPose();
      crew.set(at);
      crew.group.updateMatrixWorld(true);
      for (const kind of KINDS) {
        const to = sight({ x, y }, named(`${kind} head`).getWorldPosition(new Vector3()).project(view));
        look(at[kind], { ...to, ...follow(to, at[kind], CLOSING_REACH) }, 1);
      }
      crew.set(at);
      crew.group.updateMatrixWorld(true);
      assert.ok(!cut('finder head', 'writer head') && !cut('writer head', 'checker head'), `${x},${y}: heads cut`);
      const eyes = KINDS.flatMap((kind) => solid(named(`${kind} head`)).filter((mesh) => mesh.name === 'eye'));
      const all = solid(crew.group);
      for (const eye of eyes) {
        const spot = new Vector3(0, 0, 0.02).applyMatrix4(eye.matrixWorld).project(view);
        ray.setFromCamera(new Vector2(spot.x, spot.y), view);
        assert.equal(ray.intersectObjects(all, false)[0]?.object, eye, `${x},${y}: an eye of the ${eye.parent.name} is hidden`);
      }
    }
  }
});
