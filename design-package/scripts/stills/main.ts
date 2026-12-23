// Draws one still on a stage of its own; `?name=` says which.
import '@fontsource/geist/latin-400.css';
import '@fontsource/geist/latin-500.css';
import '@fontsource/geist/latin-600.css';
import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry, CylinderGeometry, Group } from 'three';
import { build, framing } from '../../src/scripts/focus/model.ts';
import { VIEW } from '../../src/scripts/stage/formation.ts';
import { paper } from '../../src/scripts/stage/paper.ts';
import { createStage } from '../../src/scripts/stage/stage.ts';
import { agent } from '../../src/scripts/crew/agents.ts';
import { DURATION, pose, type Pose } from '../../src/scripts/crew/argument.ts';
import { aim, CAMERA, crewSet, HERO_VIEW, light } from '../../src/scripts/crew/set.ts';
import { at, NAVY, type Label } from './kit.ts';
import { scenes, type Scene } from './scenes.ts';

const name = new URLSearchParams(location.search).get('name')!;
const host = document.querySelector<HTMLElement>('#host')!;

function words(label: Label, deep: number) {
  const size = label.size ?? 0.4, tall = 128;
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d')!;
  const font = `600 ${tall}px Geist`;
  pen.font = font;
  canvas.width = Math.ceil(pen.measureText(label.text).width) + 16;
  canvas.height = tall * 1.4;
  pen.font = font;
  pen.fillStyle = label.ink ?? NAVY;
  pen.textBaseline = 'middle';
  pen.fillText(label.text, 8, canvas.height / 2);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const width = (canvas.width / tall) * size;
  const mesh = new Mesh(
    new PlaneGeometry(width, (canvas.height / tall) * size),
    new MeshStandardMaterial({ map, transparent: true, roughness: 0.82, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 }),
  );
  mesh.position.set((label.x ?? 0) + (label.start ? width / 2 : 0), label.y ?? 0, deep / 2 + 0.04);
  return mesh;
}

/** The verifier's glass: a ring held over the clash, and its handle. */
function glass({ u, w, y, radius }: NonNullable<Scene['ring']>) {
  const whole = new Group();
  const place = at(u, w, y);
  whole.position.set(place.x, place.y, place.z);
  whole.rotation.y = place.ry!;
  const flatten = new Group();
  flatten.rotation.x = -Math.PI / 2;
  const ring = new Mesh(new TorusGeometry(radius, 0.1, 20, 64), paper({ colour: NAVY }));
  const handle = new Mesh(new CylinderGeometry(0.16, 0.16, 1.3, 24), paper({ colour: NAVY }));
  const away = -0.95;
  handle.position.set(Math.cos(away) * (radius + 0.7), Math.sin(away) * (radius + 0.7), 0);
  handle.rotation.z = away - Math.PI / 2;
  for (const mesh of [ring, handle]) { mesh.castShadow = true; flatten.add(mesh); }
  whole.add(flatten);
  return whole;
}

/** The resting pose, but all three look at the words under the closing band. */
function closingPose(): Pose {
  const at = pose(DURATION);
  const look = { chin: 2, eyes: [-0.14, 0.01] as [number, number] };
  Object.assign(at.finder, { body: -6, head: -30 }, look);
  Object.assign(at.writer, { u: -0.2, w: -0.95, body: -6, lean: 0, head: -30 }, look);
  Object.assign(at.checker, { lean: -9, forward: 5, head: -32 }, look);
  return at;
}

async function draw() {
  await Promise.all(['500', '600'].map((weight) => document.fonts.load(`${weight} 64px Geist`)));
  const crewed = name.startsWith('crew-') || name === 'closing';
  const stage = createStage({
    host, pixelRatio: 2, shadowSize: crewed ? 1024 : 2048, still: true,
    ...(crewed ? { view: HERO_VIEW, shadow: 'none' as const } : {}),
    update: () => false,
    pointer() {}, click() {}, touched() {}, lost() {},
    shown: () => { document.body.dataset.ready = ''; },
  });
  if (crewed) {
    const crew = crewSet();
    crew.group.rotation.y = HERO_VIEW.azimuth;
    light(stage);
    crew.set(name === 'closing' ? closingPose() : pose(DURATION));
    stage.group.add(crew.group);
    const camera = name === 'closing' ? { target: [0, 0.9, -0.42], distance: 14.09, width: 480, height: 360 } as const
      : name === 'crew-compact' ? CAMERA.compact : CAMERA.wide;
    stage.aimAt(aim(camera as typeof CAMERA.wide, host.clientWidth / host.clientHeight), true);
    return;
  }
  const scene = scenes[name as keyof typeof scenes]();
  const object = { turn: 0, seconds: 1, margin: scene.margin ?? 1.02, pieces: scene.pieces };
  const model = build(object);
  for (const label of scene.labels) {
    const at = scene.pieces.findIndex((piece) => piece.id === label.on);
    model.meshes[at]!.add(words(label, scene.pieces[at]!.size[2]));
  }
  stage.group.add(model.group);
  if (scene.ring) stage.group.add(glass(scene.ring));
  if (scene.writer) {
    const turn = new Group();
    turn.rotation.y = VIEW.azimuth;
    const writer = agent('writer');
    writer.group.scale.setScalar(scene.writer.size);
    writer.set(scene.writer.pose);
    // The box tips about its foot; what it was lifted by grows with it.
    turn.add(writer.group);
    stage.group.add(turn);
  }
  if (scene.camera) {
    const { u, y, w, distance } = scene.camera, c = Math.cos(VIEW.azimuth), s = Math.sin(VIEW.azimuth);
    stage.aimAt({ x: u * c + w * s, y, z: w * c - u * s, distance }, true);
  } else stage.aimAt(framing(object, host.clientWidth / host.clientHeight, 0), true);
}

void draw();
