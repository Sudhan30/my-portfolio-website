// The three paper agents: one head, three bodies. Right is +x and forward is +z
// in the parent's space; turn that parent by the camera's azimuth and a turn of
// 0 faces the reader. Angles are in degrees: plus is right, up, toward the reader.
import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Shape, TorusGeometry, Vector3,
  type BufferGeometry, type Material, type Object3D,
} from 'three';
import { PAPER, paper } from '../stage/paper.ts';
import { SLOT, trayed } from './argument.ts';

export const NAVY = '#18335c';
const PLATE = '#0c2e61';
export const RAD = Math.PI / 180;
/** How far the reader looks down on the hero, which its magnifier faces. */
export const HERO_ELEVATION = 0.44;

export type Kind = 'finder' | 'writer' | 'checker';

export interface AgentPose {
  u: number; w: number;
  /** The turn of the body, and its lean to the right and toward the reader. */
  body: number; lean: number; forward: number;
  /** The turn of the head (from the reader, not from the body), chin and tilt. */
  head: number; chin: number; tilt: number;
  eyes: [number, number];
  eyeHeight: number;
  /** How far the head has moved up on its neck. */
  neck: number;
  /** How far the next sheet shows from the writer's slot. */
  sheet: number;
  /** The checker's magnifier: right, forward and up of the middle of its ring. */
  ring: [number, number, number];
  /** Which way the ring faces: its turn, and how far it leans back. */
  glass: [number, number];
}

const still = { body: 0, lean: 0, forward: 0, head: 0, chin: 0, tilt: 0, eyeHeight: 1, neck: 0, sheet: 0, ring: [0.44, 1.72, 0.94], glass: [0, HERO_ELEVATION / RAD] } as const;

/** The hero's resting pose, which is also what a pose leaves unsaid. */
export const REST: Record<Kind, AgentPose> = {
  finder: { ...still, ring: [...still.ring], glass: [...still.glass], u: -1.8, w: 0.3, body: 26, head: 24, chin: 8, tilt: 4, eyes: [-0.15, 0] },
  writer: { ...still, ring: [...still.ring], glass: [...still.glass], u: -0.34, w: -0.95, body: 12, lean: 3, head: 28, chin: 6, eyes: [0.15, 0], eyeHeight: 0.75, sheet: 0.1 },
  checker: { ...still, ring: [...still.ring], glass: [...still.glass], u: 1.62, w: -0.05, lean: -9, forward: 5, head: -26, chin: -10, eyes: [-0.14, -0.08] },
};

const stocks = new Map<string, ReturnType<typeof paper>>();
/** The paper a colour is cut from. */
export const stock = (colour: string) => stocks.get(colour) ?? stocks.set(colour, paper({ colour, even: true })).get(colour)!;
/** Long enough for the round end to vanish inside the checker's stem. */
const HANDLE = 1.7;
const bright = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, emissive: '#ffffff', emissiveIntensity: 0.3 });

export function part(geometry: BufferGeometry, colour: string | Material, parent: Object3D, x = 0, y = 0, z = 0) {
  const made = new Mesh(geometry, typeof colour === 'string' ? stock(colour) : colour);
  made.position.set(x, y, z);
  made.castShadow = made.receiveShadow = true;
  parent.add(made);
  return made;
}

const shapes = new Map<string, BufferGeometry>();
const cached = (key: string, make: () => BufferGeometry) => shapes.get(key) ?? shapes.set(key, make()).get(key)!;

/** A thick rounded sheet facing +z, centred. */
export function slabShape(w: number, h: number, d: number, radius: number) {
  return cached(`slab ${w} ${h} ${d} ${radius}`, () => {
    const x = w / 2, y = h / 2, r = Math.min(radius, x, y);
    const outline = new Shape().moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r)
      .lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r)
      .lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
    const bevel = Math.min(0.045, Math.min(w, h, d) * 0.3);
    return new ExtrudeGeometry(outline, {
      depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel,
      bevelThickness: bevel, bevelSegments: 3, curveSegments: 12,
    }).translate(0, 0, -(d - bevel * 2) / 2);
  });
}

export const slab = (w: number, h: number, d: number, radius: number, colour: string | Material, parent: Object3D, x = 0, y = 0, z = 0) =>
  part(slabShape(w, h, d, radius), colour, parent, x, y, z);

export const rod = (across: number, long: number, colour: string, parent: Object3D, x = 0, y = 0, z = 0) =>
  part(cached(`rod ${across} ${long}`, () => new CylinderGeometry(across / 2, across / 2, long, 48)), colour, parent, x, y, z);

/** A thin cut out on the front of something `depth` deep. */
export const mark = (parent: Object3D, depth: number, x: number, y: number, w: number, h: number, colour: string, over = 0) =>
  slab(w, h, 0.03, Math.min(w, h) * 0.35, colour, parent, x, y, depth / 2 + 0.01 + over * 0.03);

/** The head all three share, turning about its own middle. */
function makeHead(parent: Object3D) {
  const head = new Group();
  head.rotation.order = 'YXZ';
  parent.add(head);
  slab(1.32, 0.9, 0.7, 0.2, PAPER.blue, head);
  slab(1.06, 0.6, 0.04, 0.13, PLATE, head, 0, 0, 0.352);
  const eyes = [-0.17, 0.17].map((side) => {
    const eye = slab(0.12, 0.33, 0.03, 0.055, bright, head, side, 0.03, 0.385);
    eye.castShadow = eye.receiveShadow = false;
    eye.name = 'eye';
    return eye;
  });
  return { head, eyes };
}

const HEAD = 1.91;
/** Where each body tips from, above its feet. The finder does not. */
const PIVOT: Record<Kind, number> = { finder: 0, writer: 0, checker: 0.16 };
const HOLE = 1.1;

/** A record of the finder's: a small card with one line. */
export function record(colour: string, on: Object3D) {
  const made = new Group();
  on.add(made);
  slab(0.9, 0.66, 0.07, 0.06, colour, made);
  mark(made, 0.07, -0.08, 0.18, 0.56, 0.08, PAPER.blue);
  return made;
}
export const RECORDS = [PAPER.warm, PAPER.pale, PAPER.warm] as const;

function finderBody(on: Object3D) {
  slab(1.3, 0.96, 0.1, 0.05, PAPER.blue, on, 0, 0.05, 0).rotation.x = -Math.PI / 2;
  for (const z of [-0.435, 0.435]) slab(1.3, 0.34, 0.09, 0.04, PAPER.blue, on, 0, 0.17, z);
  for (const x of [-0.605, 0.605]) slab(0.78, 0.34, 0.09, 0.02, PAPER.blue, on, x, 0.17, 0).rotation.y = Math.PI / 2;
  rod(0.18, HEAD - 0.4, PAPER.mist, on, 0, (HEAD - 0.4) / 2 + 0.05, -0.34);
  return RECORDS.map((colour, n) => {
    const made = record(colour, on), { y, z } = trayed(n);
    made.position.set(0, y, z);
    return made;
  });
}

function writerBody(on: Object3D) {
  const box = slab(1.56, 1.26, 0.96, 0.14, PAPER.pale, on, 0, 0.63, 0);
  mark(on, 0.96, 0, SLOT.y, 1.36, 0.12, NAVY);
  rod(0.36, 0.24, PAPER.mist, on, 0, 1.36, 0);
  const sheet = part(cached('sheet', () => new BoxGeometry(1.26, 0.04, 1)), PAPER.warm, on, 0, SLOT.y, 0);
  return { box, sheet };
}

export interface Agent {
  group: Group;
  /** The finder's records, the front one first. */
  records: Group[];
  set(pose: Partial<AgentPose> & { u: number; w: number }): void;
}

export function agent(kind: Kind): Agent {
  const group = new Group();
  const lean = new Group();
  const turn = new Group();
  group.add(lean);
  lean.add(turn);

  let sheet: Mesh | undefined;
  /** The points of the writer's box that may come to rest on the ground. */
  const base: Vector3[] = [];
  let ring: Mesh | undefined, handle: Mesh | undefined;
  let records: Group[] = [];
  if (kind === 'finder') records = finderBody(turn);
  else if (kind === 'writer') {
    const made = writerBody(turn);
    sheet = made.sheet;
    made.box.name = 'writer box';
    const at = made.box.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const point = new Vector3().fromBufferAttribute(at, i).add(made.box.position);
      if (point.y < 0.16) base.push(point);
    }
  } else {
    rod(1.1, 0.16, PAPER.blue, group, 0, 0.08, 0).name = 'checker foot';
    // The stem starts inside the foot, so that no gap opens as it bends.
    rod(0.24, 1.42, PAPER.mist, turn, 0, 0.16 + 0.59, 0).name = 'checker stem';
    ring = part(cached('ring', () => new TorusGeometry(0.41, 0.07, 20, 72)), NAVY, group);
    ring.rotation.order = 'YXZ';
    ring.name = 'ring';
    handle = rod(0.15, HANDLE, NAVY, group);
    handle.name = 'handle';
  }
  const { head, eyes } = makeHead(turn);
  head.name = `${kind} head`;
  // The finder's head sits on its stem, behind the tray.
  if (kind === 'finder') head.position.z = -0.34;
  lean.position.y = PIVOT[kind];
  turn.position.y = -PIVOT[kind];

  const up = new Vector3(0, 1, 0), joint = new Vector3(), centre = new Vector3(), grip = new Vector3(), along = new Vector3(), facing = new Vector3();

  return {
    group,
    records,
    set(given) {
      const pose: AgentPose = { ...REST[kind], ...given };
      group.position.x = pose.u;
      group.position.z = pose.w;
      lean.rotation.set(pose.forward * RAD, 0, -pose.lean * RAD);
      turn.rotation.y = pose.body * RAD;
      lean.position.y = PIVOT[kind];
      if (base.length) {
        // Lift the block until its lowest point touches the ground again.
        let low = Infinity;
        for (const point of base) low = Math.min(low, along.copy(point).applyEuler(turn.rotation).applyEuler(lean.rotation).y);
        lean.position.y = -low;
      }
      head.position.y = HEAD + pose.neck;
      head.rotation.set(-pose.chin * RAD, (pose.head - pose.body) * RAD, -pose.tilt * RAD);
      eyes.forEach((eye, i) => {
        eye.position.set((i ? 0.17 : -0.17) + pose.eyes[0], 0.03 + pose.eyes[1], 0.385);
        eye.scale.y = pose.eyeHeight;
      });
      if (sheet) {
        sheet.visible = pose.sheet > 0.001;
        sheet.scale.z = Math.max(0.001, pose.sheet);
        sheet.position.z = SLOT.z + pose.sheet / 2;
      }
      if (ring && handle) {
        const [u, w, high] = pose.ring;
        centre.set(u - pose.u, high, w - pose.w);
        ring.position.copy(centre);
        ring.rotation.set(-pose.glass[1] * RAD, pose.glass[0] * RAD, 0);
        // The handle runs from the rim towards its joint on the stem.
        joint.set(0, HOLE - PIVOT[kind], 0).applyEuler(lean.rotation);
        joint.y += PIVOT[kind];
        facing.set(0, 0, 1).applyEuler(ring.rotation);
        along.copy(joint).sub(centre);
        along.addScaledVector(facing, -along.dot(facing)).normalize();
        grip.copy(centre).addScaledVector(along, 0.43);
        along.copy(joint).sub(grip).normalize();
        handle.position.copy(grip).addScaledVector(along, HANDLE / 2);
        handle.quaternion.setFromUnitVectors(up, along);
      }
    },
  };
}
