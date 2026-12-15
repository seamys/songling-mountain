import * as T from 'three';
import { stream } from '../core/generation.js';
import { waterY } from './height.js';

const originX = -400,
  originZ = -626;
const point = (x, y, z) => [originX + x, waterY + y, originZ + z];
const rightAngle = Math.PI / 2;
export const harborPad = ['东湾', originX - 91, originZ - 21, -1.98, 7.6];
export const harborCourse = {
  name: '东湾 · 船坞穿行',
  desc: '进阶 · 16 门 · 穿过船棚，翻越仓顶，贴水钻入第二座船坞。',
  spawn: [...point(-103, 5, 0), -rightAngle],
  width: 7.6,
  height: 5.6,
  points: [
    point(-80, 5, 0),
    point(-57, 4.8, 0),
    point(-34, 4.6, 0),
    point(-10, 6.7, -7),
    point(7, 11, -25),
    point(27, 13, -43),
    point(51, 10, -48),
    point(73, 6, -39),
    point(82, 4.3, -20),
    point(82, 4.2, 2),
    point(82, 4.8, 24),
    point(73, 6, 46),
    point(53, 10, 57),
    point(29, 7, 57),
    point(7, 4.5, 46),
    point(-21, 4.5, 34)
  ]
};

// Index only solid features. The sphere touches the actual pitched roof planes,
// truss chords and the individual supports rather than a box around the shed.
function obstacles() {
  const cells = new Map(),
    grid = (v) => Math.floor(v / 8),
    key = (i, j) => i * 100 + j;
  function add(matrix, round) {
    const inverse = matrix.clone().invert().elements;
    const m = matrix.elements;
    const reach = (row) =>
      (Math.abs(m[row]) + Math.abs(m[row + 4]) + Math.abs(m[row + 8])) * 0.5 + 0.178;
    const bound = {
      inverse,
      round,
      w: Math.hypot(m[0], m[1], m[2]),
      h: Math.hypot(m[4], m[5], m[6]),
      d: Math.hypot(m[8], m[9], m[10])
    };
    const dx = reach(0),
      dz = reach(2);
    for (let i = grid(m[12] - dx); i <= grid(m[12] + dx); i++)
      for (let j = grid(m[14] - dz); j <= grid(m[14] + dz); j++) {
        const id = key(i, j);
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(bound);
      }
  }
  function solid(x, y, z) {
    x -= originX;
    y -= waterY;
    z -= originZ;
    if (x < -110 || x > 118 || z < -86 || z > 89 || y > 32 || y < -0.5) return false;
    const list = cells.get(key(grid(x), grid(z)));
    if (!list) return false;
    for (const { inverse: m, round, w, h, d } of list) {
      const dy = Math.max(0, Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) - 0.5) * h;
      if (dy > 0.178) continue;
      const u = m[0] * x + m[4] * y + m[8] * z + m[12],
        v = m[2] * x + m[6] * y + m[10] * z + m[14];
      const horizontal = round
        ? Math.max(0, Math.sqrt(u * u + v * v) - 0.5) ** 2 * w * w
        : (Math.max(0, Math.abs(u) - 0.5) * w) ** 2 + (Math.max(0, Math.abs(v) - 0.5) * d) ** 2;
      if (horizontal + dy * dy <= 0.178 ** 2) return true;
    }
    return false;
  }
  return { add, solid };
}

// Keel, chines, gunwales and an inset interior, open at the top. Station
// heights sweep upward towards the bow. All skiffs share this one mesh.
function skiff() {
  const positions = [],
    colors = [],
    faces = [];
  const stations = [
    [-3, 0.77, 0.05],
    [-1.9, 0.94, 0.01],
    [0, 1, 0],
    [1.5, 0.87, 0.05],
    [2.53, 0.4, 0.17],
    [3, 0.035, 0.28]
  ];
  for (const [x, w, rise] of stations) {
    const section = [
      [0.04, 0, 0.42],
      [0.56, 0.24, 0.56],
      [0.89, 0.77, 0.96],
      [0.89, 0.86, 1.28],
      [0.81, 0.86, 1.4],
      [0.61, 0.41, 0.62],
      [0, 0.41, 0.62]
    ];
    const full = [...section.slice(0, -1).map(([u, v, k]) => [-u, v, k]), ...section.reverse()];
    for (const [z, y, t] of full) {
      positions.push(x, y + rise, z * w);
      colors.push(t, t, t);
    }
  }
  for (let i = 0; i < stations.length - 1; i++)
    for (let j = 0; j < 12; j++) {
      const a = i * 13 + j;
      faces.push(a, a + 13, a + 14, a, a + 14, a + 1);
    }
  for (const start of [0, 65])
    for (let j = 0; j < 6; j++)
      faces.push(
        start + j,
        start + 12 - j,
        start + j + 1,
        start + j + 1,
        start + 12 - j,
        start + 11 - j
      );
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

function timber(map) {
  const material = new T.MeshLambertMaterial({ map: map ?? null });
  if (map)
    material.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec2 boardOffset; varying float timberHeight;\n' +
        s.vertexShader.replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\nboardOffset=fract(float(gl_InstanceID)*vec2(.739,.217)); timberHeight=(instanceMatrix*vec4(position,1.)).y;'
        );
      s.fragmentShader =
        'varying vec2 boardOffset; varying float timberHeight;\n' +
        s.fragmentShader.replace(
          '#include <map_fragment>',
          'vec3 grain=texture2D(map,fract(vMapUv*vec2(.78,.27)+boardOffset)).rgb; diffuseColor.rgb*=clamp(.58+grain*2.8,.6,1.35)*mix(vec3(.39,.53,.51),vec3(1.),smoothstep(.43,.64,timberHeight+grain.r*.27));'
        );
    };
  return material;
}

export function harbor(scene, sample, assets = {}) {
  const random = stream('shoreline', originX, originZ);
  const root = new T.Group();
  root.position.set(originX, waterY, originZ);
  root.name = '东湾 · 木船修造场';
  scene.add(root);
  const details = new T.Group();
  root.add(details);
  // Board undersides always sit on a backing slab. Their hidden faces and
  // the invisible bottom caps on small hardware need no rasterization.
  const board = new T.BoxGeometry(),
    cap = new T.CylinderGeometry(0.5, 0.5, 1, 6);
  board.setIndex([...board.index.array.slice(0, 18), ...board.index.array.slice(24)]);
  cap.setIndex(Array.from(cap.index.array.slice(0, 54)));
  const cube = new T.BoxGeometry(),
    log = new T.CylinderGeometry(0.5, 0.5, 1, 8);
  const grain = timber(assets.walnut),
    metal = new T.MeshStandardMaterial({ roughness: 0.69, metalness: 0.16 });
  // Project a continuous wash of wear across the metal roof panels.
  if (assets.walnut)
    metal.onBeforeCompile = (s) => {
      s.uniforms.harborWear = { value: assets.walnut };
      s.vertexShader =
        'varying vec3 harborP;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nharborP=(instanceMatrix*vec4(position,1.)).xyz;'
        );
      s.fragmentShader =
        'varying vec3 harborP;uniform sampler2D harborWear;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
       vec2 wearUV=vec2(dot(harborP,vec3(.082,.027,.013)),dot(harborP,vec3(.017,.065,.079)));
       vec3 patina=texture2D(harborWear,fract(wearUV)).rgb;
       diffuseColor.rgb*=clamp(.77+patina*1.92,.77,1.33);
    `
        );
    };
  const batches = [];
  function layer(name, geometry, material, near = false) {
    const batch = { name, geometry, material, near, items: [] };
    batches.push(batch);
    return batch;
  }
  const wood = layer('梁与木台', cube, grain),
    paint = layer('屋顶与船厂', cube, metal),
    posts = layer('系泊桩', log, grain),
    hulls = layer(
      '渔船',
      skiff(),
      new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
    ),
    planks = layer('木板与壁板', board, grain, true),
    trim = layer('铆条与索具', cube, metal, true),
    cans = layer('浮标与缆桩', cap, metal, true),
    rings = layer('护舷与救生圈', new T.TorusGeometry(0.35, 0.115, 4, 11), metal, true);
  const collisions = obstacles();
  const p = new T.Vector3(),
    q = new T.Quaternion(),
    scale = new T.Vector3(),
    mat = new T.Matrix4();
  const up = new T.Vector3(0, 1, 0),
    v = new T.Vector3();
  const iron = 0x303c3f,
    ivory = 0xe7dabb,
    teak = 0x977455,
    tar = 0x443a34,
    green = 0x405e58,
    oxide = 0x92432f,
    orange = 0xe0752e,
    ochre = 0xc5994b,
    light = 0xa18668;
  const sides = [-1, 1];
  function frame(x, z, yaw = 0) {
    const center = new T.Vector3(x, 0, z),
      rotation = new T.Quaternion().setFromAxisAngle(up, yaw);
    function put(batch, a, b, c, w, h, d, color, solid = false, brightness = 1) {
      p.set(a, b, c).applyQuaternion(rotation).add(center);
      mat.compose(p, q.premultiply(rotation), scale.set(w, h, d));
      batch.items.push([mat.clone(), new T.Color(color).multiplyScalar(brightness)]);
      if (solid) collisions.add(mat, batch.geometry === log || batch.geometry === cap);
    }
    function box(batch, a, b, c, w, h, d, color, solid = false, brightness = 1, rx = 0, rz = 0) {
      q.setFromEuler(new T.Euler(rx, 0, rz));
      put(batch, a, b, c, w, h, d, color, solid, brightness);
    }
    function beam(start, end, size, color, batch = trim, solid = false) {
      v.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
      const length = v.length();
      q.setFromUnitVectors(up, v.normalize());
      put(
        batch,
        (start[0] + end[0]) / 2,
        (start[1] + end[1]) / 2,
        (start[2] + end[2]) / 2,
        size,
        length,
        size,
        color,
        solid
      );
    }
    function pile(a, c, top, width = 0.31) {
      p.set(a, 0, c).applyQuaternion(rotation).add(center);
      const base = Math.min(-0.45, sample(p.x + originX, p.z + originZ) - waterY - 0.37);
      box(posts, a, (top + base) * 0.5, c, width, top - base, width, tar, true);
      box(cans, a, top - 0.12, c, width + 0.036, 0.105, width + 0.036, iron);
    }
    return { box, beam, pile };
  }

  // The high pier deck clears both the water displacement and the fenders.
  // An underlying slab keeps the dock readable when distant planks are culled.
  function dock(f, x, z, length, width, level = 1.24) {
    const { box, pile } = f;
    box(wood, x, level - 0.18, z, length, 0.31, width, teak, true, 0.71);
    const boards = Math.ceil(length / 0.34),
      pitch = length / boards;
    for (let i = 0; i < boards; i++)
      box(
        planks,
        x - length * 0.5 + (i + 0.5) * pitch,
        level - 0.031,
        z,
        pitch - 0.015,
        0.082,
        width + random() * 0.035,
        light,
        false,
        0.78 + 0.33 * random()
      );
    const bays = Math.ceil(length / 5);
    for (const s of sides) {
      const side = z + s * (width * 0.5 - 0.2);
      box(wood, x, level - 0.43, side, length, 0.37, 0.32, tar, true);
      for (let j = 0; j <= bays; j++) {
        const a = x + (j / bays - 0.5) * (length - 0.48);
        pile(a, side, level + 0.18 + random() * 0.17);
        if (j % 3 === 1)
          box(
            rings,
            a,
            level - 0.45,
            side + s * 0.32,
            0.97,
            0.97,
            0.91,
            0x232728,
            false,
            1,
            0,
            0.21 * random()
          );
      }
    }
  }
  function roof(f, length, depth, eaves, pitch, tint) {
    const { box } = f,
      half = depth / 2,
      rise = half * pitch,
      len = Math.hypot(half, rise);
    for (const s of sides) {
      const angle = s * Math.atan(pitch);
      box(paint, 0, eaves + rise * 0.5, s * half * 0.5, length, 0.21, len + 0.03, tint, true, 1, angle);
      box(wood, 0, eaves - 0.12, s * (half - 0.11), length, 0.32, 0.21, tar, true);
      box(trim, 0, eaves + 0.027, s * half, length, 0.12, 0.16, iron);
      const n = Math.round(length / 0.83);
      for (let i = 0; i <= n; i++)
        box(
          trim,
          length * (i / n - 0.5),
          eaves + rise * 0.5 + 0.13,
          s * half * 0.5,
          0.047,
          0.085,
          len,
          iron,
          false,
          0.9 + random() * 0.21,
          angle
        );
      for (const side of sides)
        box(
          trim,
          side * length * 0.5,
          eaves + rise * 0.5,
          s * half * 0.5,
          0.15,
          0.32,
          len + 0.14,
          ivory,
          false,
          0.8,
          angle
        );
    }
    box(paint, 0, eaves + rise + 0.085, 0, length + 0.17, 0.23, 0.4, iron, true);
  }

  // A trussed open repair slip. Its posts have individual footings and the
  // loft windows sit above the passage, leaving the full gate mouth clear.
  function shed(x, z, yaw, color) {
    const f = frame(x, z, yaw),
      { box, pile, beam } = f;
    roof(f, 32, 19, 9.1, 0.29, color);
    for (const s of sides) {
      const side = 7.6 * s;
      dock(f, 0, side, 36, 3.1);
      box(wood, 0, 8.53, side, 30, 0.49, 0.49, tar, true);
      box(wood, 0, 6.78, side, 30, 0.22, 0.32, teak, true);
      box(paint, 0, 7.67, side + s * 0.25, 29.7, 1.57, 0.09, 0x475959, true);
      for (let k = -19; k <= 19; k++)
        box(trim, k * 0.74, 7.67, side + s * 0.26, 0.065, 1.65, 0.15, ivory, false, 0.65);
      for (let k = -2; k <= 2; k++) {
        const a = k * 7.4;
        pile(a, side, 9.81, 0.51);
        box(trim, a, 1.65, side, 0.59, 0.73, 0.59, iron);
        for (const dy of [1.56, 5.9, 8.07]) box(trim, a, dy, side, 0.62, 0.136, 0.61, 0x202427);
        beam([a, 6.12, side], [a, 8.78, side - s * 2.31], 0.31, teak, wood, true);
        beam([a, 9.66, side], [a, 11.69, 0], 0.27, tar, wood, true);
        beam([a, 8.7, side * 0.66], [a, 11, side * 0.31], 0.17, teak, wood, true);
        if (k < 2) beam([a, 5.08, side], [a + 2.06, 6.78, side], 0.22, tar, wood, true);
        if (k > -2) beam([a, 5.08, side], [a - 2.06, 6.78, side], 0.22, tar, wood, true);
        if (k % 2 === 0) {
          box(wood, a + 0.32, 2.75, side - s * 0.36, 1.14, 1.31, 0.12, green);
          box(rings, a + 0.32, 2.75, side - s * 0.5, 1.14, 1.14, 0.87, orange);
        }
      }
      for (let j = -3; j <= 3; j++) {
        const h = 3.19 - Math.abs(j) * 0.64;
        box(
          planks,
          14.92 * s,
          8.67 + h * 0.5,
          j * 2.17,
          0.16,
          h,
          2.16,
          color,
          true,
          0.78 + 0.23 * random()
        );
        if (Math.abs(j) < 3) box(trim, 15.06 * s, 9.51, 2.17 * j, 0.16, 0.83, 2.04, 0x293637);
      }
      // Cream lintel, faded signal markings and enclosed inspection lights.
      box(paint, 15.09 * s, 8.72, 0, 0.24, 0.51, 15.5, ivory, true);
      for (let j = -6; j <= 6; j++)
        box(trim, 15.226 * s, 8.72, j * 1.12, 0.05, 0.47, 0.53, oxide, false, 1, 0.35);
      for (const k of sides) {
        box(trim, 15.23 * s, 8.46, 5.3 * k, 0.32, 0.32, 0.97, iron);
        box(trim, 15.41 * s, 8.46, 5.3 * k, 0.06, 0.2, 0.8, 0xffc783);
      }
    }
    for (let k = -2; k <= 2; k++) {
      const a = k * 7.4;
      box(wood, a, 8.7, 0, 0.48, 0.48, 16, tar, true);
      box(wood, a, 10.19, 0, 0.25, 2.96, 0.25, teak, true);
      for (const s of sides) box(trim, a, 8.37, s * 3.4, 0.31, 0.13, 1.43, 0xc9c9af);
    }
  }
  function storehouse(x, z, w, d, h, yaw, siding, roofColor) {
    const f = frame(x, z, yaw),
      { box } = f;
    dock(f, 0, 0, w + 3.2, d + 3.4);
    const eaves = h + 1.24;
    box(wood, 0, 1.24 + h / 2, 0, w, h, d, siding, true);
    const cap = Math.round(d / 0.34);
    for (const s of sides) {
      for (let j = 0; j < cap; j++) {
        const u = d * ((j + 0.5) / cap - 0.5),
          height = h + 0.23 + (d * 0.5 - Math.abs(u)) * 0.39;
        box(
          planks,
          s * (w / 2 + 0.022),
          1.24 + height / 2,
          u,
          0.09,
          height,
          d / cap - 0.013,
          siding,
          true,
          0.76 + 0.34 * random()
        );
      }
      const edge = s * (w * 0.5 + 0.126);
      // Sliding timber doors, attic vent grilles and corrugated canopies.
      box(wood, edge, 2.73, 0, 0.19, 3.05, 4.74, tar, true);
      box(trim, edge + 0.14 * s, 2.73, -1.16, 0.16, 2.95, 2.2, green);
      box(trim, edge + 0.14 * s, 2.73, 1.16, 0.16, 2.95, 2.2, green);
      for (const a of sides) {
        box(trim, edge + 0.24 * s, 2.73, a * 2.21, 0.1, 3.06, 0.16, ivory);
        box(trim, edge + 0.24 * s, 2.73, a * 1.19, 0.1, 3.39, 0.11, teak, false, 1, a * 0.6);
        box(trim, edge + 0.26 * s, 3.74, a * 1.19, 0.09, 0.57, 1.67, 0x273935);
      }
      box(trim, edge + 0.48 * s, 4.41, 0, 1.23, 0.115, 5.42, iron, true, 1, 0, -s * 0.17);
      box(trim, edge, eaves + 0.69, 0, 0.18, 1.04, 2.06, iron);
      for (let j = -2; j <= 2; j++)
        box(trim, edge + 0.14 * s, eaves + 0.69 + j * 0.177, 0, 0.13, 0.078, 1.89, ivory, false, 0.78);
      for (const a of sides) box(trim, edge, eaves - h * 0.5, a * (d * 0.5 - 0.14), 0.18, h, 0.19, tar);
      const n = Math.floor(w / 0.4);
      for (let i = 0; i < n; i++)
        box(
          planks,
          w * ((i + 0.5) / n - 0.5),
          1.24 + h / 2,
          s * (d / 2 + 0.04),
          w / n - 0.012,
          h,
          0.1,
          siding,
          false,
          0.81 + 0.23 * random()
        );
      box(wood, 0, 1.41, s * (d / 2 + 0.13), w, 0.26, 0.12, tar);
      box(wood, 0, eaves - 0.13, s * (d / 2 + 0.13), w, 0.31, 0.14, tar);
      for (const side of sides) {
        const a = side * w * 0.32,
          b = d * 0.5 + 0.145;
        box(trim, a, 1.28 + h * 0.53, s * b, w * 0.217, 1.67, 0.12, ivory);
        for (let j = -1; j <= 1; j++)
          box(
            trim,
            a + j * w * 0.067,
            1.28 + h * 0.53,
            s * (b + 0.06),
            w * 0.063,
            1.47,
            0.063,
            0x31484a
          );
        box(trim, a, 1.28 + h * 0.59, s * (b + 0.1), w * 0.217, 0.066, 0.08, ivory);
        box(trim, a, 0.42 + h * 0.53, s * (b + 0.13), w * 0.23, 0.12, 0.34, tar);
      }
      box(wood, 0, 2.61, s * (d / 2 + 0.16), 3.28, 2.78, 0.14, tar, true);
      box(planks, -0.82, 2.62, s * (d / 2 + 0.26), 1.59, 2.73, 0.1, green);
      box(trim, 0, 4.1, s * (d / 2 + 0.2), 4.15, 0.13, 0.23, iron);
    }
    roof(f, w + 1.34, d + 1.44, eaves, 0.39, roofColor);
    box(wood, -w * 0.33, eaves + 1.08, 1.1, 0.55, 3.05, 0.6, tar, true);
    box(trim, -w * 0.33, eaves + 2.6, 1.1, 0.76, 0.17, 0.77, iron);
  }
  function boat(x, z, angle, color) {
    const { box, beam } = frame(x, z, angle);
    box(hulls, 0, -0.29, 0, 1, 1, 1, color);
    for (const [a, w] of [
      [-2.3, 1.41],
      [-0.9, 1.63],
      [0.52, 1.62],
      [1.74, 1.26],
      [2.53, 0.66]
    ]) {
      box(planks, a, 0.4, 0, 0.31, 0.11, w, light);
      boxProxy(a, 0.21, 0, 1.33, 0.69, w);
    }
    function boxProxy(a, b, c, w, h, d) {
      p.set(a, b, c)
        .applyAxisAngle(up, angle)
        .add(v.set(x, 0, z));
      mat.compose(p, q.setFromAxisAngle(up, angle), scale.set(w, h, d));
      collisions.add(mat, false);
    }
    box(trim, -3.04, 0.55, 0, 0.42, 0.63, 0.46, iron, true);
    box(trim, -3.04, 0.73, 0, 0.43, 0.08, 0.47, ivory);
    for (const side of sides) {
      beam([-0.87, 0.51, side * 0.68], [1.62, 0.51, side * 0.68], 0.054, light);
      box(cans, 0.34, 0.28, side * 0.89, 0.18, 0.46, 0.18, ivory);
    }
  }
  function cargo(x, z, count) {
    const { box } = frame(x, z, (random() - 0.5) * 0.065);
    for (let i = 0; i < count; i++) {
      const a = i * 1.15,
        b = 1.67;
      if (random() < 0.48) {
        box(wood, a + 0.04, b + 0.77, 0.03, 0.97, 0.68, 0.78, random() < 0.5 ? green : teak, true);
        box(trim, a + 0.04, b + 1.1, 0.03, 1.01, 0.067, 0.8, iron);
      }
      const tint = random() < 0.35 ? green : teak;
      box(wood, a, b, 0, 1.07, 0.86, 0.86, tint, true);
      for (const s of sides) {
        box(trim, a + s * 0.34, b, 0, 0.068, 0.88, 0.89, iron);
        box(trim, a, b + 0.1, s * 0.432, 0.37, 0.18, 0.021, ivory);
      }
    }
    box(cans, -1.04, 1.79, 0, 0.78, 1.1, 0.78, oxide, true);
    for (const dy of [1.41, 1.94, 2.31]) box(cans, -1.04, dy, 0, 0.81, 0.067, 0.81, iron);
  }

  function lightTower() {
    const f = frame(-78, 11.4),
      { box, beam } = f;
    dock(f, 0, 0, 6, 6);
    box(posts, 0, 1.87, 0, 4.4, 1.36, 4.4, 0x777367, true);
    for (let i = 0; i < 5; i++) {
      const d = 3.5 - i * 0.24;
      box(posts, 0, 3.53 + i * 2, 0, d, 2.02, d, i % 2 === 0 ? oxide : ivory, true);
      box(cans, 0, 4.5 + i * 2, 0, d + 0.08, 0.13, d + 0.08, tar);
      box(trim, -d * 0.5, 3.51 + i * 2, 0, 0.12, 0.8, 0.35, iron);
    }
    box(posts, 0, 12.62, 0, 4.3, 0.31, 4.3, iron, true);
    box(posts, 0, 13.72, 0, 2.26, 1.92, 2.26, 0x435b59, true);
    box(posts, 0, 14.82, 0, 2.91, 0.34, 2.91, oxide, true);
    box(cans, 0, 15.18, 0, 1.87, 0.42, 1.87, iron, true);
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6,
        b = a + Math.PI / 6,
        r = 1.97;
      const x = r * Math.cos(a),
        z = r * Math.sin(a);
      box(trim, x, 13.31, z, 0.065, 1.18, 0.065, iron);
      beam([x, 13.87, z], [r * Math.cos(b), 13.87, r * Math.sin(b)], 0.06, iron);
      box(trim, x * 0.58, 13.72, z * 0.58, 0.08, 1.94, 0.08, ivory);
    }
    for (const s of sides)
      beam([-0.56 * s, 2.64, -1.83], [-0.56 * s, 12.56, -1.37], 0.076, iron, trim, true);
    for (let j = 0; j < 27; j++)
      box(trim, 0, 2.73 + j * 0.37, -1.83 + j * 0.017, 1.12, 0.05, 0.06, iron);
    box(trim, 0, 16.45, 0, 0.11, 2.35, 0.11, iron, true);
    box(trim, 0, 17.36, 0, 0.32, 0.38, 0.32, orange);
  }
  function derrick() {
    const { box, beam } = frame(47, 10, -0.58);
    box(posts, 0, 1.92, 0, 2.46, 1.56, 2.46, tar, true);
    box(posts, 0, 4.01, 0, 1.26, 3.39, 1.26, ochre, true);
    box(paint, -0.93, 6.1, 0, 3.96, 1.03, 2.1, ochre, true);
    box(paint, -2.13, 7.01, 0, 1.81, 1.5, 2.18, iron, true);
    for (const s of sides) {
      const c = s * 0.61;
      beam([0, 6.31, c], [10, 14.06, c], 0.21, ochre, paint, true);
      beam([0, 7.77, c], [10, 14.06, c], 0.15, ochre, paint, true);
      for (let i = 0; i < 10; i++) {
        const h = (n) => (n % 2 === 0 ? 6.31 + 0.775 * n : 7.77 + 0.629 * n);
        beam([i, h(i), c], [i + 1, h(i + 1), c], 0.093, iron);
      }
      beam([-2.5, 7.41, c], [0, 11.86, c], 0.18, ochre, paint, true);
      beam([0, 11.86, c], [10, 14.06, c], 0.072, iron, trim, true);
    }
    box(paint, 10, 14.07, 0, 0.46, 0.55, 1.53, iron, true);
    box(trim, 10, 10.91, 0, 0.061, 6.38, 0.061, iron, true);
    box(cans, 10, 7.72, 0, 0.61, 0.72, 0.61, ochre, true);
    box(rings, 10, 7.11, 0, 0.87, 0.92, 1, iron);
  }
  function rack(x, z) {
    const { box, beam } = frame(x, z);
    for (const a of [-4, 4]) box(wood, a, 3.23, 0, 0.18, 4.11, 0.18, teak, true);
    box(wood, 0, 5.19, 0, 8.61, 0.16, 0.18, tar, true);
    for (let i = 0; i < 5; i++) {
      const b = 5.09 - i * 0.62;
      let last = [-4, b, 0];
      for (let j = 1; j <= 10; j++) {
        const next = [-4 + j * 0.8, b - 0.66 * Math.sin((j * Math.PI) / 10), 0];
        beam(last, next, 0.036, green);
        if (i !== 4) {
          beam(last, [next[0], next[1] - 0.62, 0], 0.027, ivory);
          beam(next, [last[0], last[1] - 0.62, 0], 0.022, green);
        }
        if (!i) box(cans, next[0], next[1], 0, 0.16, 0.17, 0.16, orange);
        last = next;
      }
    }
  }
  function boom(x, z, dx, dz, n) {
    const { beam, box } = frame(x, z);
    let last = [0, 0.274, 0];
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        a = dx * t + 0.3 * Math.sin(t * 7),
        b = dz * t + 2 * Math.sin(t * 4);
      const next = [a, 0.24 + random() * 0.1, b];
      if (j) beam(last, next, 0.061, tar, trim, true);
      box(cans, a, 0.19, b, 0.57, 0.75, 0.57, j % 3 === 1 ? ivory : orange, true);
      box(cans, a, 0.43, b, 0.591, 0.084, 0.591, iron);
      if (j === 0 || j === n) {
        box(paint, a, 1.01, b, 0.14, 1.93, 0.14, iron, true);
        box(trim, a, 1.73, b, 0.41, 0.5, 0.41, orange);
      }
      last = next;
    }
  }

  function lanterns(x, z, gap, count) {
    const { box, beam } = frame(x, z);
    for (let i = 0; i <= count; i++) {
      const a = i * gap;
      box(wood, a, 4.4, 0, 0.213, 6.34, 0.217, tar, true);
      box(trim, a, 7.14, 0, 0.21, 0.15, 1.36, iron);
      box(trim, a, 6.96, -0.51, 0.46, 0.22, 0.43, green);
      box(trim, a, 6.79, -0.51, 0.25, 0.18, 0.23, 0xffbd6a);
      if (!i) continue;
      let prev = [a - gap, 7.25, 0.42];
      for (let j = 1; j <= 7; j++) {
        const t = j / 7;
        const end = [a - gap * (1 - t), 7.25 - 4.83 * t * (1 - t), 0.42];
        beam(prev, end, 0.05, iron, trim, true);
        prev = end;
      }
    }
  }
  function handrail(x, z, yaw, bays) {
    const { box, beam } = frame(x, z, yaw);
    for (let j = 0; j <= bays; j++) {
      const a = j * 2.74;
      box(trim, a, 1.76, 0, 0.099, 1.09, 0.1, iron, true);
      if (!j) continue;
      beam([a - 2.74, 2.23, 0], [a, 2.23, 0], 0.12, teak, planks, true);
      beam([a - 2.74, 1.71, 0], [a, 1.71, 0], 0.053, iron, trim, true);
    }
  }
  function stackedPots(x, z, yaw) {
    const { box } = frame(x, z, yaw);
    for (let i = 0; i < 5; i++) {
      const u = i * 0.88,
        rows = i === 1 || i === 2 ? 2 : 1;
      for (let j = 0; j < rows; j++) {
        const h = 1.47 + 0.46 * j;
        box(cans, u, h, 0, 0.85, 0.45, 0.85, green, true);
        box(cans, u, h + 0.18, 0, 0.89, 0.086, 0.89, teak);
        box(cans, u, h + 0.217, 0, 0.54, 0.025, 0.54, iron);
      }
    }
  }

  // Two slips and a shared timber quay, with a northern loading yard and
  // a shore approach on the south-east bank.
  shed(-57, 0, 0, oxide);
  shed(82, 2, -rightAngle, green);
  lightTower();
  const flat = frame(0, 0);
  dock(flat, -4, 11.4, 142, 4.5);
  dock(flat, -19, -11.4, 112, 4.5);
  dock(frame(69.9, 3, rightAngle), 0, 0, 62, 5.8);
  dock(frame(93.4, 14, rightAngle), 0, 0, 62, 4.5);
  dock(frame(99, 54.5, rightAngle), 0, 0, 27, 3.36);
  dock(flat, 96.51, 43, 1.72, 3.95);
  dock(frame(34.5, -20.24, rightAngle), 0, 0, 13.16, 4.4);
  dock(frame(54, -4, rightAngle), 0, 0, 26.3, 3.62);
  dock(frame(47, 21.4, rightAngle), 0, 0, 15.5, 3.8);
  storehouse(-49, 21, 20, 11, 4.52, 0, 0x996341, green);
  storehouse(24, -34, 22, 11, 3.51, 0, 0xb7a779, oxide);
  storehouse(42, -0.4, 17, 12, 4.8, 0, green, 0x565f5d);
  storehouse(52, 36, 17, 10, 3.81, 0, oxide, 0x555954);
  derrick();
  rack(-21, -11.4);
  rack(8, 11.4);
  lanterns(-74, -13.26, 16, 3);
  lanterns(-33, 9.58, 18.7, 4);
  lanterns(56, 13.14, 14, 1);
  handrail(-74, 6.34, 0, 10);
  handrail(-74, -6.34, 0, 5);
  handrail(-53, -6.34, 0, 4);
  handrail(-31, 13.48, 0, 7);
  handrail(14, 13.48, 0, 6);
  handrail(68, -27, -rightAngle, 7);
  handrail(76, 2, -rightAngle, 5);
  handrail(97.52, 47, -rightAngle, 6);
  stackedPots(-74, -10.3, 0.037);
  stackedPots(-54, 10.6, -0.047);
  stackedPots(30, 12.5, -0.033);
  stackedPots(94.2, -10, -rightAngle);
  stackedPots(70, 22, -rightAngle);
  for (const [x, z, n] of [
    [-66, 11.5, 3],
    [-12, 11.4, 4],
    [21, 11.4, 6],
    [60, 11.4, 3],
    [-63, -11.4, 3],
    [1, -11.4, 5],
    [36, -11.4, 1],
    [68, 29, 3],
    [92, 31, 2]
  ])
    cargo(x, z, n);
  for (const [x, z, a, tint] of [
    [-63, -15.36, 0.025, green],
    [-41, -15.65, -0.078, oxide],
    [-26, 15.34, -0.058, 0x46718a],
    [-16, 15.42, 0.021, ivory],
    [12, 15.3, 0.085, green],
    [29, -15.45, 0.03, 0x4c667a],
    [63.6, -14, rightAngle + 0.06, oxide],
    [63.5, 21, rightAngle - 0.05, green],
    [97.34, 7, rightAngle, ivory],
    [97.27, -8, rightAngle + 0.057, oxide],
    [64.3, 39, rightAngle + 0.025, 0x597486],
    [-52, 30, 0.11, oxide]
  ])
    boat(x, z, a, tint);
  boom(-98, -9, 20, 0, 7);
  boom(-97, 8, 14, -1, 5);
  boom(-66, -27, 54, 0, 16);
  boom(18, -59, 34, 1, 12);
  boom(89, -37, 9, 15, 6);
  boom(20, 26, 16, 5, 7);
  boom(4, 57, -31, -12, 11);
  boom(26, 66, 25, 1, 8);
  for (const { name, geometry, material, near, items } of batches) {
    const mesh = new T.InstancedMesh(geometry, material, items.length);
    mesh.name = '东湾 · ' + name;
    mesh.castShadow = !near;
    mesh.receiveShadow = true;
    for (let i = 0; i < items.length; i++) {
      mesh.setMatrixAt(i, items[i][0]);
      mesh.setColorAt(i, items[i][1]);
    }
    mesh.computeBoundingSphere();
    (near ? details : root).add(mesh);
    items.length = 0;
  }
  return {
    solid: collisions.solid,
    update(cameraPosition) {
      const d2 = root.position.distanceToSquared(cameraPosition);
      root.visible = d2 < 1550 ** 2;
      details.visible = d2 < 305 ** 2;
    }
  };
}
