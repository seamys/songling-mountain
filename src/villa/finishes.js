import * as T from 'three';
import { walls, furniture } from './house.js';
import { stream } from '../core/generation.js';

// Keep grain anchored to each board before the room is merged. The walnut
// photograph runs along U. A new cut through the log starts at each joint.
export function boardUV(uv, point, axis, u, v) {
  const along = point.getComponent(axis);
  const across = point.x + point.y + point.z - along;
  uv.push(u + 0.386 * along, v + 0.618 * across);
}

export function finishTimber(material, texture) {
  material.bumpMap = texture;
  material.bumpScale = 0.23;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      // Linear samples from the sRGB photograph. Dark pores absorb the oil
      // while the harder latewood takes a slightly brighter polish.
      vec3 grain = texture2D(bumpMap,vBumpMapUv).rgb;
      float fibre = clamp(dot(grain,vec3(2.98,1.75,.62))-.49,-.36,.47);
      diffuseColor.rgb *= vec3(.725,.771,.808) + fibre * vec3(.91,1.,1.07);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor-.41*fibre,.36,.87);`
      );
  };
}

const floorSpanX = 32,
  floorSpanZ = 18,
  floorLeft = -27,
  floorFront = -5,
  samples = 32;

// The static floor receives ambient shadow even when a table or wall is
// outside the camera's view. Reuse the same field for rugs and planks.
// Texel centres sample 32 positions per metre, using one byte per sample.
export function floorMap() {
  const width = floorSpanX * samples,
    height = floorSpanZ * samples;
  const bytes = new Uint8Array(width * height).fill(255);
  function block([x0, x1, z0, z1], radius, strength) {
    const left = (x0 - floorLeft) * samples - 0.5,
      right = (x1 - floorLeft) * samples - 0.5;
    const low = (z0 - floorFront) * samples - 0.5,
      high = (z1 - floorFront) * samples - 0.5;
    const r = radius * samples;
    for (let y = Math.max(0, Math.ceil(low - r)); y <= Math.min(height - 1, high + r); y++) {
      const dy = Math.max(0, low - y, y - high) / r;
      for (let x = Math.max(0, Math.ceil(left - r)); x <= Math.min(width - 1, right + r); x++) {
        const dx = Math.max(0, left - x, x - right) / r;
        const t = Math.max(0, 1 - dx * dx - dy * dy);
        const k = y * width + x;
        bytes[k] = Math.min(bytes[k], Math.round(255 * (1 - strength * t * t * t)));
      }
    }
  }
  for (const bounds of walls) block(bounds, 0.48, 0.52);
  for (const [a, b, c, d] of furniture) {
    // Leave a penumbra under open chairs and across broad tabletops.
    const x = Math.min(0.19, (b - a) * 0.33),
      z = Math.min(0.19, (d - c) * 0.33);
    block([a + x, b - x, c + z, d - z], 0.63, 0.38);
  }
  const texture = new T.DataTexture(bytes, width, height, T.RedFormat);
  texture.channel = 1;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  function foot(x, z, w, d) {
    block([x - w / 2, x + w / 2, z - d / 2, z + d / 2], 0.115, 0.73);
  }
  return { texture, foot };
}

export function floorUV(geometry) {
  const p = geometry.attributes.position;
  const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, (p.getX(i) - floorLeft) / floorSpanX, (p.getZ(i) - floorFront) / floorSpanZ);
  geometry.setAttribute('uv1', uv);
}

// One packed, mip-filtered sample replaces the unfiltered sine hash that
// used to sparkle across upholstery in motion. R is warp and weft, G is hide.
export function fabricTile() {
  const n = 256,
    pixels = new Uint8Array(n * n * 2);
  const random = stream('trim', 3, 9);
  const thread = Float32Array.from({ length: n }, () => random() - 0.5);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 2 * (x + n * y);
      const rib = (x + y) % 4 < 2 ? 1 : -1;
      const fleck = random() - 0.5;
      const slub = thread[x] + thread[(y + 77) % n];
      pixels[i] = 128 + 34 * rib + 46 * slub + 78 * fleck;
      pixels[i + 1] =
        128 + 106 * fleck + 47 * thread[(x + (y >> 1)) % n] + 31 * thread[(y - (x >> 2) + n) % n];
    }
  const texture = new T.DataTexture(pixels, n, n, T.RGFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 2;
  texture.needsUpdate = true;
  return texture;
}

export function upholstery(material, tile, leather = false) {
  material.map = tile;
  material.customProgramCacheKey = () => (leather ? 'patina' : 'weave');
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <map_fragment>',
        `vec2 nap=texture2D(map,vMapUv).rg-.5;
       float variation=${leather ? 'nap.g*.86' : 'nap.r*1.04'};
       diffuseColor.rgb*=1.+variation;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.55*variation,.32,1.);`
      );
  };
  return material;
}
