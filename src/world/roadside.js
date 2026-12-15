import * as T from 'three';
import { road } from './height.js';
import { stream } from '../core/generation.js';

const up = new T.Vector3(0, 1, 0);
const V = (x, y, z) => new T.Vector3(x, y, z);
const { sin, cos, PI, abs, min, max } = Math;

// A single weathered stone, scaled and rotated independently. Matching
// positions share a displacement so the triangular faces stay watertight.
function rock() {
  const g = new T.DodecahedronGeometry(1, 0),
    p = g.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const f = 1 + 0.13 * cos(17 * x + 23 * z + 8 * y);
    p.setXYZ(i, x * f, min(0.76, y * f) + 0.11 * x, z * f);
    const k = 0.68 + 0.26 * y + 0.09 * sin(14 * z);
    colors.push(k, k + 0.046, k - 0.06);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function tussock(random) {
  const v = [],
    c = [];
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4,
      x = sin(a),
      z = cos(a),
      h = 0.47 + 0.53 * random(),
      lean = 0.21 + random() * 0.47;
    const leaf = (t, k, w) => {
      const r = 0.08 + lean * t;
      v.push(x * r + z * w, h * k, z * r - x * w);
      c.push(0.24 + 0.69 * k, 0.27 + 0.74 * k, 0.18 + 0.62 * k);
    };
    leaf(0, -0.08, 0.042);
    leaf(0, -0.08, -0.042);
    leaf(0.35, 0.67, 0.027);
    leaf(0.35, 0.67, 0.027);
    leaf(0, -0.08, -0.042);
    leaf(0.35, 0.67, -0.027);
    leaf(0.35, 0.67, 0.027);
    leaf(0.35, 0.67, -0.027);
    leaf(1, 1, 0);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

// A worn longitudinal grain runs along each piece, including sloped beams.
function timber() {
  const g = new T.BoxGeometry(1, 1, 1, 4, 2, 4),
    p = g.attributes.position,
    c = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      edge = abs(x) + abs(z) > 0.95;
    p.setXYZ(i, x * (edge ? 0.87 : 1), y, z * (edge ? 0.87 : 1));
    const k = 0.86 + 0.13 * sin(37 * x + 17 * z + y) + 0.08 * y;
    c.push(k, k * 0.97, k * 0.91);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

export function roadside(scene, sample, barriers = []) {
  const random = stream('roadside'),
    r = (a, b) => a + (b - a) * random();
  const root = new T.Group();
  root.name = '山道 · 路肩';
  scene.add(root);
  const length = road.getLength(),
    parts = new Map();
  const wood = timber(),
    stone = rock(),
    grass = tussock(random),
    metal = new T.BoxGeometry();
  const natural = new T.MeshLambertMaterial({ vertexColors: true });
  const meadow = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const iron = new T.MeshStandardMaterial({ roughness: 0.59, metalness: 0.35 });
  const glass = new T.MeshStandardMaterial({
    roughness: 0.31,
    emissive: 0x79310b,
    emissiveIntensity: 0.33
  });
  const kind = (name, geometry, material, range) => ({
    name,
    geometry,
    material,
    range,
    sections: new Map()
  });
  const beams = kind('旧杉木', wood, natural, 265),
    base = kind('苔石', stone, natural, 205);
  const pebble = kind('路肩碎石', stone, natural, 48),
    tuft = kind('野草', grass, meadow, 62);
  const straps = kind('铁扣与钉帽', metal, iron, 72),
    lens = kind('琥珀反光片', metal, glass, 168);
  const board = kind('松溪村木牌', metal, natural.clone(), 145);
  board.material.vertexColors = false;
  const lettering = kind('路牌刻字', metal, iron, 64);
  const Y = (a) => new T.Quaternion().setFromAxisAngle(up, a);
  function put(kind, s, p, w, h, d, q, color, k = 1) {
    const id = Math.floor(s / 112);
    let data = kind.sections.get(id);
    if (!data) {
      data = [];
      kind.sections.set(id, data);
      parts.set(data, kind);
    }
    data.push([new T.Matrix4().compose(p, q, V(w, h, d)), new T.Color(color).multiplyScalar(k)]);
  }
  const point = (s) => road.getPointAt(s / length),
    dir = (s) => road.getTangentAt(s / length);
  const at = (s, offset) => {
    const p = point(s),
      t = dir(s);
    p.x += t.z * offset;
    p.z -= t.x * offset;
    p.y = sample(p.x, p.z);
    return p;
  };
  const lift = (p, h) => p.clone().addScaledVector(up, h);
  const align = (a, b) => new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize());
  function beam(s, a, b, w, color) {
    put(
      beams,
      s,
      a.clone().lerp(b, 0.5),
      w,
      a.distanceTo(b) + 0.035,
      w * 0.86,
      align(a, b),
      color,
      r(0.86, 1.15)
    );
  }
  // Reflectors have a black backing and face both directions along the road.
  function post(s, offset, reflector, marker = false) {
    const p = at(s, offset),
      t = dir(s),
      q = Y(Math.atan2(t.x, t.z) + r(-0.055, 0.055));
    const h = marker ? r(0.81, 1.04) : r(0.86, 0.92),
      w = marker ? 0.118 : 0.158;
    barriers.push([p.x - w / 2, p.x + w / 2, p.z - w / 2, p.z + w / 2, p.y + h]);
    put(
      beams,
      s,
      lift(p, h * 0.5 - 0.105),
      w,
      h + 0.21,
      w,
      q,
      marker ? 0xc6bb99 : 0x736047,
      r(0.79, 1.12)
    );
    if (reflector) {
      put(straps, s, lift(p, h - 0.144), w + 0.012, 0.201, w + 0.012, q, 0x362f27);
      for (const k of [-1, 1]) {
        const loc = lift(p, h - 0.14).addScaledVector(t, k * (w * 0.5 + 0.014));
        put(lens, s, loc, 0.077, 0.093, 0.018, q, k > 0 ? 0xffc368 : 0xe85c21);
      }
    }
    if (!marker) {
      const pin = V(t.z, 0, -t.x).multiplyScalar(-Math.sign(offset));
      put(straps, s, lift(p, 0.71).addScaledVector(pin, 0.17), 0.027, 0.03, 0.027, q, 0xb2a48c);
    }
    return p;
  }
  function guard(start, side, n) {
    const offset = side * r(4.28, 4.55),
      spacing = r(2.35, 2.84);
    // On a sharp cut the hillside may fall away between consecutive posts.
    // Keep only the continuous, supported part of this run.
    let previous = at(start, offset);
    for (let i = 1; i <= n; i++) {
      const next = at(start + i * spacing, offset);
      const middle = previous.clone().lerp(next, 0.5);
      const run = Math.hypot(next.x - previous.x, next.z - previous.z);
      if (abs(next.y - previous.y) > 0.49 * run || abs(sample(middle.x, middle.z) - middle.y) > 0.245) {
        n = i - 1;
        break;
      }
      previous = next;
    }
    if (n < 2) return;
    let last;
    for (let i = 0; i <= n; i++) {
      const s = start + i * spacing,
        p = post(s, offset, i === 0 || i === n || i % 4 === 0);
      const t = dir(s),
        a = p.clone().addScaledVector(V(t.z, 0, -t.x), -0.094 * side);
      if (last) {
        // Short overlapping bounds follow each sloping rail. These share the
        // same spatial index as trunks and stay active across visual LODs.
        const steps = Math.ceil(last.distanceTo(a) / 0.25);
        for (let k = 0; k <= steps; k++) {
          const u = last.clone().lerp(a, k / steps);
          barriers.push([u.x - 0.14, u.x + 0.14, u.z - 0.14, u.z + 0.14, u.y + 0.786]);
        }
        beam(s, lift(last, 0.71), lift(a, 0.71), 0.149, 0x897253);
        beam(s, lift(last, 0.39), lift(a, 0.39), 0.096, 0x64513c);
      }
      if (i % 2 === 0)
        put(base, s, lift(p, 0.018), 0.37, 0.22, 0.38, Y(r(0, PI)), 0x958b75, r(0.77, 1.08));
      last = a;
    }
  }
  // Choose the exposed shoulder at actual drops. Break the lines into
  // short repairs, leaving gaps on flatter sections and around the cottages.
  guard(23, 1, 5);
  for (let s = 64; s < length - 127; ) {
    if (s > 2210 && s < 2550) {
      s += 19;
      continue;
    }
    const left = at(s, 16),
      right = at(s, -16);
    const drop = at(s, 0).y - min(left.y, right.y),
      side = left.y < right.y ? 1 : -1;
    const bend = dir(s - 14).distanceTo(dir(s + 14));
    if ((drop > 3.1 && bend > 0.165) || (drop > 8 && random() < 0.21)) {
      guard(s - 8, side, Math.floor(r(6, 11)));
      s += r(43, 72);
    } else {
      if (random() < 0.32) post(s, side * r(4.23, 4.59), true, true);
      s += r(10, 19);
    }
  }
  // Clusters follow the road crown. Every stone and root has its own ground
  // sample, including the inside of a hairpin and the ends of the driveway.
  for (let s = 16; s < length - 65; s += r(1.7, 5.8)) {
    const side = random() < 0.5 ? -1 : 1;
    const village = abs(s - 2390) < 143;
    const off = r(3.61, 4.57),
      tone = random() < 0.52 ? 0xb2a18a : 0x978e79;
    for (let j = 0; j < 6; j++) {
      const size = r(0.026, 0.106),
        p = at(s + r(-1, 1), side * max(3.42, off + r(-0.53, 0.53)));
      put(
        pebble,
        s,
        p,
        size,
        size * r(0.38, 0.67),
        size * r(0.64, 1.29),
        Y(r(0, PI)),
        tone,
        r(0.55, 1.28)
      );
    }
    for (let j = 0; j < 4; j++) {
      const h = r(0.17, 0.51),
        p = at(s + r(-1.1, 1.1), side * r(4.1, 5.37));
      put(
        tuft,
        s,
        lift(p, -0.019),
        h,
        h,
        h,
        Y(r(0, PI)),
        random() < 0.3 ? 0xc9ae67 : 0x939448,
        r(0.58, 1.1)
      );
    }
    if (!village && random() < 0.34) {
      for (let j = 0; j < 3; j++) {
        const size = r(0.23, 0.82),
          p = at(s + r(-1.3, 1.3), side * r(5.14, 7.61));
        put(
          base,
          s,
          lift(p, -0.041),
          size,
          size * r(0.38, 0.79),
          size * r(0.74, 1.31),
          Y(r(0, PI)),
          0x8e8873,
          r(0.66, 1.26)
        );
      }
    }
  }
  // Low fieldstone boundaries leave footpaths between the houses.
  for (const [start, side] of [
    [2266, 1],
    [2293, -1],
    [2328, 1],
    [2360, -1],
    [2408, 1],
    [2450, -1],
    [2491, 1]
  ]) {
    const end = start + r(10, 18);
    for (let row = 0; row < 3; row++) {
      for (let s = start + row * 0.26; s < end - row * 0.26; s += r(0.41, 0.54)) {
        const p = at(s, side * (5.1 + r(-0.067, 0.067)));
        put(
          base,
          s,
          lift(p, 0.04 + row * 0.186),
          r(0.34, 0.46),
          r(0.151, 0.19),
          r(0.31, 0.43),
          Y(r(0, PI)),
          row === 2 ? 0x999173 : 0x756d5f,
          r(0.76, 1.24)
        );
      }
    }
  }
  // A small carved timber nameplate at the first cottages. Glyphs are
  // physical strokes, so text also works in the offline build without fonts.
  const s = 2257,
    p = at(s, -5.72),
    t = dir(s),
    q = Y(Math.atan2(-t.x, -t.z));
  const loc = (x, y, z) => V(x, y, z).applyQuaternion(q).add(p);
  for (const side of [-1, 1]) {
    const a = loc(side * 0.77, 0, -0.11);
    a.y = sample(a.x, a.z) - 0.24;
    beam(s, a, loc(side * 0.77, 1.78, -0.11), 0.137, 0x654831);
  }
  put(board, s, loc(0, 1.275, 0), 1.96, 0.776, 0.12, q, 0x513c2d);
  put(board, s, loc(0, 1.716, 0), 2.18, 0.115, 0.415, q, 0x735a3c);
  put(board, s, loc(0, 0.88, 0), 2.04, 0.055, 0.175, q, 0x7a6343);
  const glyphs = [
    ['0333', '2029', '2307', '2335', '5144', '7194', '6448', '4888', '7699'],
    [
      '0112',
      '0415',
      '0826',
      '8031',
      '3243',
      '5263',
      '9273',
      '6345',
      '4565',
      '7446',
      '4686',
      '7586',
      '3797',
      '6639',
      '6799'
    ],
    ['0333', '2029', '2307', '2335', '4393', '7079', '7958', '4556']
  ];
  for (const [i, lines] of glyphs.entries())
    for (const line of lines) {
      const [x, y, u, v] = line.split('').map(Number);
      const stroke = (a, b) =>
        loc((i - 1) * 0.571 + (a - 4.5) * 0.048, 1.27 + (0.5 - b / 9) * 0.49, 0.066);
      const a = stroke(x, y),
        b = stroke(u, v);
      const angle = Math.atan2((x - u) * 0.048, ((y - v) * 0.49) / 9);
      const rotation = q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), angle));
      put(
        lettering,
        s,
        a.clone().lerp(b, 0.5),
        0.026,
        a.distanceTo(b) + 0.017,
        0.008,
        rotation,
        0xf3dfa7
      );
    }
  // Entire sections share geometry and materials. The GPU never receives the
  // tiny roadside batches outside the local driving corridor.
  const batches = [];
  for (const [items, k] of parts) {
    const mesh = new T.InstancedMesh(k.geometry, k.material, items.length);
    mesh.name = k.name;
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    items.length = 0;
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    mesh.castShadow = k.range >= 145;
    mesh.computeBoundingSphere();
    root.add(mesh);
    batches.push({
      mesh,
      center: mesh.boundingSphere.center,
      limit: (mesh.boundingSphere.radius + k.range) ** 2
    });
  }
  parts.clear();
  function update(eye) {
    for (const { mesh, center, limit } of batches) mesh.visible = eye.distanceToSquared(center) < limit;
  }
  update(V(0, 2, 0));
  return update;
}
