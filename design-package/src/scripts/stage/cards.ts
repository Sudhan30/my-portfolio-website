// The cast: one instanced paper card per record, eased between formations.
import {
  CanvasTexture, Color, ExtrudeGeometry, InstancedBufferAttribute, InstancedMesh, MeshStandardMaterial,
  Object3D, Raycaster, Shape, SRGBColorSpace, Vector2, type Camera, type Group,
} from 'three';
import { CARD, mix, random, settle, type Pose } from './formation.ts';

export interface Face { title?: string; source?: string; lines?: number; call?: boolean }

const COLS = 4;
const ROWS = 4;
/** Longest wait before a card sets off; with the spring this is about 1.1 seconds in all. */
const STAGGER = 0.34;

function slab() {
  const w = CARD.width / 2, h = CARD.height / 2, r = 0.1, bevel = 0.012;
  const shape = new Shape()
    .moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r)
    .lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h)
    .lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r)
    .lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  const geometry = new ExtrudeGeometry(shape, {
    depth: CARD.depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel,
    bevelThickness: bevel, bevelSegments: 2, curveSegments: 5,
  });
  geometry.translate(0, 0, -(CARD.depth - bevel * 2) / 2);
  // Map the printed faces across the card, not in shape units.
  const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / CARD.width + 0.5, position.getY(i) / CARD.height + 0.5);
  return geometry;
}

function atlas(faces: readonly Face[], tile: number) {
  const width = tile, height = (tile * CARD.height) / CARD.width, unit = tile / 640;
  const canvas = document.createElement('canvas');
  canvas.width = width * COLS;
  canvas.height = height * ROWS;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const grain = random(3);
  for (let i = 0; i < canvas.width * canvas.height * 0.012; i++) {
    pen.fillStyle = grain() < 0.5 ? 'rgba(20,35,70,.035)' : 'rgba(20,35,70,.018)';
    pen.fillRect(grain() * canvas.width, grain() * canvas.height, 2 * unit, 2 * unit);
  }
  faces.forEach((face, i) => {
    pen.save();
    pen.translate((i % COLS) * width, Math.floor(i / COLS) * height);
    pen.scale(unit, unit);
    const bar = (x: number, y: number, long: number, colour: string) => {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.roundRect(x, y, long, 22, 11);
      pen.fill();
    };
    if (face.title) {
      pen.fillStyle = '#0c1a36';
      const words = face.title.split(' ');
      const rows = [words[0]!, words.slice(1).join(' ')].filter(Boolean);
      const size = face.call ? 124 : 82;
      pen.font = `600 ${size}px Geist, sans-serif`;
      pen.letterSpacing = '-1px';
      rows.forEach((row, n) => {
        const fit = Math.min(1, 560 / pen.measureText(row).width);
        pen.save();
        pen.translate(40, (face.call ? 160 : 100) + n * size * 1.04);
        pen.scale(fit, 1);
        pen.fillText(row, 0, 0);
        pen.restore();
      });
      if (face.source) {
        pen.fillStyle = '#46546e';
        pen.font = '500 46px Geist, sans-serif';
        pen.fillText(face.source, 40, 352);
      }
    } else {
      bar(44, 58, 230, '#8d99b0');
      for (let n = 0; n < (face.lines ?? 2); n++) bar(44, 140 + n * 58, 520 - ((n * 137) % 240), '#c9d0dd');
    }
    pen.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function createCards(group: Group, faces: readonly Face[], colours: readonly string[], first: readonly Pose[], options: {
  tile: number; anisotropy: number; still: boolean;
}) {
  const count = colours.length;
  const geometry = slab();
  const tiles = new InstancedBufferAttribute(new Float32Array(count), 1);
  const fades = new InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute('tile', tiles);
  geometry.setAttribute('fade', fades);
  const texture = atlas(faces, options.tile);
  texture.anisotropy = options.anisotropy;

  const paper = (printed: boolean) => {
    const material = new MeshStandardMaterial({ roughness: 0.93, metalness: 0, map: printed ? texture : null, color: printed ? 0xffffff : 0xd9dde6 });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `attribute float tile;\nattribute float fade;\nvarying float vFade;\n${shader.vertexShader}`
        .replace('#include <uv_vertex>', `#include <uv_vertex>
        vFade = fade;
        #ifdef USE_MAP
          vMapUv = (vMapUv + vec2(mod(tile, ${COLS}.0), ${ROWS - 1}.0 - floor(tile / ${COLS}.0))) / vec2(${COLS}.0, ${ROWS}.0);
          if (normal.z < -0.5) vMapUv = vec2(0.001);
        #endif`);
      shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader}`
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.984, 0.984, 0.992), vFade);`);
    };
    material.customProgramCacheKey = () => (printed ? 'face' : 'edge');
    return material;
  };

  const materials = [paper(true), paper(false)];
  const mesh = new InstancedMesh(geometry, materials, count);
  mesh.frustumCulled = false;
  const colour = new Color();
  colours.forEach((hex, i) => mesh.setColorAt(i, colour.set(hex)));
  group.add(mesh);

  const shown: Pose[] = first.map((pose) => ({ ...pose }));
  let from: Pose[] = shown.map((pose) => ({ ...pose }));
  let to: readonly Pose[] = first;
  let started = -100;
  const next = random(5);
  const delay = Array.from({ length: count }, () => next() * STAGGER);
  const phase = Array.from({ length: count }, () => next() * Math.PI * 2);
  const lift = new Float32Array(count);
  let hovered = -1;
  const dummy = new Object3D();
  const ray = new Raycaster();
  const point = new Vector2();

  return {
    count,
    arrange(target: readonly Pose[], now: number) {
      from = shown.map((pose) => ({ ...pose }));
      to = target;
      started = options.still ? -100 : now;
    },
    hover(index: number) {
      if (index === hovered) return false;
      hovered = index;
      return true;
    },
    pick(at: { x: number; y: number }, camera: Camera) {
      ray.setFromCamera(point.set(at.x, at.y), camera);
      mesh.boundingSphere = null;
      return ray.intersectObject(mesh, false)[0]?.instanceId ?? -1;
    },
    /** Reports whether cards are still travelling, and the lowest edge of the group. */
    update(now: number, dt: number, drift: number) {
      let moving = false, low = Infinity;
      for (let i = 0; i < count; i++) {
        const p = settle(now - started - delay[i]!);
        const pose = (shown[i] = mix(from[i]!, to[i]!, p));
        if (p < 1) moving = true;
        const want = i === hovered ? 1 : 0;
        lift[i] = options.still ? want : lift[i]! + (want - lift[i]!) * (1 - Math.exp(-14 * dt));
        if (Math.abs(want - lift[i]!) > 0.002) moving = true;
        const up = lift[i]!, sway = now * 0.55 + phase[i]!;
        dummy.position.set(pose.x, pose.y + Math.sin(sway) * 0.07 * drift, pose.z + up * 0.45);
        // A lifted card turns towards the viewer, undoing the turn of the stage.
        dummy.rotation.set(
          pose.rx * (1 - up * 0.8) - group.rotation.x * up,
          pose.ry * (1 - up * 0.8) - group.rotation.y * up + Math.sin(sway * 0.8) * 0.035 * drift,
          pose.rz * (1 - up * 0.6) + Math.sin(sway * 0.6) * 0.014 * drift,
        );
        dummy.scale.setScalar(pose.scale * (1 + up * 0.05));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        low = Math.min(low, pose.y - (CARD.height * pose.scale) / 2);
        tiles.array[i] = pose.tile;
        fades.array[i] = pose.fade * (1 - up);
      }
      mesh.instanceMatrix.needsUpdate = tiles.needsUpdate = fades.needsUpdate = true;
      return { moving, low };
    },
    dispose() {
      group.remove(mesh);
      mesh.dispose();
      geometry.dispose();
      texture.dispose();
      materials.forEach((material) => material.dispose());
    },
  };
}
