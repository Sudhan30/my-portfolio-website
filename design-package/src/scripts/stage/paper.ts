// The paper stock every object is cut from: one palette, one grain.
import { MeshStandardMaterial, type Texture } from 'three';

export const PAPER = { blue: '#204fc7', pale: '#b4c8f6', warm: '#f4eee2', mist: '#d3dcea', orange: '#f5873f' } as const;
export type Tone = keyof typeof PAPER;

/**
 * A matte sheet with grain. With `atlas`, an instanced material also prints ink
 * from the tile named by each instance. With `even`, the grain is as dense one
 * way as the other on every face, round ones too.
 */
export function paper(options: { colour?: string | number; atlas?: { map: Texture; cols: number; rows: number }; even?: boolean } = {}) {
  const { atlas, even } = options;
  const material = new MeshStandardMaterial({ roughness: 0.82, metalness: 0, map: atlas?.map ?? null, color: options.colour ?? 0xffffff });
  material.onBeforeCompile = (shader) => {
    const print = atlas
      ? `#include <uv_vertex>
        vMapUv = (vMapUv + vec2(mod(tile, ${atlas.cols}.0), ${atlas.rows - 1}.0 - floor(tile / ${atlas.cols}.0))) / vec2(${atlas.cols}.0, ${atlas.rows}.0);
        if (normal.z < 0.5) vMapUv = vec2(0.001);`
      : '#include <uv_vertex>';
    shader.vertexShader = `${atlas ? 'attribute float tile;\n' : ''}varying vec3 vStock;\nvarying float vTone;\nvarying float vUpright;\n${even ? 'varying vec3 vFacing;\n' : ''}${shader.vertexShader}`
      .replace('#include <uv_vertex>', `${print}
        vStock = position;
        ${even ? 'vFacing = normal;' : ''}
        #ifdef USE_INSTANCING
          vTone = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
          vUpright = 1.0 - abs(normalize(mat3(modelMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0)).y);
        #else
          vTone = 0.5;
          vUpright = 1.0 - abs(normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)).y);
        #endif`);
    // Grain and a slightly different tone per sheet go under the ink, so the
    // lettering stays crisp. White ink on dark stock, navy elsewhere.
    shader.fragmentShader = `varying vec3 vStock;\nvarying float vTone;\nvarying float vUpright;
      ${even ? 'varying vec3 vFacing;' : ''}
      float speck(vec2 at) { return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 at) {
        vec2 cell = floor(at), part = fract(at);
        part = part * part * (3.0 - 2.0 * part);
        return mix(mix(speck(cell), speck(cell + vec2(1.0, 0.0)), part.x), mix(speck(cell + vec2(0.0, 1.0)), speck(cell + 1.0), part.x), part.y);
      }
      ${shader.fragmentShader}`
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 stockColour = diffuseColor.rgb;
      ${even
        ? `vec3 facing = abs(vFacing);
      vec2 across = facing.z >= max(facing.x, facing.y) ? vStock.xy : facing.x >= facing.y ? vStock.zy + 17.0 : vStock.xz + 31.0;`
        : 'vec2 across = vStock.xy + vStock.z * 7.0;'}
      float tooth = grain(across * 34.0) * 0.6 + grain(across * 85.0) * 0.4;
      diffuseColor.rgb *= 1.0 + (tooth - 0.5) * 0.16 + (vTone - 0.5) * 0.1;
      #ifdef USE_MAP
        vec3 ink = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) < 0.2 ? vec3(0.95) : vec3(0.005, 0.012, 0.04);
        diffuseColor.rgb = mix(diffuseColor.rgb, ink, texture2D(map, vMapUv).r);
      #endif`)
      // Orange stays the site's orange when it stands up, away from the key light.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (stockColour.r > 0.45 && stockColour.b < 0.1) totalEmissiveRadiance += diffuseColor.rgb * 0.3 * vUpright;`);
  };
  material.customProgramCacheKey = () => `${atlas ? 'printed' : 'plain'}${even ? ' even' : ''}`;
  return material;
}
