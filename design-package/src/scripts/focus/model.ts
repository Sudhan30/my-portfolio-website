// Builds a paper object's meshes and plays its action.
import { CylinderGeometry, ExtrudeGeometry, Group, Mesh, Shape, type BufferGeometry } from 'three';
import { corners, framePoints } from '../stage/formation.ts';
import { PAPER, paper } from '../stage/paper.ts';
import { length, poseAt, poseOf, sizeOf, type Ink, type Mark, type PaperObject, type Piece } from '../objects/types.ts';

type Vec = [number, number, number];
const MARK = 0.028;

// Geometry and materials are shared between pieces and between objects.
const shapes = new Map<string, BufferGeometry>();
const inks = new Map<Ink, ReturnType<typeof paper>>();
const stock = (ink: Ink) => inks.get(ink) ?? inks.set(ink, paper({ colour: PAPER[ink] })).get(ink)!;

function outline(w: number, h: number, radius: Piece['radius'], wedge: boolean) {
  const x = w / 2, y = h / 2;
  if (wedge) return new Shape().moveTo(-x, y).lineTo(x, y).lineTo(-x * 0.8, -y).closePath();
  const most = Math.min(x, y);
  const [tl, tr, br, bl] = (Array.isArray(radius) ? radius : Array(4).fill(radius ?? 0.06)).map((r: number) => Math.min(r, most));
  return new Shape()
    .moveTo(-x + bl!, -y).lineTo(x - br!, -y).quadraticCurveTo(x, -y, x, -y + br!)
    .lineTo(x, y - tr!).quadraticCurveTo(x, y, x - tr!, y)
    .lineTo(-x + tl!, y).quadraticCurveTo(-x, y, -x, y - tl!)
    .lineTo(-x, -y + bl!).quadraticCurveTo(-x, -y, -x + bl!, -y);
}

function geometry(size: Vec, radius: Piece['radius'], shape: Piece['shape'] = 'slab') {
  const key = `${shape} ${size} ${radius}`;
  const known = shapes.get(key);
  if (known) return known;
  const [w, h, d] = size;
  let made: BufferGeometry;
  if (shape === 'drum') made = new CylinderGeometry(w / 2, w / 2, d, 28).rotateX(Math.PI / 2);
  else {
    const bevel = Math.min(0.035, Math.min(w, h, d) * 0.3);
    made = new ExtrudeGeometry(outline(w, h, radius, shape === 'wedge'), {
      depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel,
      bevelThickness: bevel, bevelSegments: 2, curveSegments: 10,
    }).translate(0, 0, -(d - bevel * 2) / 2);
  }
  shapes.set(key, made);
  return made;
}

function glued(piece: Piece, mark: Mark) {
  const mesh = new Mesh(geometry([mark.w, mark.h, MARK], mark.radius ?? (mark.round ? Math.min(mark.w, mark.h) : Math.min(mark.w, mark.h) * 0.35)), stock(mark.ink));
  mesh.position.set(mark.x, mark.y, (mark.back ? -1 : 1) * (piece.size[2] / 2 + MARK / 2 - 0.004));
  mesh.rotation.z = mark.rz ?? 0;
  mesh.receiveShadow = true;
  return mesh;
}

/** Which poses the camera has to hold: before the action, after it, or all the way through. */
export type Moment = 'rest' | 'done' | 'playing';

export function framing(object: PaperObject, aspect: number, moment: Moment) {
  const c = Math.cos(object.turn), s = Math.sin(object.turn);
  const keys = (piece: Piece) => moment === 'rest' ? [piece.keys[0]!] : moment === 'done' ? [piece.keys.at(-1)!] : piece.keys;
  const points = object.pieces.flatMap((piece) => keys(piece).flatMap((key) =>
    [...corners(poseOf(key), sizeOf(piece)), [key.x, 0, key.z] as Vec]))
    .map(([x, y, z]): Vec => [x * c + z * s, y, z * c - x * s]);
  return framePoints(points, 1.06, aspect);
}

export function build(object: PaperObject) {
  const group = new Group();
  group.rotation.y = object.turn;
  const meshes = object.pieces.map((piece) => {
    const mesh = new Mesh(geometry(piece.size, piece.radius, piece.shape), stock(piece.ink));
    mesh.name = piece.id;
    mesh.rotation.order = 'YXZ';
    mesh.castShadow = mesh.receiveShadow = true;
    for (const mark of piece.marks ?? []) mesh.add(glued(piece, mark));
    group.add(mesh);
    return mesh;
  });
  const set = (seconds: number) => object.pieces.forEach((piece, i) => {
    const pose = poseAt(object, piece, seconds);
    meshes[i]!.position.set(pose.x, pose.y, pose.z);
    meshes[i]!.rotation.set(pose.rx, pose.ry, pose.rz);
  });
  set(0);
  return { group, set, seconds: length(object), pieces: meshes.length };
}
