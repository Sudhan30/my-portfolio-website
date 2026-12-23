// Builds a paper object's meshes and plays its action.
import { CylinderGeometry, ExtrudeGeometry, Group, Mesh, Shape, type BufferGeometry } from 'three';
import { corners, framePoints } from '../stage/formation.ts';
import { PAPER, paper } from '../stage/paper.ts';
import { length, poseAt, sizeOf, visible, type Ink, type Mark, type PaperObject, type Piece } from '../objects/types.ts';

type Vec = [number, number, number];
const MARK = 0.028;

// Geometry and materials are shared between pieces and between objects.
const shapes = new Map<string, BufferGeometry>();
const inks = new Map<string, ReturnType<typeof paper>>();
const stock = (ink: Ink, even: boolean) => {
  const key = `${ink} ${even}`;
  return inks.get(key) ?? inks.set(key, paper({ colour: ink === 'navy' ? NAVY : PAPER[ink], even })).get(key)!;
};
/** The eyes' plate and the magnifier's navy, for the few room marks in it. */
const NAVY = '#18335c';

function outline(w: number, h: number, radius: Piece['radius'], shaped: Piece['shape'] | Mark['shape'], tail?: Piece['tail']) {
  const x = w / 2, y = h / 2;
  if (shaped === 'roof') return new Shape().moveTo(-x, -y).lineTo(x, -y).lineTo(0, y).closePath();
  if (shaped === 'wedge') return new Shape().moveTo(-x, y).lineTo(x, y).lineTo(-x * 0.8, -y).closePath();
  const most = Math.min(x, y);
  const [tl, tr, br, bl] = (Array.isArray(radius) ? radius : Array(4).fill(radius ?? 0.06)).map((r: number) => Math.min(r, most));
  const shape = new Shape().moveTo(-x + bl!, -y);
  if (tail) {
    const [at, wide, drop] = tail;
    shape.lineTo(at - wide / 2, -y).lineTo(at - wide * 0.4, -y - drop).lineTo(at + wide / 2, -y);
  }
  return shape.lineTo(x - br!, -y).quadraticCurveTo(x, -y, x, -y + br!)
    .lineTo(x, y - tr!).quadraticCurveTo(x, y, x - tr!, y)
    .lineTo(-x + tl!, y).quadraticCurveTo(-x, y, -x, y - tl!)
    .lineTo(-x, -y + bl!).quadraticCurveTo(-x, -y, -x + bl!, -y);
}

/** A hand with its thumb down: the cuff and the hand. */
function thumb(w: number, h: number) {
  const at = (u: number, v: number) => [u * w, -v * h] as const;
  const cuff = new Shape().moveTo(...at(-0.5, -0.45)).lineTo(...at(-0.3, -0.45)).lineTo(...at(-0.3, 0.08)).lineTo(...at(-0.5, 0.08)).closePath();
  const hand = new Shape().moveTo(...at(-0.21, -0.45)).lineTo(...at(0.3, -0.45))
    .quadraticCurveTo(...at(0.43, -0.45), ...at(0.44, -0.3)).lineTo(...at(0.5, 0))
    .quadraticCurveTo(...at(0.53, 0.11), ...at(0.37, 0.11)).lineTo(...at(0.12, 0.11)).lineTo(...at(0.18, 0.36))
    .quadraticCurveTo(...at(0.19, 0.53), ...at(0.03, 0.5)).quadraticCurveTo(...at(-0.05, 0.48), ...at(-0.08, 0.34))
    .lineTo(...at(-0.21, 0.07)).closePath();
  return [cuff, hand];
}

function geometry(size: Vec, radius: Piece['radius'], shape: Piece['shape'] | Mark['shape'] = 'slab', tail?: Piece['tail']) {
  const key = `${shape} ${size} ${radius} ${tail}`;
  const known = shapes.get(key);
  if (known) return known;
  const [w, h, d] = size;
  let made: BufferGeometry;
  if (shape === 'drum') made = new CylinderGeometry(w / 2, w / 2, d, 28).rotateX(Math.PI / 2);
  else {
    const bevel = Math.min(0.035, Math.min(w, h, d) * 0.3);
    made = new ExtrudeGeometry(shape === 'thumb' ? thumb(w, h) : outline(w, h, radius, shape, tail), {
      depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel,
      bevelThickness: bevel, bevelSegments: 2, curveSegments: 10,
    }).translate(0, 0, -(d - bevel * 2) / 2);
  }
  shapes.set(key, made);
  return made;
}

function glued(piece: Piece, mark: Mark, even: boolean) {
  const mesh = new Mesh(geometry([mark.w, mark.h, MARK], mark.radius ?? (mark.round ? Math.min(mark.w, mark.h) : Math.min(mark.w, mark.h) * 0.35), mark.shape), stock(mark.ink, even));
  mesh.position.set(mark.x, mark.y, (mark.back ? -1 : 1) * (piece.size[2] / 2 + MARK / 2 - 0.004 + (mark.over ? MARK : 0)));
  mesh.rotation.z = mark.rz ?? 0;
  mesh.receiveShadow = true;
  return mesh;
}

/** Room left around an object, so that it and its shadow stay clear of the edge. */
const MARGIN = 1.2;
const SHADOW = 0.45;

/** The camera that holds what the object shows at each of these seconds, in a frame of the given shape. */
export function framing(object: PaperObject, aspect: number, ...seconds: number[]) {
  const c = Math.cos(object.turn), s = Math.sin(object.turn);
  const turned = ([x, y, z]: Vec): Vec => [x * c + z * s, y, z * c - x * s];
  const points = seconds.flatMap((at) => object.pieces.filter((piece) => visible(piece, at)).flatMap((piece) => {
    const pose = poseAt(object, piece, at);
    const [x, , z] = turned([pose.x, 0, pose.z]);
    // Room for the shadow, on both sides so that the object stays centred.
    const edges = corners(pose, sizeOf(piece)).map(turned);
    const under = object.foot ? edges.map(([u, , w]): Vec => [u, -object.foot!, w]) : [];
    return [...edges, ...under, [x - SHADOW, 0, z] as Vec, [x + SHADOW, 0, z] as Vec];
  }));
  return framePoints(points, object.margin ?? MARGIN, aspect);
}

export function build(object: PaperObject, { even = false } = {}) {
  const group = new Group();
  group.rotation.y = object.turn;
  const meshes = object.pieces.map((piece) => {
    const mesh = new Mesh(geometry(piece.size, piece.radius, piece.shape, piece.tail), stock(piece.ink, even));
    mesh.name = piece.id;
    mesh.rotation.order = 'YXZ';
    mesh.castShadow = mesh.receiveShadow = true;
    for (const mark of piece.marks ?? []) mesh.add(glued(piece, mark, even));
    group.add(mesh);
    return mesh;
  });
  // How far each light part is raised off its place, under a pointer.
  const lifts = object.pieces.map(() => 0);
  let now = 0;
  const set = (seconds: number) => {
    now = seconds;
    object.pieces.forEach((piece, i) => {
      const pose = poseAt(object, piece, seconds);
      meshes[i]!.visible = visible(piece, seconds);
      meshes[i]!.position.set(pose.x, pose.y + lifts[i]!, pose.z);
      meshes[i]!.rotation.set(pose.rx, pose.ry, pose.rz);
    });
  };
  /** Ease what is under the pointer up, and the rest down. True while any is moving. */
  const lift = (index: number, dt: number) => {
    let moving = false;
    const part = object.pieces[index]?.part;
    lifts.forEach((from, i) => {
      const piece = object.pieces[i]!;
      const to = part ? (piece.part === part ? 0.18 : 0) : i === index && piece.light ? 0.18 : 0;
      if (from === to) return;
      lifts[i] = Math.abs(to - from) < 0.002 ? to : from + (to - from) * (1 - Math.exp(-12 * dt));
      moving = true;
    });
    if (moving) set(now);
    return moving;
  };
  set(0);
  /** The names of the pieces now raised. */
  const raised = () => object.pieces.filter((_, i) => lifts[i]! > 0.01).map((piece) => piece.id);
  return { group, meshes, set, lift, raised, seconds: length(object), pieces: meshes.length };
}
