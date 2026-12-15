import * as T from 'three';
import { stream } from '../core/generation.js';
import { settlement, surface } from './settlement.js';

// One world-space batch per finish and settlement. Keep the meshes independent
// of the terrain implementation, so the pass can be resampled after sculpting.
export function summit(scene, height) {
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const { cos, sin, PI, atan2, hypot, min, max } = Math,
    TAU = 2 * PI;
  const white = 0xe9eae6,
    alum = 0xb9c3ca,
    shadow = 0x27353d,
    fen = 0x426070,
    zinc = 0x768588,
    wood = 0x916746,
    base = 0xbbb8ac,
    iron = 0x414a4b;
  const rand = stream('summit');
  const detail = settlement(scene, height);
  const boxGeo = new T.BoxGeometry(1, 1, 1),
    poles = new Map();
  const A = new T.Vector3(),
    B = new T.Vector3(),
    q = new T.Quaternion(),
    up = V(0, 1, 0);
  let batches = new Map(),
    idx = 0;
  function add(g, p, scale, r, c, finish = 0) {
    let bucket = batches.get(finish);
    if (!bucket) {
      bucket = { v: [], n: [], c: [], i: [], uv: [] };
      batches.set(finish, bucket);
    }
    const off = bucket.v.length / 3,
      { position, normal } = g.attributes,
      tint = new T.Color(c);
    if (typeof r === 'number') q.setFromAxisAngle(up, r);
    else if (r.isQuaternion) q.copy(r);
    else q.setFromEuler(r);
    for (let i = 0; i < position.count; i++) {
      A.fromBufferAttribute(position, i).multiply(scale).applyQuaternion(q).add(p);
      B.fromBufferAttribute(normal, i).divide(scale).applyQuaternion(q).normalize();
      bucket.v.push(A.x, A.y, A.z);
      bucket.n.push(B.x, B.y, B.z);
      bucket.c.push(tint.r, tint.g, tint.b);
      if (finish === 3) {
        // Run the slate courses along the ridge on both mirrored pitches.
        bucket.uv.push(
          (position.getZ(i) * scale.z) / 4,
          (position.getX(i) * scale.x * Math.sign(-r.z)) / 3
        );
      } else if (finish === 4 || finish === 5) {
        bucket.uv.push(
          (normal.getX(i) ? position.getZ(i) * scale.z : position.getX(i) * scale.x) / 4,
          (position.getY(i) * scale.y) / 3
        );
      }
    }
    if (g.index) for (const i of g.index.array) bucket.i.push(i + off);
    else for (let i = 0; i < position.count; i++) bucket.i.push(off + i);
  }
  function finishGroup(name) {
    const group = new T.Group();
    group.name = name;
    batches.forEach(({ v, n, c, i, uv }, f) => {
      const geo = new T.BufferGeometry();
      for (const [label, array] of [
        ['position', v],
        ['normal', n],
        ['color', c]
      ])
        geo.setAttribute(label, new T.Float32BufferAttribute(array, 3));
      geo.setIndex(i);
      if (uv.length) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      const mat =
        f >= 3
          ? surface(f)
          : f === 2
            ? new T.MeshBasicMaterial({ vertexColors: true })
            : new T.MeshStandardMaterial({
                vertexColors: true,
                roughness: f === 1 ? 0.31 : 0.81,
                metalness: f === 1 ? 0.27 : 0.025
              });
      const mesh = new T.Mesh(geo, mat);
      mesh.name =
        name + [' · 主体', ' · 玻璃金属', ' · 信号灯', ' · 石板瓦', ' · 木挂板', ' · 毛石墙'][f];
      mesh.castShadow = mesh.receiveShadow = f !== 2;
      group.add(mesh);
    });
    batches.clear();
    scene.add(group);
  }
  function box(p, w, h, d, c, a = 0, f = 0) {
    add(boxGeo, p, V(w, h, d), a, c, f);
  }
  function cyl(p, r, h, c, n = 14, f = 0, taper = 1, a = 0) {
    const id = n + ':' + taper;
    if (!poles.has(id)) poles.set(id, new T.CylinderGeometry(taper, 1, 1, n));
    add(poles.get(id), p, V(r, h, r), a, c, f);
  }
  function rod(a, b, r, c) {
    const delta = b.clone().sub(a),
      len = delta.length();
    if (len > 0.0001)
      cyl(
        a.clone().lerp(b, 0.5),
        r,
        len,
        c,
        6,
        0,
        1,
        new T.Quaternion().setFromUnitVectors(up, delta.normalize())
      );
  }
  const X = 132,
    Z = -2150;
  let terrace = height(X, Z) + 0.28,
    foot = terrace - 4;
  for (let i = 0; i < 32; i++) {
    const y = height(X + 29 * cos((i * PI) / 16), Z + 29 * sin((i * PI) / 16));
    terrace = max(terrace, y + 0.22);
    foot = min(foot, y - 2);
  }
  const P = (x, y, z) => V(X + x, terrace + y, Z + z);
  const R = (r, a, y) => P(sin(a) * r, y, cos(a) * r);
  const ring = (r, y, h, c, n = 96, f = 0) => cyl(P(0, y, 0), r, h, c, n, f);
  ring(29.5, (foot - terrace) * 0.5, terrace - foot, 0x777770);
  ring(29.85, 0.08, 0.3, 0xb8b7ae);
  ring(24, 7.6, 15.3, base);
  ring(24.15, 0.82, 1.28, 0x898c87);
  for (let j = 0; j < 60; j++) {
    const a = (j * TAU) / 60;
    box(R(24, a, 6.55), 0.19, 10.26, 0.22, 0xb0b2ac, a);
    if (j % 3 !== 0) box(R(24.05, a + 0.0524, 8.05), 1.06, 2.15, 0.19, shadow, a + 0.0524, 1);
  }
  ring(24.38, 11.51, 0.36, alum);
  ring(24.14, 13.1, 2.89, 0x23343f, 96, 1);
  for (let i = 0; i < 96; i++) {
    const a = (i * TAU) / 96;
    box(R(24.18, a, 13.14), i % 3 ? 0.115 : 0.3, 2.8, 0.148, i % 3 ? zinc : white, a);
  }
  ring(25.52, 14.62, 0.56, white);
  ring(24.22, 15.65, 1.63, 0x747e81);
  ring(24.84, 16.06, 0.26, shadow);
  ring(25.26, 16.54, 0.64, alum, 112, 1);
  ring(25.14, 17.06, 0.45, white);
  // Two independent shells leave a parallel-sided slit along the whole meridian.
  const yaw = 0.51,
    domeR = 25,
    crown = 17.2;
  function sph(u, t, r) {
    const x = sin(u) * r,
      h = cos(u) * sin(t) * r,
      z = cos(u) * cos(t) * r;
    return V(x * cos(yaw) + z * sin(yaw), h, -x * sin(yaw) + z * cos(yaw));
  }
  function plate(u0, u1, t0, t1, r, c, du = 2, dt = 3, f = 0) {
    let vv = [],
      nn = [],
      ii = [];
    for (let i = 0; i <= du; i++)
      for (let k = 0; k <= dt; k++) {
        const dir = sph(u0 + ((u1 - u0) * i) / du, t0 + ((t1 - t0) * k) / dt, 1);
        nn.push(dir.x, dir.y, dir.z);
        vv.push(dir.x * r, dir.y * r, dir.z * r);
        if (i && k) {
          const j = i * (dt + 1) + k;
          ii.push(j - dt - 2, j - 1, j, j - dt - 2, j, j - dt - 1);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vv, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
    g.setIndex(ii);
    add(g, P(0, crown, 0), V(1, 1, 1), 0, c, f);
  }
  plate(-PI / 2, PI / 2, 0, PI, domeR - 0.2, 0xacb9bf, 48, 56);
  plate(-0.057, 0.057, 0, PI, domeR - 0.165, 0x16222c, 3, 56);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      let u1 = 0.056 + ((PI / 2 - 0.056) * i) / 15,
        u2 = 0.056 + ((PI / 2 - 0.056) * (i + 1)) / 15;
      if (sign < 0) [u1, u2] = [-u2, -u1];
      for (let j = 0; j < 10; j++) {
        const t1 = (j * PI) / 10,
          t2 = ((j + 1) * PI) / 10;
        plate(
          u1 + 0.00095,
          u2 - 0.00095,
          t1 + 0.00075,
          t2 - 0.00075,
          domeR,
          [0xf5f5f1, 0xf0f2ef, 0xe9edeb, 0xf3f4ef, 0xf0f3f1][Math.floor(5 * rand())]
        );
      }
    }
    for (let k = 0; k < 58; k++) {
      const t = (k * PI) / 58;
      const edge = (t) => P(0, crown, 0).add(sph(0.06 * sign, t, 25.12));
      rod(edge(t), edge(t + PI / 58), 0.245, white);
    }
  }
  // Walkways with railings, crossed bracing on the east weather mast.
  for (const [r, y, count] of [
    [29.45, 0.23, 64],
    [25.3, 14.88, 60]
  ]) {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count,
        b = ((i + 1) * TAU) / count;
      if (y < 1 && (i < 2 || i > count - 3 || (i >= count * 0.75 - 1 && i < count * 0.75 + 1))) continue;
      rod(R(r, a, y), R(r, a, y + 1.18), 0.055, iron);
      for (const h of [0.52, 1.16]) rod(R(r, a, y + h), R(r, b, y + h), 0.046, iron);
    }
  }
  box(P(0, 2.45, 24.03), 6.4, 4.48, 0.23, shadow);
  for (const s of [-1, 1]) box(P(s * 1.47, 2.27, 24.2), 2.75, 4.05, 0.17, fen, 0, 1);
  box(P(0, 4.76, 25.38), 8.8, 0.45, 3.97, white);
  for (const s of [-1, 1]) {
    box(P(s * 3.85, 2.4, 26.72), 0.2, 4.38, 0.2, iron);
    box(P(s * 2.98, 3.81, 24.22), 0.17, 0.54, 0.22, 0xffe0a0, 0, 2);
  }
  for (let i = 0; i < 12; i++) {
    const y = 0.22 - i * 0.18;
    box(P(0, y - 1.5, 29.69 + i * 0.36), 6.87, 3, 0.452, 0xbcbeb9);
  }
  function block(x, z, w, d, y, h) {
    let low = y - 2;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        low = min(low, height(X + x + (sx * w) / 2, Z + z + (sz * d) / 2) - terrace - 2);
    box(P(x, (low + y) * 0.5, z), w, y - low, d, 0x837f78);
    box(P(x, y + h * 0.5, z), w, h, d, 0xd9d9d0);
    box(P(x, y + h, z), w + 0.91, 0.53, d + 0.91, 0x78848a);
    for (const s of [-1, 1]) {
      box(P(x, y + h - 0.76, z + s * d * 0.5), w - 0.98, 0.35, 0.15, 0xb8c3c8);
      for (let k = 0; k < Math.floor(w / 2.85); k++)
        box(
          P(x - w * 0.5 + 1.92 + k * 2.85, y + h * 0.55, z + s * d * 0.5),
          2.02,
          h * 0.36,
          0.15,
          fen,
          0,
          1
        );
    }
  }
  block(-49, -3, 29, 15, 0.13, 6.45);
  block(-30, 0, 13, 5, 0.23, 3.89);
  block(-56, 10, 14, 11, 0.05, 4.46);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 2; j++)
      box(P(-60 + i * 4.36, 7.69, -6.7 + j * 7), 4.07, 0.19, 5.16, 0x334b5b, new T.Euler(0.23, 0, 0), 1);
  const my = height(X + 36, Z - 4) - terrace;
  const M = (j, h) => P(36 + cos((j * TAU) / 3) * 1.54, my + h, -4 + sin((j * TAU) / 3) * 1.54);
  cyl(P(36, my - 1.51, -4), 3.64, 4.5, base);
  for (let k = 0; k < 6; k++)
    for (let j = 0; j < 3; j++) {
      const h = 3 * k,
        c = k % 2 ? 0xad5436 : white;
      rod(M(j, h), M(j, h + 3), 0.097, c);
      rod(M(j, h), M(j + 1, h + 3), 0.061, c);
      rod(M(j, h + 3), M(j + 1, h + 3), 0.073, c);
    }
  cyl(P(36, my + 18, -4), 1.98, 0.37, iron);
  cyl(P(36, my + 19.26, -4), 1.01, 2.19, 0x7195a3, 16, 1);
  cyl(P(36, my + 20.63, -4), 1.46, 0.72, 0x9c4427, 16, 0, 0.28);
  cyl(P(36, my + 21.23, -4), 0.19, 0.51, 0xff6037, 10, 2);
  detail.station(P, R);
  finishGroup('北岭 · 穹顶观测站');

  const edges = [];
  function chalet(x, z, ang, chapel = false, offset) {
    const w = chapel ? 12 : 8 + rand() * 5.7,
      d = chapel ? 21 : 10 + rand() * 7,
      h = chapel ? 7.8 : 4.2 + rand() * 2.4;
    const a = cos(ang),
      b = sin(ang);
    const land = (i, j) => detail.groundY(x + a * i + b * j, z - b * i + a * j);
    const profile = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => land((i * w) / 2, (j * d) / 2)));
    // Cut the uphill side into the slope. Deep hillside lots enter through
    // the lower storey instead of lifting the door above the street.
    const front = land(0, d / 2),
      street = land(0, d / 2 + 2.4);
    const ground = max(front + 0.39, street + 0.35, land(0, 0) - 0.52, max(...profile) - h + 1.95);
    const low = min(...profile, street) - 1.26;
    const entry = ground - street > 2.6 ? max(front, street) + 0.17 - ground : 0;
    const H = (i, y, j) => V(x + a * i + b * j, ground + y, z - b * i + a * j);
    const tint = chapel ? 0xd5c6aa : [0xa48870, 0x91745a, 0xc3a482, 0xb79872, 0x806952][idx++ % 5];
    const roof = chapel
      ? 0x55463a
      : [0x354748, 0x784633, 0x46433c, 0x4d555d, 0x67382c, 0x665748, 0x423d36][idx % 7];
    box(
      H(0, (low - ground) * 0.5, 0),
      w,
      ground - low,
      d,
      [0x645344, 0x635d4f, 0x534d44, 0x6d6050][idx % 4],
      ang,
      5
    );
    box(H(0, h * 0.5, 0), w, h, d, tint, ang, chapel ? 0 : 4);
    const slope = chapel ? 0.76 : 0.46;
    const gm = new T.BufferGeometry();
    gm.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [
          -w / 2,
          0,
          d / 2,
          w / 2,
          0,
          d / 2,
          0,
          (slope * w) / 2,
          d / 2,
          -w / 2,
          0,
          -d / 2,
          w / 2,
          0,
          -d / 2,
          0,
          (slope * w) / 2,
          -d / 2
        ],
        3
      )
    );
    gm.setIndex([0, 1, 2, 5, 4, 3]);
    gm.computeVertexNormals();
    add(gm, H(0, h, 0), V(1, 1, 1), ang, tint);
    const span = w / 2 + 0.95;
    for (const s of [-1, 1]) {
      box(
        H(s * span * 0.5, h + (w / 2 - span * 0.5) * slope + 0.05, 0),
        hypot(span, span * slope) + 0.22,
        0.42,
        d + 1.81,
        roof,
        new T.Euler(0, ang, -s * Math.atan(slope), 'YXZ'),
        3
      );
      for (let j = -1; j <= 1; j++)
        box(H((s * w) / 2, h * 0.57, j * d * 0.286), 0.129, h * 0.33, 1.61, 0x3a4241, ang);
      for (const k of [-1, 1])
        box(H(k * w * 0.27, h * 0.58, (s * d) / 2), 1.64, h * 0.34, 0.15, 0x414749, ang);
    }
    box(H(0, entry + 1.37, d / 2), 1.76, 2.8, 0.24, 0x5a4333, ang);
    box(H(-0.27 * w, h + 1.7, -0.18 * d), 0.83, 3.7, 1.05, 0x73615a, ang);
    detail.home({ H, w, d, h, slope, ang, chapel, offset, entry, land, ground });
    edges.push([x, z, Math.max(w, d) * 0.49]);
    for (let side of [-1, 1]) {
      box(H(0, h - 0.286, side * (d * 0.5 + 0.028)), w + 0.43, 0.143, 0.197, 0x594b39, ang);
      box(H(0, h + 0.59, side * (d * 0.5 + 0.036)), 1.45, 1.01, 0.136, 0x334443, ang);
      for (let j of [-1, 1]) {
        const cx = j * w * 0.27;
        box(H(cx, h * 0.406, side * (d * 0.5 + 0.08)), 2.014, 0.136, 0.336, 0x604837, ang);
        box(H(cx, h * 0.57, side * (d * 0.5 + 0.1)), 0.109, h * 0.34, 0.116, 0x574735, ang);
        box(H(cx, h * 0.57, side * (d * 0.5 + 0.12)), 1.71, 0.099, 0.126, 0x544836, ang);
        box(
          H(cx + 0.986 * j, h * 0.57, side * (d * 0.5 + 0.093)),
          0.436,
          h * 0.361,
          0.159,
          0x56573e,
          ang
        );
      }
    }
    if (!chapel) {
      box(H(0, entry + 2.95, d * 0.5 + 0.959), 4.2, 0.165, 2.3, roof, ang);
      for (let i of [-1, 1])
        box(H(i * 1.81, entry + 1.41, d * 0.5 + 1.795), 0.185, 2.88, 0.185, 0x51402e, ang);
    }
    if (chapel) {
      box(H(0, 6.97, 0.29 * d), 5.4, 14, 5.46, 0xcebea2, ang);
      cyl(H(0, 17.86, 0.29 * d), 4.64, 8.16, 0x42494d, 4, 0, 0.011, ang + 0.7854);
      for (const s of [-1, 1]) box(H(0, 11.57, 0.29 * d + s * 2.76), 1.88, 2.73, 0.15, shadow, ang);
      rod(H(0, 21.8, 0.29 * d), H(0, 23.57, 0.29 * d), 0.083, wood);
    }
  }
  // Follow the bends of the mountain road rather than crossing its centerline.
  const street = new T.CatmullRomCurve3(
    [
      [-1452, -775],
      [-1402, -890],
      [-1303, -961],
      [-1247, -975],
      [-1148, -994],
      [-1085, -1100]
    ].map(([x, z]) => V(x, 0, z))
  );
  function besideRoad(x, side, offset, church = false) {
    let t0 = 0.2,
      t1 = 0.8;
    for (let j = 0; j < 16; j++) {
      const t = (t0 + t1) / 2;
      if (street.getPoint(t).x < x) t0 = t;
      else t1 = t;
    }
    const t = (t0 + t1) / 2,
      p = street.getPoint(t),
      dir = street.getTangent(t);
    chalet(
      p.x - side * offset * dir.z,
      p.z + side * offset * dir.x,
      -atan2(dir.z, dir.x) + rand() * 0.23 - 0.115 + (side > 0 ? PI : 0),
      church,
      offset
    );
  }
  for (const side of [-1, 1])
    for (let j = -4; j <= 4; j++)
      besideRoad(-1250 + j * 25 + rand() * 4, side, 21 + rand() * 6, j === 0 && side === -1);
  for (const [x, s] of [
    [-71, -1],
    [-42, -1],
    [30, 1],
    [60, 1]
  ])
    besideRoad(-1250 + x, s, 49 + rand() * 5);
  finishGroup('谷地 · 松溪村');
  detail.finish();
  return edges;
}
