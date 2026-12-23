// Everything on the hero's stage: the platform, the data, the answer and the
// crew. `set` puts it where a pose of the argument says.
import {
  BoxGeometry, type DirectionalLight, type PerspectiveCamera, type WebGLRenderer, Group, LatheGeometry, Matrix4, Mesh, Plane, PlaneGeometry, ShaderMaterial, Vector2, Vector3, type Object3D,
} from 'three';
import { PAPER, paper } from '../stage/paper.ts';
import { agent, part, record, RECORDS, RAD, slab, slabShape, stock } from './agents.ts';
import { ANSWER, DURATION, pose, STACK, trayed, type Card, type Pose } from './argument.ts';

export const PLATFORM = { across: 5.4, disc: 0.24, gap: 0.04, top: 0.8 } as const;
const TOP = PLATFORM.top;
/** Where the camera looks, and from how far, for a canvas of this many pixels. */
export const CAMERA = {
  wide: { target: [0.04, 0.87, -0.41], distance: 14.46, width: 700, height: 622 },
  compact: { target: [0.02, 0.84, -0.4], distance: 13.35, width: 390, height: 330 },
  closing: { target: [0, 0.9, -0.42], distance: 14.09, width: 480, height: 360 },
} as const;
export const HERO_VIEW = { azimuth: 0.47, elevation: 0.44 } as const;
export const FOV = 24;

/** The hero's lens and light, the same for the live stage and its still. */
export function light({ renderer, camera, key }: { renderer: WebGLRenderer; camera: PerspectiveCamera; key: DirectionalLight }) {
  renderer.localClippingEnabled = true;
  camera.fov = FOV;
  camera.updateProjectionMatrix();
  key.shadow.intensity = 0.5;
  key.shadow.radius = 10;
}

/** The world point under a place on the reader's stage, and how far to stand back. */
export function aim(camera: (typeof CAMERA)[keyof typeof CAMERA], aspect: number) {
  const [u, y, w] = camera.target, c = Math.cos(HERO_VIEW.azimuth), s = Math.sin(HERO_VIEW.azimuth);
  // The canvas was drawn for one shape; a narrower box pulls the camera back.
  const distance = camera.distance * Math.max(1, camera.width / camera.height / aspect);
  return { x: u * c + w * s, y, z: w * c - u * s, distance };
}

/** In the band they rest turned to the left, so they come round further to the right. */
export const CLOSING_REACH = { left: 14, right: 34 } as const;

/** The resting pose, but all three look at the words of the closing band. */
export function closingPose(): Pose {
  const at = pose(DURATION);
  const look = { chin: 2, eyes: [-0.14, 0.01] as [number, number] };
  Object.assign(at.finder, { body: -6, head: -30 }, look);
  Object.assign(at.writer, { u: -0.2, w: -0.95, body: -6, lean: 0, head: -30 }, look);
  Object.assign(at.checker, { lean: -9, forward: 5, head: -32 }, look);
  return at;
}

/** A soft painted shadow with a rounded rectangle for its shape. */
export function footing(parent: Object3D, w: number, d: number, radius: number, strength: number, reach: number) {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { extent: { value: [w / 2, d / 2] }, radius: { value: radius }, strength: { value: strength }, reach: { value: reach } },
    vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec2 extent; uniform float radius, strength, reach; varying vec2 at;
      void main() {
        vec2 past = abs(at) - extent + radius;
        float beyond = length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - radius;
        float near = clamp(1.0 - beyond / reach, 0.0, 1.0);
        gl_FragColor = vec4(0.102, 0.165, 0.29, strength * near * near);
      }`,
  });
  const made = new Mesh(new PlaneGeometry(w + reach * 2, d + reach * 2), material);
  made.rotation.order = 'YXZ';
  made.rotation.x = -Math.PI / 2;
  made.renderOrder = -1;
  parent.add(made);
  return made;
}

function disc(colour: string, y: number, parent: Object3D) {
  const R = PLATFORM.across / 2, high = PLATFORM.disc, r = 0.06, points = [new Vector2(0, 0)];
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * (Math.PI / 2); points.push(new Vector2(R - r + Math.cos(a) * r, r + Math.sin(a) * r)); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); points.push(new Vector2(R - r + Math.cos(a) * r, high - r + Math.sin(a) * r)); }
  points.push(new Vector2(0, high));
  return part(new LatheGeometry(points, 128), colour, parent, 0, y, 0);
}

/** The answer: a sheet with three lines and a tick, standing on its lower edge. */
function sheet(material: (colour: string) => ReturnType<typeof stock>) {
  const group = new Group();
  group.matrixAutoUpdate = false;
  const { w, h, d } = ANSWER;
  slab(w, h, d, 0.09, material(PAPER.warm), group, 0, h / 2, 0).name = 'sheet';
  [0.86, 0.7, 0.54].forEach((long, n) => slab(long, 0.09, 0.03, 0.03, material(PAPER.blue), group, -0.53 + long / 2, h / 2 + 0.22 - n * 0.22, d / 2 + 0.008));
  // Each stroke grows from its own start.
  const strokes = ([[0.33, -0.23, 0.18, -45], [0.49, -0.18, 0.34, 45]] as const).map(([x, y, long, angle]) => {
    const stroke = new Group();
    stroke.position.set(x - (Math.cos(angle * RAD) * long) / 2, h / 2 + y - (Math.sin(angle * RAD) * long) / 2, d / 2 + 0.028);
    stroke.rotation.z = angle * RAD;
    group.add(stroke);
    slab(long, 0.09, 0.03, 0.03, material(PAPER.orange), stroke, long / 2, 0, 0);
    return stroke;
  });
  return { group, strokes };
}

const place = new Matrix4(), turned = new Matrix4(), leaned = new Matrix4();
function stand(card: ReturnType<typeof sheet>, at: Pick<Card, 'u' | 'w' | 'y' | 'turn' | 'back' | 'roll' | 'tick'>, above: number) {
  // Lying down, the sheet rests on its back and not on its middle.
  place.makeTranslation(at.u, above + at.y + (ANSWER.d / 2) * Math.abs(Math.sin(at.back * RAD)), at.w)
    .multiply(leaned.makeRotationZ(-at.roll * RAD))
    .multiply(turned.makeRotationY(at.turn * RAD))
    .multiply(turned.makeRotationX(-at.back * RAD));
  card.group.matrix.copy(place);
  card.group.matrixWorldNeedsUpdate = true;
  card.strokes.forEach((stroke, i) => {
    stroke.visible = at.tick[i]! > 0;
    stroke.scale.x = Math.max(0.001, at.tick[i]!);
  });
}

export function crewSet() {
  const group = new Group();

  // The platform, and its shadow on the table.
  const platform = new Group();
  platform.name = 'platform';
  group.add(platform);
  [PAPER.blue, PAPER.pale, PAPER.mist].forEach((colour, n) => disc(colour, n * (PLATFORM.disc + PLATFORM.gap), platform));
  const under = footing(group, PLATFORM.across, PLATFORM.across, PLATFORM.across / 2, 0.42, 0.36);
  under.position.set(0.08, 0.002, -0.04);

  // The line: up the rim, across the top and up the data.
  const edge = PLATFORM.across / 2, front = STACK.w + 0.31;
  slab(0.24, TOP - 0.05, 0.03, 0.012, PAPER.orange, group, 0, (TOP + 0.05) / 2, edge + 0.012);
  const across = part(new BoxGeometry(0.24, 0.03, 1), PAPER.orange, group, 0, TOP + 0.015, 0);
  const upward = part(new BoxGeometry(0.24, 1, 0.03), PAPER.orange, group, 0, 0, front + 0.015);

  // The finished answer and its data, cut off at the platform's surface as they sink.
  const floor = new Plane(new Vector3(0, 1, 0), -TOP);
  const cut = new Map<string, ReturnType<typeof paper>>();
  const clipped = (colour: string) => cut.get(colour) ?? cut.set(colour, Object.assign(paper({ colour, even: true }), { clippingPlanes: [floor], clipShadows: true })).get(colour)!;
  const tones = [PAPER.warm, PAPER.pale, PAPER.warm];
  const data = (material: (colour: string) => ReturnType<typeof stock>, parent: Object3D) => tones.map((colour) => {
    const made = part(slabShape(1.4, 0.62, STACK.high - 0.008, 0.05), material(colour), parent);
    made.rotation.order = 'YXZ';
    made.rotation.x = -Math.PI / 2;
    return made;
  });
  const old = new Group();
  group.add(old);
  data(clipped, old).forEach((block, n) => block.position.set(STACK.u, TOP + (n + 0.5) * STACK.high, STACK.w));
  const done = sheet(clipped);
  old.add(done.group);
  done.group.name = 'old answer';
  // The line up the front of the data goes down with it.
  part(new BoxGeometry(0.24, 3 * STACK.high, 0.03), clipped(PAPER.orange), old, 0, TOP + 1.5 * STACK.high, front + 0.015);
  stand(done, { u: STACK.u, w: STACK.w, y: ANSWER.y, turn: 0, back: ANSWER.back, roll: 0, tick: [1, 1] }, TOP);

  const next = sheet(stock);
  next.group.name = 'answer';
  group.add(next.group);
  const records = data(stock, group);
  // The same records on their way, still the size of a card.
  const flying = RECORDS.map((colour) => {
    const made = record(colour, group);
    made.rotation.order = 'YXZ';
    return made;
  });
  const beside = footing(group, 1.4, 0.62, 0.05, 0.35, 0.14);

  // The crew, on the platform, each on a soft shadow.
  const crew = { finder: agent('finder'), writer: agent('writer'), checker: agent('checker') };
  for (const member of Object.values(crew)) {
    member.group.position.y = TOP;
    group.add(member.group);
  }
  // The next records rise into the tray through the platform.
  crew.finder.records.forEach((made) => made.traverse((part_) => {
    if (part_ instanceof Mesh) part_.material = clipped(`#${(part_.material as ReturnType<typeof stock>).color.getHexString()}`);
  }));
  const feet = {
    finder: footing(group, 1.3, 0.96, 0.06, 0.35, 0.14),
    writer: footing(group, 1.56, 0.96, 0.14, 0.35, 0.14),
    checker: footing(group, 1.1, 1.1, 0.55, 0.35, 0.14),
  };

  function set(at: Pose) {
    for (const name of ['finder', 'writer', 'checker'] as const) {
      const state = at[name];
      crew[name].set(state);
      feet[name].position.set(state.u, TOP + 0.004, state.w);
      feet[name].rotation.y = 'body' in state ? state.body * RAD : 0;
    }
    // The writer's lift is its own; the platform is under it.
    old.visible = at.old.show;
    old.position.y = -at.old.sink;
    next.group.visible = at.card.show;
    stand(next, at.card, TOP);
    records.forEach((block, n) => {
      const flight = at.records[n]!;
      const landed = flight.show && flight.grow === 1;
      block.visible = landed;
      block.position.set(flight.u, TOP + flight.y, flight.w);
      const card = flying[n]!;
      card.visible = flight.show && !landed;
      card.position.set(flight.u, TOP + flight.y, flight.w);
      card.rotation.set(flight.tip * RAD, flight.turn * RAD, 0);
      // A card's height becomes the block's depth, and its depth the block's height.
      card.scale.set(1 + (1.4 / 0.9 - 1) * flight.grow, 1 + (0.62 / 0.66 - 1) * flight.grow, 1 + ((STACK.high - 0.008) / 0.07 - 1) * flight.grow);
      const home = crew.finder.records[n]!;
      home.visible = n >= at.tray.gone;
      home.position.y = trayed(n).y - at.tray.under;
    });
    const first = at.records[0]!;
    const sunk = at.old.show ? Math.max(0, 1 - at.old.sink / 0.5) : 0;
    beside.visible = first.show ? first.grow === 1 : sunk > 0;
    // The old stack's shadow fades as it sinks.
    beside.material.uniforms.strength!.value = first.show ? 0.35 : 0.35 * sunk;
    beside.position.set(first.show ? first.u : STACK.u, TOP + 0.003, first.show ? first.w : STACK.w);
    const long = (edge - front) * at.line.top;
    across.visible = long > 0.001;
    across.scale.z = Math.max(0.001, long);
    across.position.z = edge - long / 2 + 0.012;
    const high = 3 * STACK.high * at.line.front;
    upward.visible = high > 0.001 && !at.old.show;
    upward.scale.y = Math.max(0.001, high);
    upward.position.y = TOP + high / 2;
  }
  set(pose(0));
  return { group, set, crew };
}
