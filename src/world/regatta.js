import * as T from 'three';
import { stream } from '../core/generation.js';
import { waterY } from './height.js';
import { structures } from './structures.js';

function grain(random) {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let j = 0; j < 64; j++) {
    const stripe = random() * 0.21;
    for (let i = 0; i < 64; i++) {
      const k = 4 * (j * 64 + i);
      pixels[k] = 255 * (random() * 0.53 + stripe);
      pixels[k + 1] = 255 * (random() * 0.39 + stripe);
      pixels[k + 3] = 255;
    }
  }
  const tex = new T.DataTexture(pixels, 64, 64);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = tex.needsUpdate = true;
  return tex;
}

// Position the floats using the bisectors of the track rather than individual
// course headings. Both banks stay outside the unobstructed learner corridor.
export function regatta(scene, points) {
  const random = stream('regatta');
  const [originX, , originZ] = points[4];
  const { box, beam, stock, block, root, finish } = structures(
    scene,
    '镜湖 · 水上赛会',
    originX,
    waterY,
    originZ,
    grain(random)
  );
  const dark = 0x253337,
    rope = 0x473e34,
    teak = 0x946f4c,
    ivory = 0xf2e1bf,
    orange = 0xef6529,
    green = 0x24726d,
    red = 0xa83d2c,
    ochre = 0xe8ac4e;
  const colors = [red, ivory, green, ochre, orange],
    sides = [-1, 1];
  function anchor(gate, offset) {
    const last = points[Math.max(0, gate - 1)],
      next = points[Math.min(gate + 1, points.length - 1)];
    const dx = next[0] - last[0],
      dz = next[2] - last[2],
      m = offset / Math.hypot(dx, dz);
    return [points[gate][0] - originX - dz * m, points[gate][2] - originZ + dx * m];
  }
  function column(x, y, z, d, h, color) {
    beam([x, y - h / 2, z], [x, y + h / 2, z], d, color, false, stock);
  }
  const cloth = [],
    dyes = [],
    paint = new T.Color();
  function triangle(a, b, c, color, tone = 1) {
    cloth.push(...a, ...b, ...c);
    paint.setHex(color).multiplyScalar(tone);
    for (let i = 0; i < 3; i++) dyes.push(paint.r, paint.g, paint.b);
  }
  function bunting(x, z, span, h) {
    for (const s of sides) {
      const a = x + (s * span) / 2;
      box(a, h / 2 + 0.46, z, 0.137, h - 0.74, 0.137, teak);
      block(a, h / 2 + 0.46, z, 0.137, h - 0.74, 0.137);
      box(a, h + 0.09, z, 0.19, 0.22, 0.19, ivory, true);
    }
    const n = Math.ceil(span / 0.88);
    let prev = [x - span / 2, h, z];
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const next = [x + (t - 0.5) * span, h - 2.42 * t * (1 - t), z];
      beam(prev, next, 0.038, rope);
      // Two triangular halves give each pennant its own wind crease.
      const center = [(prev[0] + next[0]) * 0.5, (prev[1] + next[1]) * 0.5, z + 0.12];
      const tip = [center[0] - 0.21, center[1] - 0.52 - 0.19 * random(), z + 0.19 + 0.38 * random()];
      const color = colors[j % colors.length];
      triangle(prev, center, tip, color, 0.82);
      triangle(center, next, tip, color);
      prev = next;
    }
  }
  function pontoon(x, z, w, d) {
    box(x, 0.56, z, w, 0.49, d, rope);
    block(x, 0.36, z, w, 1, d);
    const boards = Math.ceil(w / 0.33);
    for (let i = 0; i < boards; i++)
      box(
        x + w * ((i + 0.5) / boards - 0.5),
        0.813,
        z,
        w / boards - 0.017,
        0.085,
        d + 0.06,
        teak,
        true,
        0.84 + random() * 0.36
      );
    for (const s of sides) {
      box(x, 0.22, z + s * (d / 2 - 0.47), w - 0.2, 0.78, 0.83, dark);
      box(x, 0.58, z + (s * d) / 2, w, 0.24, 0.095, orange);
      for (const a of sides) {
        const u = x + a * (w / 2 - 0.25),
          v = z + s * (d / 2 - 0.26);
        column(u, 0.91, v, 0.24, 0.81, dark);
        column(u, 1.27, v, 0.33, 0.09, ivory);
        block(u, 1.08, v, 0.29, 0.57, 0.29, true);
      }
    }
  }
  function skiff(x, z) {
    // A shallow V hull with orange flotation tubes, two benches and a raised
    // outboard. Each boat is tied to its float by the bow and stern.
    const stations = [
      [-3.1, 0.81, 0],
      [-1.6, 1.05, 0],
      [1.43, 1.05, 0.03],
      [2.72, 0.58, 0.18],
      [3.38, 0.04, 0.31]
    ];
    for (const side of sides) {
      for (let i = 1; i < stations.length; i++) {
        const [a, b, c] = stations[i - 1],
          [u, v, w] = stations[i];
        const p = [x + a, c + 0.54, z + b * side],
          q = [x + u, w + 0.54, z + v * side];
        const r = [x + a, c - 0.17, z + side * b * 0.53],
          t = [x + u, w - 0.17, z + side * v * 0.53];
        triangle(p, q, r, dark);
        triangle(r, q, t, dark);
        beam(p, q, 0.39, orange, false, stock);
      }
      box(x + side * 1.17, 0.5, z, 0.42, 0.17, 1.8, teak, true);
      beam([x + side * 2.8, 0.72, z - 0.47], [x + side * 2.47, 0.91, z - 1.83], 0.048, rope, true);
    }
    box(x - 0.48, 0.1, z, 5.23, 0.24, 1.54, dark);
    box(x - 0.5, 0.37, z - 0.28, 0.47, 0.42, 0.61, ivory, true);
    box(x - 3.14, 0.64, z, 0.61, 0.68, 0.52, dark);
    box(x - 3.14, 0.82, z, 0.64, 0.087, 0.55, ivory, true);
    block(x, 0.38, z, 6.78, 1.06, 2.15);
  }
  function station(x, z, full) {
    const w = full ? 14.8 : 9.2,
      d = full ? 7.2 : 5.1;
    pontoon(x, z, w, d);
    const a = x - (full ? 1.6 : 0.42),
      b = z - 0.55,
      length = full ? 7.5 : 4.5,
      depth = full ? 4.16 : 2.48;
    const wall = full ? green : red;
    const eaves = full ? 4.47 : 3.67;
    box(a, (eaves + 0.84) / 2, b, length, eaves - 0.84, depth, wall);
    block(a, (eaves + 0.84) / 2, b, length, eaves - 0.84, depth);
    for (const side of sides) {
      const front = b + side * (depth / 2 + 0.07),
        end = a + side * (length / 2 + 0.08);
      box(a, eaves - 1.07, front, length - 0.41, 1.55, 0.14, ivory);
      box(a, eaves - 1.07, front + side * 0.07, length - 0.6, 1.31, 0.08, 0x2a4853);
      box(end, eaves - 1.07, b, 0.16, 1.55, depth - 0.52, ivory);
      box(end + side * 0.083, eaves - 1.07, b, 0.073, 1.31, depth - 0.76, 0x2a4853);
      for (let i = -2; i <= 2; i++)
        box(a + (i * length) / 6, eaves - 1.07, front + side * 0.12, 0.081, 1.5, 0.09, ivory, true);
      box(end + 0.14 * side, eaves - 1.07, b, 0.09, 1.5, 0.078, ivory, true);
      box(a, eaves - 0.21, front, length + 0.22, 0.19, 0.22, rope);
      if (full) {
        for (let i = 0; i < 4; i++)
          box(a, 1.08 + i * 0.29, front, length, 0.26, 0.16, wall, true, random() * 0.4 + 0.72);
      }
    }
    const ridge = eaves + 0.56;
    box(a, ridge - 0.23, b, length + 1.15, 0.24, depth + 1.32, full ? red : green, false, 1, -0.14);
    block(a, ridge - 0.23, b, length + 1.15, 0.74, depth + 1.32);
    for (let i = -5; i <= 5; i++)
      box(a + (i * length) / 10, ridge - 0.1, b, 0.077, 0.062, depth + 1.31, rope, true, 1, -0.14);
    const sign = full ? 6 : 4;
    box(a, ridge + 0.68, b + depth * 0.42, sign, 0.97, 0.16, rope);
    block(a, ridge + 0.68, b + depth * 0.42, sign, 0.97, 0.16);
    for (let i = 0; i < sign * 2; i++)
      for (let j = 0; j < 2; j++) {
        box(
          a + (i + 0.5) * 0.48 - sign * 0.48,
          ridge + 0.45 + j * 0.46,
          b + depth * 0.42 + 0.098,
          0.48,
          0.47,
          0.07,
          (i + j) % 2 ? ivory : dark
        );
      }
    for (const side of sides) {
      const u = a + side * sign * 0.37;
      box(u, ridge + 0.18, b + depth * 0.42, 0.087, 0.62, 0.12, rope, true);
      // Open rail along each short end and a rack of spare flotation vests.
      const edge = x + side * (w * 0.5 - 0.31);
      for (let j = -1; j <= 1; j++)
        box(edge, 1.4, z + j * (d * 0.5 - 0.43), 0.099, 1.16, 0.1, dark, true);
      box(edge, 1.91, z, 0.11, 0.12, d - 0.85, teak, true);
      box(edge, 1.43, z, 0.078, 0.081, d - 0.85, dark, true);
      block(edge, 1.4, z, 0.11, 1.15, d - 0.85);
    }
    if (full) {
      for (let j = 0; j < 3; j++) {
        box(x - 4.7 + j * 0.57, 1.76, z + 1.79, 0.49, 0.8, 0.21, orange, true);
        box(x - 4.7 + j * 0.57, 1.68, z + 1.81, 0.51, 0.12, 0.23, dark, true);
      }
      box(x + 3.71, 1.31, z + 1.89, 1.36, 0.89, 0.89, red);
      block(x + 3.71, 1.31, z + 1.89, 1.36, 0.89, 0.89);
      box(x + 3.71, 1.78, z + 1.89, 1.41, 0.12, 0.97, ivory, true);
      column(x + 4.87, 1.39, z + 1.76, 0.75, 1.05, green);
      block(x + 4.87, 1.39, z + 1.76, 0.75, 1.05, 0.75, true);
      for (const h of [1.04, 1.7]) column(x + 4.87, h, z + 1.76, 0.79, 0.09, dark);
      for (const side of sides) {
        const u = x - 5.08 + side * 0.43;
        box(u, 0.81, z + 3.76, 0.095, 1.92, 0.091, ivory, true);
      }
      for (let j = 0; j < 5; j++)
        box(x - 5.08, 0.19 + j * 0.314, z + 3.76, 0.91, 0.078, 0.08, ivory, true);
      block(x - 5.08, 0.8, z + 3.76, 0.93, 1.91, 0.1);
    }
    const mast = x + w / 2 - 1.14;
    column(mast, 4.78, b, 0.17, 8.08, dark);
    block(mast, 4.78, b, 0.17, 8.08, 0.17, true);
    box(mast, 7.21, b, 1.86, 0.17, 0.18, ivory);
    for (const side of sides) box(mast + side * 0.8, 7.43, b, 0.24, 0.36, 0.26, orange, true);
    triangle([mast, 8.81, b], [mast, 7.67, b], [mast - 2.38, 8.16, b + 0.52], orange);
    bunting(x, z + d / 2 - 0.41, w - 0.9, full ? 5.24 : 4.57);
    if (full) skiff(x + 1.78, z + d / 2 + 1.61);
  }
  function marshal(x, z, boat) {
    pontoon(x, z, 8.3, 4.18);
    bunting(x, z - 1.38, 7.5, 4.85);
    for (const side of sides) {
      box(x + side * 2.92, 1.49, z + 0.76, 1.32, 1.29, 1.04, side > 0 ? green : teak);
      block(x + side * 2.92, 1.49, z + 0.76, 1.32, 1.29, 1.04);
      box(x + side * 2.92, 2.16, z + 0.76, 1.36, 0.12, 1.08, ivory, true);
      box(x + side * 2.92, 2.87, z - 0.28, 0.14, 4.11, 0.14, rope);
      block(x + side * 2.92, 2.87, z - 0.28, 0.14, 4.11, 0.14);
    }
    box(x, 4.98, z - 0.49, 6.37, 0.21, 2.56, ochre, false, 1, -0.15);
    block(x, 4.98, z - 0.49, 6.37, 0.52, 2.56);
    if (boat) skiff(x, z + 3.79);
  }
  function buoy(x, z, side, tall) {
    const height = tall ? 3.64 : 1.54;
    const tint = side > 0 ? orange : green;
    column(x, 0.28, z, 1.37, 1.03, tint);
    column(x, 0.56, z, 1.4, 0.2, ivory);
    column(x, 0.92, z, 0.84, 0.33, dark);
    column(x, height * 0.5 + 0.44, z, 0.12, height - 0.5, rope);
    block(x, 0.37, z, 1.38, 1.39, 1.38, true);
    block(x, height * 0.5 + 0.44, z, 0.12, height - 0.5, 0.12, true);
    if (tall) {
      triangle([x, height, z], [x, height - 0.85, z], [x - 1.21, height - 0.46, z + 0.41], tint);
      box(x, height + 0.14, z, 0.25, 0.24, 0.25, ivory, true);
    }
  }
  const [timerX, timerZ] = anchor(0, -23);
  station(timerX, timerZ - 5, true);
  const [rescueX, rescueZ] = anchor(0, 23);
  marshal(rescueX, rescueZ - 15, true);
  marshal(...anchor(3, -23), false);
  marshal(...anchor(6, 23), true);
  station(...anchor(9, -25), false);
  for (const gate of [1, 2, 4, 5, 7, 8, 9])
    for (const side of sides) {
      if (gate === 9 && side < 0) continue;
      buoy(...anchor(gate, side * (17.7 + random() * 2.1)), side, gate % 2 === 1);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(cloth, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(dyes, 3));
  geometry.computeVertexNormals();
  const fabric = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  );
  fabric.receiveShadow = true;
  root.add(fabric);
  return finish(940, 315);
}
