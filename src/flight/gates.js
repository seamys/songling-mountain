import { harborCourse } from '../world/harbor.js';
import { viaductCourse } from '../world/viaduct.js';
import { millCourse } from '../world/yard-plan.js';
import * as T from 'three';

// World metres. Each spawn looks along its first leg, using the quad's -Z forward.
export const courses = [
  {
    name: '镜湖 · 水上巡航',
    desc: '入门 · 10 门 · 湖面上方 9 米，保持高度飞过缓弯。',
    spawn: [-790, -142, -490, 0],
    width: 17,
    height: 12.5,
    points: [
      [-790, -142, -514],
      [-790, -142, -552],
      [-782, -142, -590],
      [-761, -142, -624],
      [-734, -142, -654],
      [-713, -142, -689],
      [-700, -142, -728],
      [-702, -142, -769],
      [-718, -142, -805],
      [-742, -142, -837]
    ]
  },
  {
    name: '山居 · 林冠环线',
    desc: '进阶 · 12 门 · 飞越屋脊，沿树梢爬升后回到露台上空。',
    spawn: [-7, 17, 13, 0],
    width: 10,
    height: 8,
    points: [
      [-7, 17, -5],
      [0, 21, -24],
      [21, 26, -32],
      [41, 30, -23],
      [47, 33, 1],
      [35, 35, 25],
      [10, 38, 40],
      [-18, 40, 43],
      [-43, 39, 31],
      [-54, 34, 7],
      [-47, 29, -15],
      [-23, 24, -10]
    ]
  },
  {
    name: '北岭 · 穹顶速降',
    desc: '挑战 · 15 门 · 绕过天文台西侧，沿山脊连续俯冲。',
    spawn: [177, 453, -2192, Math.PI / 2],
    width: 7.4,
    height: 6.4,
    points: [
      [154, 453, -2192],
      [128, 451, -2194],
      [105, 447, -2186],
      [90, 442, -2167],
      [90, 437, -2140],
      [99, 433, -2114],
      [94, 423, -2089],
      [79, 410, -2063],
      [52, 395, -2039],
      [23, 381, -2015],
      [3, 365, -1984],
      [-14, 351, -1951],
      [-38, 336, -1927],
      [-70, 314, -1905],
      [-84, 292, -1878]
    ]
  },
  harborCourse,
  viaductCourse,
  millCourse
];

const V = (...xyz) => new T.Vector3(...xyz),
  up = V(0, 1, 0);
const { abs, atan2, sin, cos, min, max } = Math;
const radius = 0.178; // propeller clearance, shared with the skid height in quad.js

// Local +Z faces the incoming pilot. Every gate of one course shares three
// batches, including the cloth pennants and the soft falloff around the tubes.
function arch(W, H, r, d) {
  function sheet() {
    const xyz = [],
      rgb = [],
      index = [],
      c = new T.Color();
    function face(a, b, e, f, col, edge = col) {
      const n = xyz.length / 3;
      xyz.push(...a, ...b, ...e, ...f);
      c.setHex(col);
      rgb.push(c.r, c.g, c.b, c.r, c.g, c.b);
      c.setHex(edge);
      rgb.push(c.r, c.g, c.b, c.r, c.g, c.b);
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    function geometry() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
      g.setIndex(index);
      g.computeBoundingSphere();
      return g;
    }
    return { face, geometry };
  }
  const frame = sheet(),
    tube = sheet(),
    halo = sheet();
  const coal = 0x10212b,
    white = 0xfff4da,
    orange = 0xff812c;
  for (const s of [-1, 1]) {
    for (const vertical of [true, false]) {
      const p = (u, v, z) => (vertical ? [s * (W + r * v), u, z] : [u, s * (H + r * v), z]);
      const L = vertical ? H : W + r;
      const strip = (batch, a, b, z, color, end = color) =>
        batch.face(p(-L, a, z), p(L, a, z), p(L, b, z), p(-L, b, z), color, end);
      strip(frame, 0, 1, d, coal, 0x273b46);
      strip(frame, 0, 1, -d, 0x250f16, 0x603028);
      strip(frame, 0.09, 0.19, -d - 0.006, 0xf33820);
      frame.face(p(-L, 1, d), p(L, 1, d), p(L, 1, -d), p(-L, 1, -d), 0x425462, coal);
      tube.face(p(-L, 0, d), p(L, 0, d), p(L, 0, -d), p(-L, 0, -d), 0xffffff, 0x8399a1);
      if (!vertical)
        for (const k of [-L, L]) {
          frame.face(p(k, 0, d), p(k, 1, d), p(k, 1, -d), p(k, 0, -d), coal);
        }
      const n = Math.round(L / r),
        pitch = (L * 2 - r * 0.54) / n;
      for (let j = 0; j < n; j++) {
        const u = -L + j * pitch,
          v = u + 0.53 * pitch;
        frame.face(
          p(u, 0.36, d + 0.004),
          p(v, 0.36, d + 0.004),
          p(v + 0.54 * r, 0.87, d + 0.004),
          p(u + 0.54 * r, 0.87, d + 0.004),
          j % 2 ? white : orange
        );
      }
      strip(tube, 0, 0.27, d + 0.008, 0xffffff);
      strip(tube, 0.93, 1, d + 0.008, 0xd1edfa);
      strip(halo, 0.14, -1.42, d + 0.012, 0xffffff, 0);
      strip(halo, 0.14, 1.72, d + 0.012, 0xffffff, 0);
    }
    // Fold the fabric into shallow waves. Two chevrons point into the opening.
    const flag = (a, b, z = 0) => [
      s * (W + r * (1 + 3.9 * a)),
      r * (4 * b - 0.21 * a),
      0.12 * r * sin(a * 8 + s) + z
    ];
    for (let j = 0; j < 16; j++) {
      const a = j / 16,
        b = (j + 1) / 16,
        h = (x) => 1 - 0.56 * x * x;
      frame.face(
        flag(a, h(a)),
        flag(b, h(b)),
        flag(b, -h(b)),
        flag(a, -h(a)),
        j % 8 < 4 ? 0x203d4d : 0x294959,
        coal
      );
      tube.face(flag(a, h(a)), flag(b, h(b)), flag(b, h(b) - 0.1), flag(a, h(a) - 0.1), 0xffffff);
    }
    for (const a of [0.08, 0.4])
      for (const k of [-1, 1]) {
        tube.face(
          flag(a, 0, 0.12),
          flag(a + 0.13, 0, 0.12),
          flag(a + 0.43, k * 0.42, 0.12),
          flag(a + 0.3, k * 0.42, 0.12),
          0xffffff
        );
      }
  }
  return [frame.geometry(), tube.geometry(), halo.geometry()];
}

export function createCourse(scene) {
  const track = new T.Group();
  track.name = '山谷穿门赛';
  const localA = V(),
    localB = V(),
    crossing = V(),
    toward = V(),
    forward = V();
  const impact = { fraction: 0, normal: V() };
  const ray = new T.Ray(),
    contact = V(),
    gates = [],
    rails = [];
  let passed = 0,
    W = 0,
    H = 0,
    geometries = [],
    materials = [];
  function dispose() {
    track.removeFromParent();
    track.clear();
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    gates.length = rails.length = passed = 0;
    geometries = [];
    materials = [];
  }
  function highlight() {
    for (let i = 0; i < gates.length; i++) {
      const { node, frame, tube, halo } = gates[i],
        n = i - passed;
      node.visible = n >= 0;
      frame.material = materials[n === 0 ? 0 : 1];
      tube.material = materials[n === 0 ? (i === gates.length - 1 ? 3 : 2) : n === 1 ? 4 : 5];
      halo.visible = n === 0;
      halo.material = materials[i === gates.length - 1 ? 7 : 6];
    }
  }
  function reset(index) {
    dispose();
    const course = Number.isInteger(index) && courses[index];
    if (!course) return;
    W = course.width * 0.5;
    H = course.height * 0.5;
    const r = course.height * 0.054,
      d = 0.34 * r;
    geometries = arch(W, H, r, d);
    const paint = (color, power = 1, glow = false) =>
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(power),
        side: T.DoubleSide,
        vertexColors: true,
        toneMapped: false,
        transparent: glow,
        depthWrite: !glow,
        blending: glow ? T.AdditiveBlending : T.NormalBlending,
        opacity: glow ? 0.34 : 1
      });
    materials = [
      paint(0xffffff),
      paint(0xffffff, 0.26),
      paint(0x37fff5, 1.75),
      paint(0xffbc41, 1.85),
      paint(0x99e4e8, 0.58),
      paint(0x92b2bb, 0.27),
      paint(0x1ce3d4, 1, true),
      paint(0xff9221, 1, true)
    ];
    for (const s of [-1, 1]) {
      const x = s * (W + r * 0.5),
        y = s * (H + r * 0.5);
      rails.push(
        new T.Box3(V(x - r * 0.5, -H, -d), V(x + r * 0.5, H, d)).expandByScalar(radius),
        new T.Box3(V(-W - r, y - r * 0.5, -d), V(W + r, y + r * 0.5, d)).expandByScalar(radius)
      );
    }
    const points = course.points.map((p) => V(...p));
    points.forEach((point, i) => {
      const last = i === points.length - 1;
      const entry = point
        .clone()
        .sub(i ? points[i - 1] : V(...course.spawn))
        .normalize();
      const dir = last ? entry : points[i + 1].clone().sub(point).normalize().add(entry).normalize();
      const right = V().crossVectors(dir, up).normalize(),
        top = V().crossVectors(right, dir);
      const node = new T.Group();
      node.name = last ? '终点门' : '竞速门 ' + (i + 1);
      node.position.copy(point);
      node.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, top, dir.clone().negate()));
      const [frame, tube, halo] = geometries.map((g) => new T.Mesh(g, materials[0]));
      node.add(frame, tube, halo);
      track.add(node);
      gates.push({ point, dir, inverse: node.quaternion.clone().invert(), node, frame, tube, halo });
    });
    highlight();
    scene.add(track);
  }
  // Sweep the whole frame segment against the four expanded rails. This also
  // catches a sideways graze, or a fast overshoot that ends beyond the gate.
  function step(before, after) {
    const g = gates[passed];
    if (!g) return '';
    localA.subVectors(before, g.point).applyQuaternion(g.inverse);
    localB.subVectors(after, g.point).applyQuaternion(g.inverse);
    if (min(localA.z, localB.z) > 0.5 || max(localA.z, localB.z) < -0.5) return '';
    ray.origin.copy(localA);
    ray.direction.subVectors(localB, localA);
    const len2 = ray.direction.lengthSq();
    if (!len2) return '';
    ray.direction.normalize();
    // Resolve the nearest rail, including sideways approaches to a rotated
    // gate. Keep enough clearance that backing away never triggers a new hit.
    let nearest = Infinity;
    for (const box of rails) {
      if (box.containsPoint(localA)) {
        if (!box.containsPoint(localB)) continue;
        nearest = 0;
        impact.normal.copy(ray.direction).negate();
        break;
      }
      if (!ray.intersectBox(box, contact)) continue;
      const d = contact.distanceToSquared(localA);
      if (d > len2 || d >= nearest) continue;
      nearest = d;
      const n = impact.normal.set(0, 0, 0);
      for (const axis of ['x', 'y', 'z']) {
        if (abs(contact[axis] - box.min[axis]) < 1e-6) n[axis] = -1;
        else if (abs(contact[axis] - box.max[axis]) < 1e-6) n[axis] = 1;
      }
      n.normalize();
    }
    if (Number.isFinite(nearest)) {
      impact.fraction = max(0, (Math.sqrt(nearest) - 0.025) / Math.sqrt(len2));
      impact.normal.applyQuaternion(g.node.quaternion);
      return 'hit';
    }
    const eps = 1e-7;
    const ahead = localA.z > eps && localB.z <= eps,
      reverse = localA.z < -eps && localB.z >= -eps;
    if (!ahead && !reverse) return '';
    crossing.lerpVectors(localA, localB, localA.z / (localA.z - localB.z));
    const inside = abs(crossing.x) < W - radius && abs(crossing.y) < H - radius;
    if (reverse) return inside ? 'miss' : '';
    if (!inside) return 'miss';
    passed++;
    highlight();
    return passed === gates.length ? 'finish' : 'gate';
  }
  function info(position, quaternion) {
    const g = gates[passed],
      total = gates.length;
    if (!g) return { passed, total, distance: 0, bearing: 0, behind: false };
    toward.subVectors(g.point, position);
    forward.set(0, 0, -1).applyQuaternion(quaternion);
    const a = atan2(toward.x, -toward.z) - atan2(forward.x, -forward.z);
    return {
      passed,
      total,
      distance: toward.length(),
      bearing: atan2(sin(a), cos(a)),
      behind: toward.dot(g.dir) < -1e-7
    };
  }
  return { reset, step, info, dispose, impact };
}
