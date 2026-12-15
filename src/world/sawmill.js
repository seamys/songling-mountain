import * as T from 'three';
import { stream } from '../core/generation.js';
import { millX, millY, millZ } from './yard-plan.js';
import { structures } from './structures.js';

const steel = 0x414443,
  oxide = 0x793e2e,
  zinc = 0x777d78,
  concrete = 0x888074,
  black = 0x302d26,
  ochre = 0xd08a2c,
  pale = 0xe1d6b4,
  bark = 0x583622,
  timber = 0x92603c,
  green = 0x43544c;

// Gravel is interrupted by long paired wheel ruts and damp bands in the shaded
// aisles. The terrain is level here, so one feathered surface spans the yard.
function apron(root, texture) {
  const mat = new T.MeshLambertMaterial({ color: 0x968066, alphaTest: 0.5 });
  if (texture)
    mat.onBeforeCompile = (s) => {
      s.uniforms.grit = { value: texture };
      s.fragmentShader =
        'uniform sampler2D grit;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>

 vec2 p=vMill;
 vec3 gr=texture2D(grit,p*.174).rgb;
 vec3 dust=texture2D(grit,mat2(.023,.017,-.017,.023)*p).rgb;
 float strip=min(abs(p.y+22.),abs(p.y-34.));
 float lane=min(strip,abs(abs(p.x)-81.));
 float mark=1.-smoothstep(.18,.52,abs(abs(lane+.21*sin(p.x*.15)+.35*sin(p.y*.6))-1.1));
 float dirt=clamp(.46+dot(gr,vec3(.62))+.54*dust.b+.14*sin(p.x*.07+p.y*.14),.35,1.61);
 float gravel=1.-smoothstep(3.,10.,lane);
 float edge=max(abs(p.x)-93.,abs(p.y)-56.)+dust.g*12.+gr.g*2.;
 if(edge>10.) discard;
 diffuseColor.rgb*=dirt*(.91+.35*gravel-.29*mark);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.094,.093,.038)*dirt,smoothstep(3.,10.,edge));`
        );
      s.vertexShader =
        'varying vec2 vMill;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMill=position.xz;');
      s.fragmentShader = 'varying vec2 vMill;\n' + s.fragmentShader;
    };
  const ground = new T.Mesh(new T.PlaneGeometry(209, 134).rotateX(-Math.PI / 2), mat);
  ground.position.y = 0.038;
  ground.receiveShadow = true;
  root.add(ground);
}

export function sawmill(scene, sample, assets = {}) {
  const rand = stream('sawmill'),
    between = (a, b) => a + (b - a) * rand();
  const { box, beam, pipe, stock, block, root, finish } = structures(
    scene,
    '南坡旧锯木场',
    millX,
    millY,
    millZ,
    assets.granite
  );
  apron(root, assets.granite);
  function slab(x, y, z, w, h, d, col) {
    box(x, y, z, w, h, d, col);
    block(x, y, z, w, h, d);
  }
  // Open gabled halls. The upper glazing is broken into bays with variable
  // soot and paint tones. Every truss leaves the central passage unobstructed.
  function hall(x, z, bays, width, h, wall, roof, open) {
    const length = 8 * bays,
      half = width / 2,
      rise = width * 0.168,
      angle = Math.atan2(rise, half);
    const span = Math.hypot(half, rise);
    const left = x - length / 2,
      right = x + length / 2;
    for (const side of [-1, 1]) {
      const edge = z + half * side;

      box(
        x,
        h + rise * 0.5 + 0.1,
        z + side * half * 0.5,
        length + 2,
        0.19,
        span + 1.8,
        roof,
        false,
        1,
        side * angle
      );
      for (let j = 0; j < 9; j++) {
        const t = (j + 0.5) / 9;
        block(x, h + rise * (1 - t), z + side * t * half, length + 2, rise / 9 + 0.25, half / 9);
      }
      for (let i = 0; i <= length + 2; i++) {
        box(
          left + i - 1,
          h + rise * 0.5 + 0.21,
          z + side * half * 0.5,
          0.056,
          0.084,
          span + 1.8,
          steel,
          true,
          1,
          side * angle
        );
      }
      box(x, h - 0.26, edge + side * 0.79, length + 2, 0.39, 0.22, steel);
      block(x, h - 0.18, edge + side * 0.52, length + 2, 0.63, 1.05);
      pipe(
        [left, h - 0.43, edge + 0.97 * side],
        [right, h - 0.43, edge + 0.97 * side],
        0.19,
        zinc,
        true
      );
      for (let i = 0; i <= bays; i++) {
        const ax = left + i * 8;
        slab(ax, h * 0.5, edge, 0.37, h, 0.43, steel);
        slab(ax, 0.69, edge, 0.91, 1.38, 0.95, concrete);
        box(ax, 2, edge, 0.44, 1.37, 0.49, ochre, true);
        for (let j = 0; j < 3; j++) box(ax, 1.6 + j * 0.4, edge, 0.46, 0.15, 0.51, black, true);
        beam([ax, h - 4, edge], [ax, h - 0.48, edge - 3.1 * side], 0.29, oxide);
        beam([ax, h - 0.3, edge], [ax, h + rise, z], 0.24, oxide);
        if (i === bays) continue;
        const mid = ax + 4;
        const enclosed = !open || (i + (side === 1 ? 0 : 2)) % 4 === 0;
        if (enclosed) {
          if (open) slab(mid, (h - 3) / 2, edge, 7.94, h - 3, 0.18, wall);
          for (let k = 0; k < 19; k++) {
            const xx = ax + 0.216 + k * 0.42;
            box(
              xx,
              (h - 3) * 0.5,
              edge + 0.07 * side,
              0.393,
              h - 3,
              0.23,
              wall,
              true,
              between(0.65, 1.24)
            );
            box(
              xx,
              0.45,
              edge + 0.094 * side,
              0.4,
              between(0.4, 0.86),
              0.26,
              black,
              true,
              between(0.72, 1.32)
            );
          }
        }
        box(mid, h - 2.99, edge, 8, 0.32, 0.41, oxide);
        block(mid, h - 1.5, edge, 8, 3, 0.26);
        for (let k = 0; k < 8; k++) {
          const xx = ax + 0.5 + k;
          box(
            xx,
            h - 1.52,
            edge,
            0.97,
            2.52,
            0.13,
            rand() < 0.13 ? 0x273235 : 0x516368,
            true,
            between(0.49, 1.12)
          );
          box(xx - 0.5, h - 1.52, edge, 0.066, 2.66, 0.25, steel, true);
        }
        box(mid, h - 1.47, edge, 8, 0.09, 0.26, steel, true);
        if (!enclosed) {
          beam([ax, h - 4, edge], [ax + 3, h - 3.1, edge], 0.18, timber, true);
          beam([ax + 8, h - 4, edge], [ax + 5, h - 3.1, edge], 0.18, timber, true);
        }
      }
    }
    if (!open) slab(x, h / 2, z, length, h, width, wall);
    for (let j = 0; j <= bays; j++) {
      const ax = left + j * 8;
      box(ax, h - 0.32, z, 0.36, 0.42, width + 0.6, steel);
      block(ax, h - 0.32, z, 0.36, 0.42, width + 0.6);
      for (let i = -4; i < 4; i++) {
        const py = (n) => h + rise * (1 - Math.abs(n) / 4);
        const dz = half / 4;
        beam(
          [ax, i % 2 === 0 ? h - 0.29 : py(i), z + dz * i],
          [ax, i % 2 === 0 ? py(i + 1) : h - 0.29, z + dz * (i + 1)],
          0.147,
          oxide,
          true
        );
      }
      for (const side of [-1, 1]) {
        pipe([ax, h - 0.6, z + side * 4], [ax, h - 1.18, z + side * 4], 0.06, steel, true);
        box(ax, h - 1.24, z + side * 4, 1.92, 0.18, 0.52, steel, true);
        box(ax, h - 1.37, z + side * 4, 1.83, 0.08, 0.47, 0xffdd9a, true, 1.38);
      }
    }
    for (const s of [-1, 1]) {
      const g = x + s * (length / 2 + 0.13);
      for (let j = -17; j <= 17; j++) {
        const top = rise * (1 - Math.abs(j) / 18);
        block(g, h + top * 0.5, z + (half * j) / 18, 0.24, top, half / 18);
        box(
          g,
          h + top * 0.5,
          z + (half * j) / 18,
          0.24,
          top,
          half * 0.053,
          wall,
          false,
          between(0.73, 1.1)
        );
      }
      if (!open) {
        box(g, 3.47, z, 0.44, 6.94, 9, black);
        for (let k = 0; k < 18; k++) box(g + 0.23 * s, 0.3 + k * 0.36, z, 0.14, 0.325, 8.4, green, true);
      }
    }
    // Continuous glazed ridge vent, flashing and weather cap.
    slab(x, h + rise + 0.37, z, length - 5, 1.25, 2.26, 0x343936);
    box(x, h + rise + 1.12, z, length - 4, 0.2, 3.1, zinc);
    for (let j = 0; j < length - 5; j += 1.35)
      box(left + 2.6 + j, h + rise + 0.44, z, 0.12, 1.23, 2.4, oxide, true);
  }
  hall(-31, -22, 7, 20, 11, oxide, 0x657577, true);
  hall(44, 36, 5, 22, 10, green, 0x884738, false);
  hall(2, -51, 6, 15, 8, 0x8d653c, 0x514e49, false);

  // A pair of banded boiler stacks with service rings and access ladders.
  for (const z of [23, 49]) {
    const x = 35;
    for (let j = 0; j < 11; j++) {
      const y = j * 3.2,
        r = 4.6 - j * 0.19;
      pipe(
        [x, y, z],
        [x, y + 3.2, z],
        r,
        j < 7 ? 0x874f3b : j % 2 ? pale : oxide,
        false,
        between(0.87, 1.12)
      );
      block(x, y + 1.6, z, r, 3.2, r, true);
      pipe([x, y, z], [x, y + 0.14, z], r + 0.21, steel, true);
      for (const d of [-1, 1])
        pipe(
          [x - r * 0.5 - 0.1, y, z + d * 0.28],
          [x - r * 0.5, y + 3.2, z + d * 0.28],
          0.065,
          steel,
          true
        );
      for (let k = 0; k < 8; k++)
        box(x - r * 0.5 - 0.1, y + 0.2 + 0.4 * k, z, 0.15, 0.086, 0.78, steel, true);
    }
    pipe([x, 35.2, z], [x, 35.24, z], 2.61, 0x161812);
    for (let j = 0; j < 16; j++) {
      const angle = (j * Math.PI) / 8;
      const ring = (a, y) => [x + 2.8 * Math.cos(a), y, z + 2.8 * Math.sin(a)];
      pipe(ring(angle, 25.6), ring(angle, 26.77), 0.085, steel, true);
      for (const h of [26.2, 26.76])
        pipe(ring(angle, h), ring(angle + Math.PI / 8, h), 0.082, ochre, true);
    }
    pipe([x, 25.35, z], [x, 25.63, z], 5.94, steel);
    block(x, 25.48, z, 5.94, 0.28, 5.94, true);
  }
  // The cyclone bank links the sorting hall to the kilns above the east aisle.
  for (const [x, z, h] of [
    [21, -7, 17],
    [31, -7, 20],
    [41, -7, 18],
    [51, -7, 15],
    [69, -43, 19],
    [58, -43, 17]
  ]) {
    const dia = 7.3;
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        slab(x + i * 2.28, 2.66, z + j * 2.28, 0.31, 5.32, 0.31, steel);
        box(x + i * 2.28, 0.46, z + j * 2.28, 0.84, 0.92, 0.84, concrete);
      }
    pipe([x, 4, z], [x, h, z], dia, 0x9b9a85);
    block(x, (h + 4) / 2, z, dia, h - 4, dia, true);
    for (let k = 0; k < 6; k++) {
      const y = 4 + (k * (h - 4)) / 6;
      pipe([x, y, z], [x, y + 0.15, z], dia + 0.21, k === 4 ? oxide : steel, true);
    }
    for (let i = 0; i < 7; i++) {
      pipe([x, h + 0.24 * i, z], [x, h + 0.24 * i + 0.24, z], dia - i * 0.96, zinc);
    }
    block(x, h + 0.73, z, dia, 1.46, dia, true);
    pipe([x, h + 1.54, z], [x, h + 2.35, z], 0.63, steel, true);
    pipe([x, 6.6, z], [x, 6.6, z - 3.7], 2.1, 0x414e4b, true);
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      pipe(
        [x + 3.67 * Math.cos(a), 4, z + 3.67 * Math.sin(a)],
        [x + 3.67 * Math.cos(a), h, z + 3.67 * Math.sin(a)],
        0.072,
        steel,
        true
      );
    }
  }
  // Painted gantry cranes and suspended trolley tracks.
  for (const [x, z, high] of [
    [-62, 34, 10],
    [-41, 34, 10],
    [8, -22, 13],
    [60, -22, 12]
  ]) {
    for (const sign of [-1, 1]) {
      const edge = z + 9.2 * sign;
      slab(x, 0.58, edge, 4.43, 1.16, 1.67, steel);
      for (const dx of [-1, 1]) {
        beam([x + 1.69 * dx, 1, edge], [x + 0.46 * dx, high, edge], 0.49, ochre);
        pipe([x + 1.64 * dx, 0.57, edge - 0.93], [x + 1.64 * dx, 0.57, edge + 0.93], 1.04, black, true);
      }
      block(x, high * 0.5, edge, 3.2, high, 0.71);
      for (let q = 1; q < 5; q++) box(x, (high * q) / 5, edge, 3.62 - 0.57 * q, 0.26, 0.24, oxide, true);
      beam([x, high - 2, edge], [x, high, edge - 2.1 * sign], 0.28, ochre);
    }
    slab(x, high + 0.52, z, 1.67, 1.04, 24.8, ochre);
    for (const side of [-1, 1]) {
      box(x, high + 0.53 + side * 0.53, z, 2.1, 0.16, 25, steel);
      box(x + side * 0.89, high + 0.53, z, 0.17, 0.64, 4, black, true);
      for (let i = -3; i <= 3; i++)
        box(x + side * 0.99, high + 0.53, z + i * 0.5, 0.08, 0.68, 0.21, ochre, true, 0.39);
    }
    slab(x, high - 0.6, z + 6.5, 2.34, 0.94, 2.86, oxide);
    for (const i of [-1, 1])
      pipe([x + 0.45 * i, high - 1, z + 6.5], [x + 0.18 * i, high - 3, z + 6.5], 0.064, black, true);
    box(x, high - 3.23, z, 0.86, 0.67, 0.53, ochre, true);
  }
  // Cut ends contrast with rough bark. A missing row, rotated sticker or
  // uneven end gives each packet a different silhouette when passing close.
  function logDeck(x, z, n, levels, alongZ = false) {
    const length = between(9.2, 12.4),
      d = 0.66;
    const pos = (a, h, b) => (alongZ ? [x + b, h, z + a] : [x + a, h, z + b]);
    for (let j = 0; j < levels; j++) {
      for (let i = 0; i < n - j; i++) {
        const offset = between(-0.44, 0.44);
        const t = (i - (n - j - 1) / 2) * d,
          y = 0.53 + j * 0.576,
          width = between(0.55, 0.68);
        const a = offset - length * 0.5,
          b = offset + length * 0.5;
        beam(pos(a, y, t), pos(b, y, t), width, bark, false, stock, width, between(0.75, 1.27));
        for (const v of [-1, 1]) {
          const end = v > 0 ? b : a;
          beam(
            pos(end, y, t),
            pos(end + v * 0.044, y, t),
            width * 0.86,
            0xd09a61,
            true,
            stock,
            width * 0.86,
            between(0.68, 1.17)
          );
        }
      }
    }
    block(
      x,
      levels * 0.287,
      z,
      alongZ ? n * d : length + 0.63,
      levels * 0.574 + 0.4,
      alongZ ? length + 0.63 : n * d
    );
    for (const d1 of [-1, 1]) {
      const p = pos(d1 * length * 0.28, 0.13, 0);
      box(...p, alongZ ? n * d : 0.37, 0.26, alongZ ? 0.37 : n * d, timber, true);
    }
  }
  for (const z of [-36, -7])
    for (const x of [-85, -70, -49, -28, -10]) logDeck(x, z, 9, 4 + Math.floor(rand() * 3));
  for (const x of [-80, -64, -48, -32, -16, 0, 16, 76]) logDeck(x, 10, 10, 5);
  for (const x of [-65, -48, -31, -14, 5, 17]) logDeck(x, 48, 8, 4);
  for (const x of [14, 32, 49]) logDeck(x, -36, 8, 4, true);
  // Track, light standards and loose stock around the compound.
  for (const s of [-1, 1])
    for (const [x, z, l] of [
      [-46, 34, 66],
      [30, -22, 84]
    ]) {
      box(x, 0.094, z + s * 9.19, l, 0.143, 0.19, steel);
      for (let j = 1; j < l; j += 2.2)
        box(x - l / 2 + j, 0.056, z + s * 9.19, 0.29, 0.11, 2.8, bark, true);
    }
  for (const [x, z] of [
    [-90, -42],
    [-51, -49],
    [-75, 16],
    [-28, 17],
    [21, 13],
    [90, -36],
    [85, 51],
    [-14, 59]
  ]) {
    pipe([x, 0, z], [x, 13, z], 0.32, zinc);
    block(x, 6.5, z, 0.36, 13, 0.36, true);
    box(x, 12.29, z, 3.4, 0.16, 0.19, steel);
    for (const i of [-1, 1]) {
      box(x + 1.14 * i, 12.76, z, 1.26, 0.88, 0.23, steel);
      box(x + 1.14 * i, 12.77, z - 0.137, 1.14, 0.73, 0.08, pale, true);
    }
  }
  for (let i = 0; i < 471; i++) {
    const x = between(-92, 93),
      z = between(-53, 55);
    if (Math.abs(z + 22) < 6 || Math.abs(z - 34) < 6) continue;
    box(
      x,
      0.078,
      z,
      between(0.24, 1.75),
      0.068,
      between(0.025, 0.174),
      rand() > 0.5 ? 0xc4925d : 0x684433,
      true,
      between(0.63, 1.21),
      0,
      0,
      between(-0.8, 0.8)
    );
  }
  return finish(1940, 303);
}
