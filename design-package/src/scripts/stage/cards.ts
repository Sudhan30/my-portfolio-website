// The cast: one instanced paper card per record, eased between formations.
import {
  CanvasTexture, Color, ExtrudeGeometry, InstancedBufferAttribute, InstancedMesh, MeshStandardMaterial,
  Object3D, Quaternion, Raycaster, Shape, Vector2, type Camera, type Group,
} from 'three';
import { CARD, mix, settle, random, type Pose } from './formation.ts';

export interface Face { title?: string; source?: string; lines?: number; call?: boolean }

const COLS = 4;
const ROWS = 4;
/** Longest wait before a card sets off; with the spring this is about 1.1 seconds in all. */
const STAGGER = 0.42;

function slab() {
  const w = CARD.width / 2, h = CARD.height / 2, r = 0.13, bevel = 0.04;
  const shape = new Shape()
    .moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r)
    .lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h)
    .lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r)
    .lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  const geometry = new ExtrudeGeometry(shape, {
    depth: CARD.depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel,
    bevelThickness: bevel, bevelSegments: 3, curveSegments: 6,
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
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, canvas.width, canvas.height);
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
      pen.fillStyle = '#fff';
      const words = face.title.split(' ');
      const rows = [words[0]!, words.slice(1).join(' ')].filter(Boolean);
      const size = face.call ? 132 : 88;
      pen.font = `600 ${size}px Geist, sans-serif`;
      pen.letterSpacing = '-1px';
      rows.forEach((row, n) => {
        const fit = Math.min(1, 560 / pen.measureText(row).width);
        pen.save();
        pen.translate(40, (face.call ? 170 : 98) + n * size);
        pen.scale(fit, 1);
        pen.fillText(row, 0, 0);
        pen.restore();
      });
      if (face.source) {
        pen.fillStyle = '#b4b4b4';
        pen.font = '500 50px Geist, sans-serif';
        pen.fillText(face.source, 40, 352);
      }
    } else {
      bar(44, 58, 230, '#737373');
      for (let n = 0; n < (face.lines ?? 2); n++) bar(44, 140 + n * 58, 520 - ((n * 137) % 240), '#404040');
    }
    pen.restore();
  });
  const texture = new CanvasTexture(canvas);
  return texture;
}

export function createCards(group: Group, faces: readonly Face[], colours: readonly string[], first: readonly Pose[], options: {
  tile: number; anisotropy: number; still: boolean;
}) {
  const count = colours.length;
  const geometry = slab();
  const tiles = new InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute('tile', tiles);
  const texture = atlas(faces, options.tile);
  texture.anisotropy = options.anisotropy;

  const paper = (printed: boolean) => {
    // The edge of the stock is a shade darker than its faces.
    const material = new MeshStandardMaterial({ roughness: 0.82, metalness: 0, map: printed ? texture : null, color: printed ? 0xffffff : 0xc9cbd3 });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `attribute float tile;\nvarying vec3 vStock;\nvarying float vTone;\nvarying float vUpright;\n${shader.vertexShader}`
        .replace('#include <uv_vertex>', `#include <uv_vertex>
        vStock = position;
        vTone = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
        vUpright = 1.0 - abs(normalize(mat3(modelMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0)).y);
        #ifdef USE_MAP
          vMapUv = (vMapUv + vec2(mod(tile, ${COLS}.0), ${ROWS - 1}.0 - floor(tile / ${COLS}.0))) / vec2(${COLS}.0, ${ROWS}.0);
          if (normal.z < 0.5) vMapUv = vec2(0.001);
        #endif`);
      // Paper grain and a slightly different tone per sheet go under the ink,
      // so the lettering stays crisp. White ink on dark stock, navy elsewhere.
      shader.fragmentShader = `varying vec3 vStock;\nvarying float vTone;\nvarying float vUpright;
        float speck(vec2 at) { return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453); }
        float grain(vec2 at) {
          vec2 cell = floor(at), part = fract(at);
          part = part * part * (3.0 - 2.0 * part);
          return mix(mix(speck(cell), speck(cell + vec2(1.0, 0.0)), part.x), mix(speck(cell + vec2(0.0, 1.0)), speck(cell + 1.0), part.x), part.y);
        }
        ${shader.fragmentShader}`
        .replace('#include <map_fragment>', '')
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 across = vStock.xy + vStock.z * 7.0;
        float tooth = grain(across * 34.0) * 0.6 + grain(across * 85.0) * 0.4;
        diffuseColor.rgb *= 1.0 + (tooth - 0.5) * 0.16 + (vTone - 0.5) * 0.1;
        #ifdef USE_MAP
          vec3 ink = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) < 0.2 ? vec3(0.95) : vec3(0.005, 0.012, 0.04);
          diffuseColor.rgb = mix(diffuseColor.rgb, ink, texture2D(map, vMapUv).r);
        #endif`)
        // Orange stays the site's orange when it stands up, away from the key light.
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vColor.r > 0.6 && vColor.b < 0.12) totalEmissiveRadiance += diffuseColor.rgb * 0.3 * vUpright;`);
    };
    material.customProgramCacheKey = () => (printed ? 'face' : 'edge');
    return material;
  };

  const materials = [paper(true), paper(false)];
  const mesh = new InstancedMesh(geometry, materials, count);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const colour = new Color();
  colours.forEach((hex, i) => mesh.setColorAt(i, colour.set(hex)));
  group.add(mesh);

  const copy = (poses: readonly Pose[]) => poses.map((pose) => ({ ...pose }));
  const shown = copy(first);
  let from = copy(first);
  let to: readonly Pose[] = first;
  let started = -100;
  const next = random(5);
  const delay = Array.from({ length: count }, () => 0);
  const jitter = Array.from({ length: count }, () => next());
  const phase = Array.from({ length: count }, () => next() * Math.PI * 2);
  const lift = new Float32Array(count);
  let hovered = -1;
  const dummy = new Object3D();
  dummy.rotation.order = 'YXZ';
  const facing = new Quaternion();
  const ray = new Raycaster();
  const point = new Vector2();

  return {
    count,
    arrange(target: readonly Pose[], now: number) {
      from = copy(shown);
      to = target;
      started = options.still ? -100 : now;
      // Upper cards leave first and lower cards land first, so piles build and
      // unbuild without cards crossing.
      const high = Math.max(1, ...target.map((pose) => pose.y)), was = Math.max(1, ...from.map((pose) => pose.y));
      target.forEach((pose, i) => {
        delay[i] = STAGGER * (0.6 * (pose.y / high) + 0.25 * (1 - from[i]!.y / was) + 0.15 * jitter[i]!);
      });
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
    /** Returns true while cards are still travelling. `piled` cards slide out rather than rise. */
    update(now: number, dt: number, drift: number, piled: boolean, camera: Camera) {
      let moving = false;
      for (let i = 0; i < count; i++) {
        const p = settle(now - started - delay[i]!);
        const a = from[i]!, b = to[i]!;
        const pose = (shown[i] = mix(a, b, p));
        if (p < 1) moving = true;
        const want = i === hovered ? 1 : 0;
        lift[i] = options.still ? want : lift[i]! + (want - lift[i]!) * (1 - Math.exp(-14 * dt));
        if (Math.abs(want - lift[i]!) > 0.002) moving = true;
        const up = lift[i]!, sway = now * 0.55 + phase[i]!;
        // Lift, travel, land.
        const travel = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        const arc = Math.sin(Math.PI * p) * Math.min(1.8, travel * 0.45);
        const afloat = Math.min(1, Math.max(0, pose.y - 0.4));
        dummy.position.set(pose.x, pose.y + arc + Math.sin(sway) * 0.06 * drift * afloat, pose.z);
        dummy.rotation.set(pose.rx, pose.ry + Math.sin(sway * 0.8) * 0.03 * drift * afloat, pose.rz + Math.sin(sway * 0.6) * 0.012 * drift * afloat);
        if (up > 0.001) {
          if (piled) {
            dummy.position.x += Math.sin(pose.ry) * 0.3 * up;
            dummy.position.z += Math.cos(pose.ry) * 0.3 * up;
            dummy.position.y += 0.06 * up;
          } else {
            dummy.position.y += 0.35 * up;
            dummy.quaternion.slerp(facing.copy(camera.quaternion), 0.55 * up);
          }
        }
        dummy.scale.setScalar(pose.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        tiles.array[i] = pose.tile;
      }
      mesh.instanceMatrix.needsUpdate = tiles.needsUpdate = true;
      return moving;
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
