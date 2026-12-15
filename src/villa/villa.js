import { stream } from '../core/generation.js';
import * as T from 'three';
import { boardUV, fabricTile, floorMap, floorUV, upholstery } from './finishes.js';
import { lounge } from './lounge.js';
import { kitchen } from './kitchen.js';
import { addDetails } from './details.js';
import { suite } from './suite.js';
import { entry } from './entry.js';

// The study occupies the original 4.8 m bay. Its floor is the survey datum.
export function villa(scene) {
  const root = new T.Group(),
    proxy = new T.Group(),
    bay = new T.Group();
  root.name = 'HighlandVilla';
  proxy.name = 'proxy';
  bay.name = 'studyGlass';
  scene.add(root);
  root.add(proxy, bay);
  const batches = new Map(),
    V = (x, y, z) => new T.Vector3(x, y, z);
  const rnd = stream('villa');
  const make = (p = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, ...p });
  const shade = floorMap(),
    thread = fabricTile();
  const weave = (m, leather = false) => upholstery(m, thread, leather);
  const wood = make({ roughness: 0.62 }),
    zinc = make({ metalness: 0.31, roughness: 0.59 }),
    rock = make({ roughness: 0.96 }),
    light = make({ emissive: 0xffbd76, emissiveIntensity: 1.28 }),
    soft = weave(
      make({ roughness: 0.88, side: T.DoubleSide, emissive: 0xf6aa6a, emissiveIntensity: 0.062 })
    ),
    glass = make({
      roughness: 0.086,
      metalness: 0.39,
      envMapIntensity: 1.38,
      transparent: true,
      opacity: 0.328,
      depthWrite: false,
      side: T.DoubleSide
    }),
    studyFrame = wood.clone(),
    study = glass.clone(),
    stand = make({ emissive: 0xc0763e, emissiveIntensity: 0.098 });
  glass.userData.facade = true;
  study.userData.facade = true;
  study.opacity = 0.17;
  wood.userData.substrate = studyFrame.userData.substrate = 'wood';
  const floor = wood.clone();
  floor.roughness = 0.51;
  floor.aoMap = shade.texture;
  rock.userData.substrate = 'rock';
  const cube = new T.BoxGeometry(),
    drum = new T.CylinderGeometry(1, 1, 1, 12),
    leaf = new T.IcosahedronGeometry(1, 0);
  const slate = 0x303935,
    steel = 0x292b28,
    oak = 0x906849,
    cedar = 0x654934,
    trim = 0x423a31,
    putty = 0xbcb29b;
  const larch = 0x796247,
    bark = 0x4a4034,
    brass = 0xb29b69;
  // Pitted zinc. Water runs down the pitch, leaving narrow lines between broader
  // cloudy patches of oxidation. Periodic noise remains seamless at UV boundaries.
  const chance = stream('trim');
  const tile = 384,
    pixels = new Uint8Array(tile * tile * 4),
    lattice = Float32Array.from({ length: tile * tile }, () => chance() - 0.5);
  function weather(i, j, a, b) {
    const x = (i * a) / tile,
      y = (j * b) / tile;
    const p = Math.floor(x),
      q = Math.floor(y),
      u = x - p,
      v = y - q;
    const at = (s, t) => lattice[(s % a) + tile * (t % b)];
    return (
      (1 - v) * ((1 - u) * at(p, q) + u * at(p + 1, q)) +
      v * ((1 - u) * at(p, q + 1) + u * at(p + 1, q + 1))
    );
  }
  for (let j = 0; j < tile; j++)
    for (let i = 0; i < tile; i++) {
      const k = (j * tile + i) * 4,
        coarse = weather(i, j, 6, 8),
        runs = weather(i, j, 5, 107);
      const broad = weather(i, j, 18, 26) + 0.7 * weather(i, j, 45, 54) + 0.7 * coarse;
      const grain = 0.7 * weather(i, j, 144, 155) + 0.6 * lattice[k / 4];
      const moss = Math.max(0, broad + grain * 0.6 - 0.406),
        patina = Math.min(220, 150 + 44 * coarse + 49 * runs + 45 * broad + 67 * grain);
      pixels[k] = Math.min(255, patina + 54 * moss);
      pixels[k + 1] = Math.min(255, patina + 42 * moss);
      pixels[k + 2] = Math.min(255, patina - 27 * moss);
      pixels[k + 3] = 255;
    }
  const oxidation = new T.DataTexture(pixels, tile, tile);
  oxidation.wrapS = oxidation.wrapT = T.RepeatWrapping;
  oxidation.generateMipmaps = true;
  oxidation.minFilter = T.LinearMipmapLinearFilter;
  oxidation.magFilter = T.LinearFilter;
  oxidation.anisotropy = 4;
  oxidation.needsUpdate = true;
  const patinated = make({
    map: oxidation,
    metalness: 0.29,
    roughnessMap: oxidation,
    roughness: 0.96,
    bumpMap: oxidation,
    bumpScale: 0.032
  });
  function add(geo, x, y, z, w, h, d, color, m = wood, rot = null, tint = 1) {
    let b = batches.get(m);
    if (!b) batches.set(m, (b = { p: [], n: [], c: [], i: [], uv: [] }));
    const timber = m.userData.substrate === 'wood';
    const axis = h > w && h > d ? 1 : d > w ? 2 : 0;
    // For a sawn end, run the grain along the longer exposed edge.
    const end = axis === 0 ? (h > d ? 1 : 2) : axis === 1 ? (w > d ? 0 : 2) : w > h ? 0 : 1;
    const u = (x * 17.813 + z * 7.323 + y * 4.732) % 1,
      v = (x * 3.722 + y * 5.616 + z * 18.243) % 1;
    const fabric = m.map === thread;
    const scaled = (w !== h || h !== d) && geo !== cube;
    const flatEnds = geo === cube || geo.type === 'ExtrudeGeometry';
    const col = new T.Color(color).multiplyScalar(tint),
      at = b.p.length / 3;
    const { position: p, normal: n } = geo.attributes;
    const q = rot?.isQuaternion
      ? rot
      : rot
        ? new T.Quaternion().setFromEuler(new T.Euler(...rot))
        : null;
    const a = V(0, 0, 0),
      k = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      a.set(w * p.getX(i), h * p.getY(i), d * p.getZ(i));
      k.fromBufferAttribute(n, i);
      // Apply the inverse transpose before baking rotations of ellipsoids and leaves.
      if (scaled) k.set(k.x / (w || 1), k.y / (h || 1), k.z / (d || 1)).normalize();
      if (timber) boardUV(b.uv, a, flatEnds && Math.abs(k.getComponent(axis)) > 0.99 ? end : axis, u, v);
      if (fabric) b.uv.push((a.x + 0.716 * a.z) * 2.13, (a.y - 0.674 * a.z) * 2.13);
      if (q) {
        a.applyQuaternion(q);
        k.applyQuaternion(q);
      }
      b.p.push(a.x + x, a.y + y, a.z + z);
      b.n.push(k.x, k.y, k.z);
      b.c.push(col.r, col.g, col.b);
    }
    if (geo.index) for (const i of geo.index.array) b.i.push(i + at);
    else for (let i = 0; i < p.count; i++) b.i.push(i + at);
  }
  function B(...a) {
    add(cube, ...a);
  }
  function rod(p, q, r, c, m = wood, f = r) {
    const a = V(...p),
      b = V(...q),
      mid = a.clone().lerp(b, 0.5),
      axis = b.sub(a);
    add(
      cube,
      ...mid.toArray(),
      r,
      axis.length(),
      f,
      c,
      m,
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize())
    );
  }
  function mason(x, y, z, w, h, d) {
    B(x, y + h / 2, z, w, h, d, 0x51483b, rock);
    const palette = [0x917f6a, 0x867564, 0x766553, 0x665e51, 0x89796d, 0x9a8878, 0x7c7263, 0x645c54];
    for (let i = 0; i < 4; i++) {
      const vertical = i % 2 === 1,
        dir = i < 2 ? 1 : -1,
        L = vertical ? d : w,
        N = Math.ceil(h / 0.248);
      for (let j = 0; j < N; j++) {
        let start = -L / 2,
          dy = h / N;
        while (start < L / 2 - 0.01) {
          let a = 0.231 + rnd() * 0.404;
          if (start + a > L / 2 - 0.156) a = L / 2 - start;
          const s = start + a * 0.5,
            th = 0.035 + rnd() * 0.061;
          B(
            x + (vertical ? (dir * w) / 2 : s),
            y + (j + 0.5) * dy,
            z + (vertical ? s : (dir * d) / 2),
            vertical ? th : a - 0.012,
            dy - 0.011,
            vertical ? a - 0.012 : th,
            palette[~~(rnd() * palette.length)],
            rock,
            vertical ? [(rnd() - 0.5) * 0.025, 0, 0] : [0, 0, (rnd() - 0.5) * 0.025],
            0.77 + 0.34 * rnd()
          );
          start += a;
        }
      }
    }
  }
  function board(x, y, z, w, h, d, c = oak, side = false) {
    B(x, y, z, w, h, d, trim);
    const n = Math.ceil((side ? d : w) / 0.164),
      st = (side ? d : w) / n;
    for (let i = 0; i < n; i++) {
      let k = (i + 0.5 - n / 2) * st;
      B(
        x + (side ? 0 : k),
        y,
        z + (side ? k : 0),
        side ? w + 0.029 : st - 0.009,
        h,
        side ? st - 0.009 : d + 0.029,
        c,
        wood,
        null,
        0.717 + rnd() * 0.45
      );
    }
  }
  function roof(x, y, z, w, d, tilt) {
    const M = Math.tan(tilt),
      W = w / Math.cos(tilt),
      q = [0, 0, tilt];
    B(x, y - 0.133, z, W, 0.277, d, cedar, wood, q);
    B(x, y + 0.01, z, W + 0.075, 0.089, d + 0.109, slate, zinc, q);
    // Weathered standing-seam trays, folded cap and eave returns.
    const n = Math.ceil(d / 0.514),
      pitch = d / n;
    for (let i = 0; i < n; i++) {
      const u = -d * 0.5 + pitch * i;
      B(
        x,
        y + 0.056,
        z + u + pitch * 0.5,
        W + 0.046,
        0.022,
        pitch - 0.006,
        0x444a44,
        patinated,
        q,
        0.787 + 0.39 * chance()
      );
      if (i) B(x, y + 0.078, z + u, W + 0.021, 0.038, 0.017, 0x434743, patinated, q);
      if (chance() < 0.19) {
        const pos = (chance() - 0.5) * w * 0.88;
        B(
          x + pos,
          y + 0.069 + pos * M,
          z + u + pitch * 0.5,
          0.037,
          0.012,
          pitch - 0.012,
          0x353732,
          patinated,
          q
        );
      }
    }
    for (const s of [-1, 1]) {
      B(x, y - 0.022, z + s * (d / 2 + 0.051), W + 0.09, 0.224, 0.069, steel, zinc, q);
      B(x, y - 0.167, z + s * (d / 2 + 0.009), W, 0.131, 0.068, 0x9d7d52, wood, q);
      B(x, y + 0.078, z + s * (d / 2 + 0.074), W + 0.111, 0.025, 0.057, 0x53574d, zinc, q);
      B(x + (s * w) / 2, y + ((s * w) / 2) * M - 0.008, z, 0.1, 0.266, d + 0.123, steel, zinc);
      B(x + (s * w) / 2, y + ((s * w) / 2) * M - 0.181, z, 0.12, 0.115, d + 0.07, trim);
    }
    const e = x + (tilt > 0 ? -1 : 1) * (w * 0.5 + 0.058),
      ey = y + (e - x) * M - 0.094;
    B(e, ey, z, 0.118, 0.091, d + 0.078, 0x383835, zinc);
    // Needles collect preferentially against the gutters and the standing folds.
    for (let group = 0; group < Math.ceil(w * d * 0.45); group++) {
      const dx = (tilt > 0 ? -1 : 1) * w * (0.49 - 0.86 * chance() ** 2.45);
      const dz = (Math.floor(chance() * n) + 0.03) * pitch - d * 0.5;
      const count = 4 + Math.floor(chance() * 11);
      for (let j = 0; j < count; j++) {
        const a = dx + (chance() - 0.5) * 0.364,
          b = dz + chance() ** 2 * 0.193;
        if (Math.abs(a) > w * 0.5 - 0.055) continue;
        const f = (chance() - 0.5) * 0.084,
          g = (chance() - 0.5) * 0.111;
        const h = y + 0.078 + a * M;
        rod(
          [x + a, h, z + b],
          [x + a + f, h + f * M + 0.002, z + b + g],
          0.005,
          [0x8f7346, 0xb59860, 0x736240, 0x564735][j % 4],
          zinc,
          0.011
        );
      }
    }
    for (let a = -d * 0.5 + 0.186; a < d * 0.5; a += 0.878)
      B(e, ey - 0.021, z + a, 0.135, 0.089, 0.028, 0x585546, zinc);
    for (let k = -d / 2 + 0.24; k < d / 2; k += 0.714)
      B(x, y - 0.279, z + k, W, 0.165, 0.105, cedar, wood, q);
  }
  function windowWall(x, z, w, h, n, side = false, y = 0, m = glass) {
    const bb = (a, b, c, W, H, D, C, M) =>
      B(
        x + (side ? c : a),
        y + b,
        z + (side ? a : c),
        side ? D : W,
        H,
        side ? W : D,
        C,
        m === study && M !== study ? studyFrame : M
      );
    // A single optical surface per pane avoids self-blending through a closed glass box.
    const pane = new T.PlaneGeometry(1, 1);
    const tones = [0x7c9396, 0x8e9e9e, 0x88989b, 0x789093, 0x829694];
    for (let i = 0; i < n; i++) {
      const a = w * ((i + 0.5) / n - 0.5);
      if (z === -2.986 && i === 5) continue;
      add(
        pane,
        x + (side ? 0 : a),
        y + h / 2,
        z + (side ? a : 0),
        w / n - 0.031,
        h - 0.038,
        1,
        tones[(i * 3 + n) % 5],
        m,
        [0, (side ? Math.PI * 0.5 : Math.PI) + ((i % 3) - 1) * 0.0017, 0]
      );
    }
    for (let i = 0; i <= n; i++) {
      const a = w * (i / n - 0.5);
      bb(a, h * 0.5, 0, i % n === 0 ? 0.137 : 0.069, h, 0.153, trim);
      bb(a, h * 0.5, side ? 0.081 : -0.081, 0.034, h, 0.013, 0x8c6846);
      bb(a + 0.026, h * 0.5, side ? 0.076 : -0.076, 0.008, h, 0.018, 0x292722, zinc);
    }
    for (const a of [0.064, h - 0.072, Math.min(2.41, h - 0.2)]) bb(0, a, 0, w, 0.095, 0.143, trim);
  }
  // Stone plinth underneath three staggered wings.
  mason(-9.99, -3.082, 1.987, 11.868, 3.052, 9.659);
  mason(-0.873, -2.572, 2.574, 6.236, 2.542, 6.813);
  B(-6.92, -0.135, 2.35, 18.714, 0.245, 6.723, trim);
  B(-9.416, -0.089, 1.656, 10.29, 0.16, 9.47, 0x886348);
  const cx = -9.42;
  // Double-height great room with exposed king-post truss.
  for (const side of [-1, 1]) {
    roof(cx + side * 2.97, 5.218, 1.804, 5.94, 11.845, -side * Math.atan(0.475));
    const sx = cx + side * 5.04;
    if (side < 0) {
      board(sx, 1.973, -1.138, 0.146, 3.954, 3.685, cedar, true);
      board(sx, 1.973, 4.657, 0.146, 3.954, 3.357, oak, true);
      board(sx, 3.208, 1.844, 0.146, 1.472, 2.314, oak, true);
    } else {
      windowWall(sx, -1.93, 2.075, 3.962, 2, true);
      board(sx, 1.978, 2.748, 0.161, 3.976, 7.26, oak, true);
    }
    B(cx + side * 5.04, 4.09, 1.54, 0.225, 0.283, 9.981, cedar);
    B(cx + side * 5.929, 3.709, 1.839, 0.143, 0.16, 11.88, steel, zinc);
    for (let j = 0; j < 5; j++)
      B(cx + side * (j + 0.5), 4.15 + (5 - j) * 0.222, -2.993, 0.075, (5 - j) * 0.44, 0.105, trim);
  }
  B(cx, 6.65, 1.804, 0.213, 0.132, 12.018, slate, zinc);
  windowWall(cx, -2.986, 10.08, 3.93, 10);

  B(-8.922, 3.156, -2.986, 1.003, 1.46, 0.018, 0x8e9e9e, glass);
  for (const z of [-3.15, -1.01, 1.567, 4.1, 6.2]) {
    B(cx, 3.884, z, 10.48, 0.229, 0.213, cedar);
    B(cx, 4.998, z, 0.177, 2.267, 0.191, cedar);
    for (const s of [-1, 1]) {
      B(cx + s * 5.028, 1.972, z, 0.228, 3.96, 0.255, cedar);
      rod([cx + s * 5.26, 3.706, z], [cx, 6.213, z], 0.212, oak, wood, 0.26);
      rod([cx + s * 2.814, 3.979, z], [cx, 6.124, z], 0.127, cedar, wood, 0.137);
      rod([cx + s * 5.028, 2.998, z], [cx + s * 4.117, 3.862, z], 0.145, cedar);
    }
  }
  for (const z of [-2.989, 6.296]) {
    const g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([-5.04, 3.91, 0, 0, 6.294, 0, 5.04, 3.91, 0], 3)
    );
    g.computeVertexNormals();
    add(g, cx, 0, z, 1, 1, 1, 0x9eb6bd, glass);
  }
  for (const x of [-14.29, -12.21, -9.54, -7.12, -4.662]) {
    curtain(x + 0.153, 0.058, -2.703, 0.349, 3.61);
  }
  board(-10.704, 2.009, 6.295, 7.51, 4.01, 0.167, cedar);
  board(-4.593, 2.009, 6.295, 0.453, 4.01, 0.167, cedar);
  board(-5.885, 3.332, 6.295, 2.13, 1.381, 0.167, cedar);
  // Preserve the stone hearth and open a passage in the old west wall.
  board(-15.27, 1.895, -0.659, 1.558, 3.813, 2.758, oak, true);
  board(-15.27, 1.895, 4.579, 1.558, 3.813, 3.157, oak, true);
  board(-15.27, 3.138, 1.861, 1.558, 1.326, 2.281, oak, true);
  B(-15.27, -0.083, 1.861, 1.833, 0.166, 2.276, oak);
  B(-15.27, 2.437, 1.861, 1.761, 0.082, 2.281, trim);
  roof(-15.617, 3.997, 1.858, 2.26, 9.988, 0.122);
  mason(-14.9, -2.825, -1.325, 1.08, 9.2, 1.556);
  const cap = (x, y, z) => {
    B(x, y, z, 1.298, 0.139, 1.79, 0x47413d, zinc);
    B(x, y + 0.217, z, 0.856, 0.334, 1.235, steel, zinc);
    B(x, y + 0.41, z, 1.178, 0.091, 1.555, slate, zinc);
  };
  cap(-14.9, 6.406, -1.325);
  for (const j of [0, 3]) {
    const z = -0.044 + 1.47 * j;
    B(-16.08, 1.937, z, 0.114, 2.411, 0.952, trim);
    B(-16.151, 1.947, z, 0.032, 2.164, 0.834, 0x2d4144, zinc);
    B(-16.159, 2.579, z, 0.043, 0.055, 0.878, oak);
  }
  // Furniture is assembled in separate rooms below.
  function pendant(x, y, z, top) {
    B(x, (y + top) * 0.5, z, 0.017, top - y, 0.017, steel);
    add(drum, x, y, z, 0.273, 0.295, 0.273, 0xffdaa6, light);
    for (let k = 0; k < 2; k++) add(drum, x, y + 0.139 - k * 0.278, z, 0.281, 0.037, 0.281, trim);
  }
  function sofa(x, z, n, c = putty) {
    B(x, 0.193, z, n * 0.736 + 0.231, 0.258, 0.913, trim);
    B(x, 0.623, z + 0.368, n * 0.736 + 0.223, 0.657, 0.205, c, soft);
    for (let j = 0; j < n; j++) {
      const u = x + (j + 0.5 - n * 0.5) * 0.736;
      B(u, 0.399, z - 0.058, 0.719, 0.182, 0.752, c, soft);
      B(u, 0.712, z + 0.196, 0.714, 0.487, 0.169, c, soft, [-0.11, 0, 0]);
      if (j === 0 || j === n - 1)
        B(u, 0.673, z - 0.015, 0.419, 0.353, 0.18, j ? 0xad5e34 : 0x565b48, soft, [-0.21, 0.25, 0.213]);
    }
    for (const s of [-1, 1]) B(x + s * (n * 0.368 + 0.099), 0.471, z, 0.167, 0.443, 0.991, c, soft);
  }
  // Low east wing and the original study, facing the observatory.
  roof(-0.872, 4.302, 2.527, 8.293, 9.087, -0.129);
  board(-3.358, 1.994, 2.478, 1.859, 3.975, 6.906);
  mason(-3.048, -2.182, -1.076, 1.227, 6.141, 0.582);
  board(-1.837, 1.827, 5.934, 1.354, 3.652, 0.168, cedar);
  board(1.096, 1.827, 5.934, 2.596, 3.652, 0.168, cedar);
  board(-0.669, 2.94, 5.934, 1.001, 1.434, 0.168, cedar);
  board(0.018, 0.198, -1.075, 4.765, 0.428, 0.189, cedar);
  board(2.312, 0.189, 2.422, 0.173, 0.406, 6.962, cedar, true);
  windowWall(-0.016, -1.092, 4.688, 2.943, 3, false, 0.411, study);
  windowWall(2.322, 1.365, 4.902, 2.953, 5, true, 0.401, study);
  board(2.331, 1.687, 4.826, 0.181, 3.432, 2.059, cedar, true);
  for (let j = 0; j < 32; j++) {
    const x = -4.222 + j * 0.207,
      h = 0.601 - 0.129 * (x + 0.872);
    B(x, 3.334 + h * 0.5, -1.049, 0.196, h, 0.158, oak, wood, null, 0.75 + rnd() * 0.38);
  }
  for (const z of [-1.185, 5.882]) B(-0.921, 3.324, z, 6.755, 0.202, 0.315, trim);
  B(2.321, 3.311, 2.301, 0.298, 0.231, 7.312, trim);
  for (const z of [-1.258, 3.753, 5.853]) B(2.408, 1.686, z, 0.21, 3.393, 0.216, oak);
  B(0, 0.724, -0.389, 4.41, 0.106, 0.926, cedar, stand);
  for (let i = -2; i <= 2; i++) B(i * 0.746, 1.035, -0.346, 0.581, 0.528, 0.375, 0x99816b, stand);
  B(-2.263, 1.694, 2.641, 0.184, 3.4, 6.567, 0x796651, stand);
  B(0.037, 0.017, 2.371, 4.471, 0.04, 6.531, oak, stand);
  B(0, 3.38, 2.372, 4.61, 0.086, 6.681, oak, stand);
  // The entry and service zone have their own floor slab and openings.
  // Two adjoining decks with a high-opacity fascia, slender posts and steel cables.
  function deck(x0, x1, z0, z1) {
    const L = x1 - x0,
      D = z1 - z0,
      x = (x0 + x1) / 2,
      z = (z0 + z1) / 2;
    B(x, -0.213, z, L, 0.279, D, trim);
    const n = Math.ceil(D / 0.146);
    for (let j = 0; j < n; j++)
      B(
        x,
        -0.045,
        z0 + (D * (j + 0.5)) / n,
        L,
        0.061,
        D / n - 0.007,
        0x876447,
        wood,
        null,
        0.82 + rnd() * 0.339
      );
    B(x, -0.179, z0, L, 0.335, 0.064, cedar);
    const count = L > 6 ? 5 : L > 1.75 ? 2 : 1;
    for (let j = 0; j < count; j++) {
      const xx = count === 1 ? x : x0 + 0.275 + (j * (L - 0.55)) / (count - 1);
      const H = 0.936 + 0.305 * (3 - z0);
      B(xx, -H * 0.5 - 0.142, z0 + 0.223, 0.204, H - 0.284, 0.204, trim);
      B(xx, -H + 0.309, z0 + 0.223, 0.363, 0.939, 0.377, 0x8a7966);
      if (count > 1)
        rod(
          [xx, -1.336, z0 + 0.233],
          [xx + (j === count - 1 ? -1 : 1), -0.29, z0 + 0.233],
          0.122,
          cedar
        );
    }
  }
  deck(-16.418, -3.97, -5.8, -2.903);
  deck(-3.97, 3.55, -3.594, -1.024);
  deck(2.509, 3.55, -1.024, 5.917);
  deck(-16.418, -14.466, -2.903, -2.062);
  deck(-4.385, -3.97, -2.903, -1.024);
  function rail(x, z, X, Z, base = 0, rise = 0) {
    const L = Math.hypot(X - x, Z - z),
      N = Math.ceil(L / 1.639);
    const xyz = (u, v) => [x + (X - x) * u, base + v + rise * u, z + (Z - z) * u];
    for (let j = 0; j <= N; j++) {
      const u = j / N;
      B(...xyz(u, 0.458), 0.039, 0.966, 0.039, steel, zinc);
      B(...xyz(u, 0.004), 0.105, 0.038, 0.11, 0x51504b, zinc);
      B(...xyz(u, 0.896), 0.066, 0.046, 0.062, 0x736553, zinc);
      if (j < N)
        for (let k = 0; k < 5; k++) {
          const h = 0.152 + 0.161 * k,
            v = (j + 0.5) / N,
            e = (j + 1) / N;
          rod(xyz(u, h), xyz(v, h - 0.009), 0.007, 0x797666, zinc);
          rod(xyz(v, h - 0.009), xyz(e, h), 0.007, 0x797666, zinc);
        }
    }
    rod(xyz(0, 0.938), xyz(1, 0.938), 0.059, larch, wood, 0.064);
    rod(xyz(0, 0.905), xyz(1, 0.905), 0.016, steel, zinc, 0.037);
  }
  rail(-16.36, -5.741, -3.999, -5.741);
  rail(-16.36, -5.741, -16.36, -4.873);
  rail(-16.36, -3.228, -16.36, -2.118);
  rail(-3.999, -5.741, -3.999, -3.54);
  rail(-3.999, -3.54, 3.497, -3.54);
  rail(3.497, -3.54, 3.497, 5.861);
  for (const [x, z] of [
    [-14.448, -3.321],
    [-4.39, -3.321],
    [-3.04, -1.479],
    [2.413, -1.422]
  ]) {
    B(x, 2.193, z, 0.152, 0.423, 0.132, steel, zinc);
    B(x, 2.196, z - 0.052, 0.108, 0.284, 0.077, 0xffce84, light);
    B(x, 2.414, z, 0.197, 0.055, 0.201, slate, zinc);
  }
  for (let j = 0; j < 3; j++) B(3.005, -0.09 - 0.146 * j, 6.079 + 0.355 * j, 1.086, 0.155, 0.366, oak);
  sofa(-11.389, -3.884, 3, 0xb3a693);
  B(-11.352, 0.337, -5.186, 1.748, 0.075, 0.601, oak);
  for (const x of [-11.98, -10.71]) B(x, 0.149, -5.186, 0.069, 0.299, 0.486, steel, zinc);
  for (const x of [-7.444, -6.206, 0.162, 1.202]) {
    const z = x < 0 ? -4.208 : -2.024;
    B(x, 0.312, z, 0.74, 0.111, 0.718, 0xb9996e, soft);
    B(x, 0.62, z + 0.291, 0.731, 0.611, 0.128, putty, soft, [0.214, 0, 0]);
    for (const s of [-1, 1]) {
      B(x + s * 0.393, 0.54, z, 0.081, 0.073, 0.792, oak);
      for (const u of [-1, 1]) B(x + s * 0.377, 0.231, z + u * 0.266, 0.056, 0.532, 0.062, cedar);
    }
  }
  // A cupped blade starts at the root, rises and bends out under its weight.
  // Share the same indexed mesh with the smaller cuttings in the kitchen.
  const blade = new T.BufferGeometry(),
    verts = [],
    indices = [];
  for (let i = 0; i <= 7; i++) {
    const s = i / 7,
      span = 0.01 + Math.sin(Math.PI * s) ** 0.88;
    for (let k = -1; k <= 1; k++) {
      verts.push(k * span + 0.16 * s * s, 1.86 * s - 1.16 * s * s - 0.042 * Math.abs(k) * span, s * s);
      const j = i * 3 + k + 1;
      if (i && k > -1) indices.push(j - 4, j - 1, j, j - 4, j, j - 3);
    }
  }
  blade.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  blade.setIndex(indices);
  blade.computeVertexNormals();
  const green = make({ roughness: 0.83, side: T.DoubleSide });
  const terraCotta = new T.CylinderGeometry(0.277, 0.205, 0.504, 24);
  for (const [x, z] of [
    [-15.814, -5.269],
    [-15.418, -5.253],
    [-4.674, -4.928],
    [-3.179, -1.697],
    [2.802, -2.897],
    [-2.246, 11.026],
    [-1.718, 10.849]
  ]) {
    const y = z > 0 ? -0.46 : -0.016,
      t = 0.65 + 0.61 * rnd();
    add(terraCotta, x, y + 0.252 * t, z, t, t, t, 0x7c503d, green);
    add(drum, x, y + 0.489 * t, z, 0.288 * t, 0.054 * t, 0.288 * t, 0x88604b, green);
    add(drum, x, y + 0.517 * t, z, 0.262 * t, 0.003 * t, 0.262 * t, 0x332423, green);
    for (let i = 0; i < 31; i++) {
      const angle = i * 2.399 + x,
        tier = i / 30;
      const width = t * (0.049 + rnd() * 0.047);
      const spread = t * (0.234 + 0.29 * tier + 0.092 * rnd());
      const rise = t * (0.81 - 0.48 * tier + 0.28 * rnd());
      add(
        blade,
        x,
        y + 0.518 * t,
        z,
        width,
        rise,
        spread,
        [0x4b622e, 0x668035, 0x627334, 0x475935][i % 4],
        green,
        [0, angle, 0.22 * Math.cos(i * 13.659)],
        0.63 + rnd() * 0.46
      );
    }
  }
  // Split-level west annex. The library is four risers up from the hall.
  const west = -26.03,
    east = -18.73,
    F = 0.56,
    G = 1.02,
    peak = -23.5,
    roofY = 5.61,
    front = -3.084;
  const WX = (west + east) * 0.5;
  mason(WX, -2.887, 1.077, 7.11, 3.255, 8.06);
  B(WX, F - 0.11, 1.087, 7.468, 0.22, 8.401, larch);
  B(WX, F - 0.207, front - 0.039, 7.544, 0.141, 0.117, trim);
  B(WX, F - 0.131, front - 0.088, 7.511, 0.045, 0.061, 0x97856a, zinc);
  // The two asymmetric slopes face away from the higher great-room roof.
  for (const [lo, hi, slope] of [
    [-26.83, peak, 0.49],
    [peak, -18.038, -0.296]
  ]) {
    const m = (lo + hi) * 0.5;
    roof(m, roofY + slope * (m - peak), 0.801, hi - lo, 9.542, Math.atan(slope));
    for (let j = 0; j < Math.ceil((hi - lo) / 0.178); j++) {
      const u = lo + 0.088 + j * 0.178;
      if (u < west - 0.073 || u > east + 0.063) continue;
      const H = roofY + slope * (u - peak) - 3.823;
      B(u, 3.567 + H * 0.5, front, 0.167, H, 0.167, larch, wood, null, 0.68 + 0.319 * rnd());
      B(u, 3.567 + H * 0.5, 5.147, 0.168, H, 0.169, bark);
    }
    for (const z of [-3.616, -1.854, 0.118, 2.123, 4.851])
      rod(
        [lo, roofY + slope * (lo - peak) - 0.378, z],
        [hi, roofY + slope * (hi - peak) - 0.378, z],
        0.186,
        bark,
        wood,
        0.162
      );
  }
  B(peak, roofY + 0.081, 0.801, 0.198, 0.111, 9.723, 0x434841, zinc);
  B(-26.024, 3.585, 0.962, 0.22, 0.926, 8.517, trim);
  B(-18.737, 3.719, 0.962, 0.201, 0.519, 8.521, bark);
  B(WX, 3.62, front, 7.526, 0.189, 0.265, bark);
  B(WX, 3.407, front - 0.153, 7.458, 0.045, 0.104, 0x786249);
  windowWall(WX, front, 7.298, 3.041, 6, false, F);
  for (const x of [west, -23.608, -21.153, east]) {
    B(x, F + 1.505, front - 0.133, 0.142, 3.222, 0.233, larch);
    B(x, F + 0.159, front - 0.133, 0.16, 0.335, 0.252, steel, zinc);
  }
  // Partial shutters across the sleeping end; folded undyed linen behind the glass.
  for (const [x, len] of [
    [west + 0.21, 6],
    [-21.033, 3],
    [east - 0.983, 7]
  ]) {
    for (let j = 0; j < len; j++) {
      B(
        x + 0.119 * j,
        2.039,
        front - 0.277,
        0.071,
        2.873,
        0.104,
        0x765d41,
        wood,
        [0, -0.318, 0],
        0.739 + 0.263 * rnd()
      );
    }
    for (const y of [0.681, 3.37])
      B(x + 0.0595 * (len - 1), y, front - 0.244, 0.119 * len, 0.047, 0.048, 0x514634);
  }
  function curtain(x, y, z, w, h) {
    const g = new T.BufferGeometry(),
      positions = [],
      indices = [];
    const N = 52,
      K = 9;
    for (let j = 0; j <= K; j++) {
      let v = j / K;
      for (let i = 0; i <= N; i++) {
        let u = i / N,
          fold = u * Math.PI * 11 + 0.38 * Math.sin(v * 4 + x) + 0.42 * Math.sin(u * 13 + x);
        positions.push(
          x + w * (u - 0.5) * (1 + 0.37 * (1 - v)) + 0.021 * Math.sin(4 * v),
          y + v * h + 0.014 * Math.sin(15 * u + 0.342) * (1 - v),
          z + 0.034 * Math.cos(fold) + 0.019 * Math.sin(5 * u + v + x)
        );
        if (i * j) {
          const k = i + j * (N + 1);
          // Two triangles per folded panel, with normals facing the courtyard.
          indices.push(k - N - 2, k - 1, k, k - N - 2, k, k - N - 1);
        }
      }
    }
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g, 0, 0, 0, 1, 1, 1, 0xc7b9a0, soft);
  }
  for (const [x, w] of [
    [-25.507, 0.618],
    [-23.689, 0.292],
    [-20.964, 0.363],
    [-19.274, 0.726]
  ])
    curtain(x, 0.619, -2.806, w, 2.927);
  board(west, 2.019, 2.294, 0.191, 2.946, 5.838, bark, true);
  windowWall(west, -1.858, 2.457, 2.736, 2, true, F + 0.164);
  board(west, 0.649, -1.858, 0.196, 0.218, 2.453, larch, true);
  board(east, 2.014, -1.204, 0.184, 2.913, 3.743, larch, true);
  board(east, 2.014, 4.087, 0.184, 2.913, 2.186, larch, true);
  board(east, 3.222, 1.818, 0.184, 0.765, 2.469, cedar, true);
  // Shadowed stone hearth, battered flue cap and cowl under a metal rain hood.
  mason(-25.942, -2.127, 0.476, 1.183, 7.322, 1.52);
  B(-25.942, 5.214, 0.476, 1.321, 0.139, 1.654, 0x514a40, rock);
  mason(-25.954, 5.254, 0.476, 0.911, 0.894, 1.196);
  B(-25.954, 6.172, 0.476, 1.094, 0.111, 1.368, 0x686056, rock);
  for (const z of [0.249, 0.763]) {
    add(drum, -25.969, 6.411, z, 0.201, 0.457, 0.201, steel, zinc);
    add(drum, -25.969, 6.645, z, 0.252, 0.051, 0.252, 0x494740, zinc);
  }
  // Library interior. A heavy oak desk, work lamp, books and a reading niche.
  B(-22.927, F + 0.73, -1.923, 2.942, 0.087, 0.902, oak);
  for (const x of [-24.137, -21.741]) {
    B(x, F + 0.36, -1.923, 0.387, 0.728, 0.774, cedar);
    for (let j = 0; j < 3; j++) B(x, F + 0.126 + j * 0.228, -2.321, 0.323, 0.177, 0.032, larch);
  }
  pendant(-23.377, 2.842, -1.39, 4.902);
  for (const [x, z] of [
    [-24.011, -2.126],
    [-22.089, -1.776]
  ]) {
    for (let j = 0; j < 5; j++) {
      const a = x + 0.035 * rnd() - 0.017,
        yaw = rnd() * 0.502 - 0.251,
        c = [0x4e3a2c, 0x9e744a, 0xb59872, 0x3f5148, 0x655137][j];
      const y = F + 0.793 + j * 0.039;
      const slab = (u, v, w, h, d, col, m = soft) =>
        B(a + u * Math.cos(yaw), y + v, z - u * Math.sin(yaw), w, h, d, col, m, [0, yaw, 0]);
      slab(0, 0, 0.262, 0.031, 0.192, j % 2 ? 0xcbba9b : 0xbfa681);
      for (const s of [-1, 1]) slab(0, s * 0.0175, 0.273, 0.004, 0.201, c);
      slab(-0.133, 0, 0.009, 0.036, 0.201, c);
      slab(-0.105, 0.0198, 0.004, 0.001, 0.187, trim);
      slab(-0.012, 0.02, 0.09, 0.001, 0.048, 0x997547, zinc);
      for (let i = 0; i < 3; i++) {
        const x0 = a - 0.012 * Math.cos(yaw) + (i - 1) * 0.011 * Math.sin(yaw);
        const z0 = z + 0.012 * Math.sin(yaw) + (i - 1) * 0.011 * Math.cos(yaw);
        B(x0, y + 0.0209, z0, i === 0 ? 0.064 : 0.039, 0.001, 0.003, 0xe0c799, zinc, [0, yaw, 0]);
      }
    }
  }
  B(-23.391, 1.082, -0.809, 0.66, 0.119, 0.6, 0x71543d, soft);
  B(-23.391, 1.426, -0.542, 0.647, 0.636, 0.167, 0x745946, soft);
  add(drum, -23.391, 0.822, -0.809, 0.083, 0.431, 0.083, trim);
  B(-23.391, 0.616, -0.809, 0.53, 0.085, 0.56, trim);
  B(-23.372, 2.093, 5.131, 5.391, 3.118, 0.147, bark);
  B(-19.039, 2.093, 5.131, 0.859, 3.118, 0.147, bark);
  B(-20.043, 3.347, 5.131, 1.371, 0.622, 0.147, bark);
  for (let j = 0; j < 3; j++)
    B(-20.06, F + 0.075 * (j + 1), 4.304 + 0.308 * j, 1.248, 0.15 * (j + 1), 0.312, larch);
  for (const x of [-20.66, -19.461]) B(x, 2.056, 5.132, 0.062, 2.127, 0.233, larch);
  B(-20.065, 3.088, 5.127, 1.285, 0.089, 0.244, oak);

  for (let k = 0; k < 4; k++) {
    const x0 = -25.701 + k * 1.269;
    B(x0, 1.912, 4.818, 0.085, 2.687, 0.421, oak);
    for (let j = 0; j < 6; j++) {
      const y = 0.722 + 0.395 * j;
      B(x0 + 0.635, y, 4.827, 1.271, 0.057, 0.418, larch);
      let dx = 0.058;
      while (dx < 1.128) {
        const t = 0.039 + 0.067 * rnd(),
          h = 0.187 + 0.16 * rnd();
        B(
          x0 + dx + t * 0.5,
          y + 0.036 + h * 0.5,
          4.797 + 0.052 * rnd(),
          t - 0.003,
          h,
          0.286,
          [0x754837, 0xb79d76, 0x667268, 0x93754b, 0x463c32, 0x4a5456][Math.floor(rnd() * 6)]
        );
        dx += t;
      }
    }
  }
  // Glass link to the existing passage. The four broad treads meet the upper floor.
  B(-17.413, -0.153, 1.952, 2.887, 0.301, 6.421, larch);
  mason(-17.387, -1.975, 2.1, 2.458, 1.699, 5.906);
  for (let i = 0; i < 4; i++)
    B(-16.607 - 0.426 * i, 0.07 * (i + 1), 1.844, 0.426, 0.14 * (i + 1), 2.693, larch);
  B(-18.579, 0.273, 1.844, 0.974, 0.546, 2.721, larch);
  windowWall(-17.374, -1.213, 2.791, 2.916, 3, false);
  windowWall(-17.374, 5.11, 2.789, 2.926, 3, false);
  for (const x of [-18.623, -17.38, -16.137]) {
    B(x, 1.467, -1.342, 0.162, 3.022, 0.186, cedar);
    rod([x, 2.322, -1.342], [x, 2.794, -1.869], 0.092, larch);
  }
  roof(-17.396, 3.33, 1.755, 3.562, 7.555, -0.063);
  B(-17.375, 2.941, -1.215, 2.779, 0.322, 0.174, trim);
  for (const x of [-18.01, -16.72]) pendant(x, 2.241, -0.424, 3.06);
  // Private rooms one more half-level uphill. Porch in a deep shadow behind screens.
  mason(-22.247, -0.737, 8.608, 7.927, 1.591, 6.582);
  B(-22.272, G - 0.12, 8.647, 8.281, 0.238, 6.806, larch);
  board(-26.319, 2.947, 8.588, 0.191, 3.94, 6.797, bark, true);
  board(-18.251, 2.384, 7.03, 0.211, 2.791, 3.599, bark, true);
  board(-18.251, 2.384, 11.066, 0.211, 2.791, 1.758, bark, true);
  board(-18.251, 3.388, 9.499, 0.211, 0.784, 1.36, bark, true);

  roof(-22.201, 4.48, 8.92, 9.335, 7.884, -0.096);
  for (const z of [5.381, 11.909]) {
    for (let j = 0; j < 47; j++) {
      const x = -26.272 + 0.174 * j,
        h = 0.712 - 0.096 * (x + 22.201);
      B(x, 3.492 + h * 0.5, z, 0.166, h, 0.186, cedar, wood, null, 0.896 + 0.204 * rnd());
    }
  }
  B(-22.333, 2.219, 11.957, 0.268, 2.574, 0.231, oak);
  for (const x of [-24.337, -20.244]) {
    windowWall(x, 11.926, 3.951, 2.58, 4, false, G);
    for (const k of [-1, 1]) curtain(x + 1.486 * k, 1.042, 11.721, 0.714, 2.442);
  }

  for (let j = 0; j < 16; j++) {
    const x = -26.221 + 0.252 * j;
    B(x, 2.593, 12.193, 0.088, 3.101, 0.186, cedar, wood, [0, -0.409, 0]);
  }
  B(-22.295, 0.946, 12.426, 8.291, 0.161, 0.992, larch);
  for (const x of [-26.214, -22.306, -18.313]) {
    const height = 4.739 - 0.096 * (x + 22.201);
    B(x, height * 0.5 - 0.528, 12.772, 0.174, height, 0.205, bark);
    rod([x, height - 1.384, 12.772], [x, height - 0.846, 12.196], 0.117, larch);
  }
  rail(-26.332, 12.855, -18.211, 12.855, G);
  // A sheltered colonnade returns to the driveway, where the access steps meet grade.
  B(-17.11, 0.903, 8.168, 2.045, 0.188, 5.903, larch);
  for (const z of [5.46, 7.236, 9.042, 10.934]) {
    B(-16.313, 1.634, z, 0.142, 4.269, 0.141, bark);
    B(-16.313, -0.215, z, 0.338, 0.784, 0.338, 0x7c705e, rock);
    rod([-16.293, 2.952, z], [-16.869, 3.653, z], 0.094, cedar);
  }
  B(-17.252, 3.787, 8.215, 2.359, 0.195, 6.019, slate, zinc);
  for (let j = 0; j < 9; j++) {
    const h = 1.433 - j * 0.161;
    B(-17.229, -0.47 + h * 0.5, 11.169 + 0.207 * j, 1.842, h, 0.212, 0x716858, rock);
    B(-17.227, -0.459 + h, 11.177 + 0.207 * j, 1.866, 0.061, 0.223, 0x97836b, rock);
  }
  rail(-18.147, 11.125, -18.147, 12.835, 1.017, -1.373);
  // Higher north terrace, continuous with main deck over the stone foundation.
  B(-22.328, 0.337, -4.058, 8.107, 0.255, 1.793, bark);
  for (let j = 0; j < 13; j++)
    B(-22.328, 0.516, -4.884 + 0.137 * j, 8.11, 0.081, 0.13, larch, wood, null, 0.777 + 0.473 * rnd());
  for (const x of [-26.061, -23.609, -21.108, -18.584]) {
    B(x, -0.743, -4.531, 0.207, 3.399, 0.207, bark);
    B(x, -2.321, -4.526, 0.45, 1.391, 0.459, 0x796e60, rock);
    rod([x, -0.877, -4.51], [x, 0.234, -3.533], 0.141, cedar);
  }
  rail(-26.312, -4.887, -18.336, -4.887, F);
  rail(-26.303, -4.887, -26.303, -3.11, F);
  for (let j = 0; j < 4; j++) {
    const y = 0.105 + j * 0.148;
    B(-16.651 - 0.464 * j, y - 0.134, -4.063, 0.47, 0.242, 1.798, cedar);
    B(-16.651 - 0.464 * j, y - 0.024, -4.063, 0.496, 0.064, 1.835, larch);
  }
  for (const z of [-4.887, -3.205]) {
    rail(-18.336, z, -16.361, z, F, -F);
    rod([-16.37, -0.26, z], [-18.33, 0.238, z], 0.174, bark);
  }
  for (const x of [-25.948, -18.788]) {
    B(x, 2.768, -3.651, 0.144, 0.429, 0.14, steel, zinc);
    B(x, 2.762, -3.698, 0.129, 0.277, 0.127, 0xffcc97, light);
    B(x, 2.762, -3.409, 0.075, 0.075, 0.365, steel, zinc);
    B(x, 2.278, -3.54, 0.13, 3.444, 0.13, larch);
  }
  B(-25.493, 0.827, -4.03, 0.431, 0.492, 1.214, cedar);
  B(-25.493, 1.067, -4.031, 0.518, 0.093, 1.252, putty);
  B(-24.238, 0.846, -4.067, 0.536, 0.069, 0.571, larch);
  B(-24.238, 0.677, -4.067, 0.125, 0.302, 0.125, bark);
  // Split rounds of different diameters and depths. Each row settles into the
  // gaps in the row below, exposing pale cut faces, dark fissures and heartwood.
  let row = [];
  for (let x = -23.834; x < -21.446; ) {
    const r = 0.046 + chance() * 0.065;
    row.push([x + r, -1.728 + r, r]);
    x += 2 * r + 0.003;
  }
  for (let i = 0; i < 7; i++) {
    const next = [];
    row.forEach(([x, y, r], j) => {
      const length = 0.428 + chance() * 0.274,
        front = -3.13 - length;
      const angle = chance() * 6.283,
        flat = 0.787 + 0.23 * chance();
      const q = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, angle, 0));
      add(
        drum,
        x,
        y,
        front + length * 0.5,
        r,
        length,
        r * flat,
        0x483728,
        wood,
        q,
        0.574 + 0.54 * chance()
      );
      add(
        drum,
        x,
        y,
        front - 0.005,
        r * 0.889,
        0.012,
        r * flat * 0.891,
        0xb38b61,
        wood,
        q,
        0.451 + 0.732 * chance()
      );
      if (chance() < 0.657)
        add(
          drum,
          x,
          y,
          front - 0.012,
          0.374 * r,
          0.003,
          0.38 * r,
          0x926a44,
          wood,
          q,
          0.67 + 0.395 * chance()
        );
      rod(
        [x, y, front - 0.015],
        [x + Math.sin(angle) * r * 0.78, y + Math.cos(angle) * r * 0.78, front - 0.015],
        0.004,
        0x45372a,
        zinc
      );
      const adjacent = row[j + 1];
      if (!adjacent) return;
      const [X, Y, R] = adjacent,
        dist = Math.hypot(X - x, Y - y),
        t = 0.056 + 0.043 * chance();
      const d = ((r + t) ** 2 - (R + t) ** 2 + dist ** 2) / (2 * dist),
        a = Math.sqrt(Math.max(0, (r + t) ** 2 - d * d));
      const xx = x + ((X - x) * d) / dist - ((Y - y) * a) / dist,
        yy = y + ((Y - y) * d) / dist + ((X - x) * a) / dist;
      if (yy < -0.679 && (i < 4 || j > 1 || chance() < 0.47)) next.push([xx, yy, t]);
    });
    row = next;
  }
  B(-22.614, -1.793, -3.445, 2.768, 0.132, 0.809, cedar);
  for (const x of [-23.761, -21.529]) B(x, -2.073, -3.446, 0.16, 0.691, 0.734, 0x696454, rock);
  // Copper downpipes and iron saddles.
  for (const [a, h, z, x, bottom] of [
    [-16.795, 3.76, -1.487, -16.222, -1.973],
    [3.332, 3.68, 4.214, 2.524, -0.26],
    [-26.885, 3.842, 2.615, -26.242, -0.584]
  ]) {
    const color = 0x5c4a38;
    rod([a, h, z], [a, h - 0.234, z], 0.092, color, zinc);
    rod([a, h - 0.207, z], [x, h - 0.573, z], 0.092, color, zinc);
    add(drum, x, (h - 0.552 + bottom) * 0.5, z, 0.049, h - 0.552 - bottom, 0.049, color, zinc);
    for (let y = bottom + 0.367; y < h - 0.65; y += 1.338) {
      add(drum, x, y, z, 0.061, 0.071, 0.061, 0x373630, zinc);
      B(x - Math.sign(x) * 0.097, y, z, 0.184, 0.044, 0.048, steel, zinc);
    }
    rod([x, bottom + 0.025, z], [x + Math.sign(x) * 0.22, bottom - 0.133, z], 0.1, color, zinc);
  }
  // Used books, a ceramic coffee set and a folded woven throw.
  function mug(x, y, z) {
    add(drum, x, y + 0.059, z, 0.051, 0.117, 0.051, 0xccc2ac, zinc);
    add(drum, x, y + 0.118, z, 0.046, 0.004, 0.046, 0x47332a, zinc);
    for (const h of [0.036, 0.094]) B(x + 0.061, y + h, z, 0.041, 0.009, 0.012, putty);
    B(x + 0.082, y + 0.064, z, 0.011, 0.063, 0.012, putty);
  }
  for (const [x, y, z] of [
    [-11.052, 0.378, -5.203],
    [-24.283, 0.886, -4.04]
  ]) {
    for (let i = 0; i < 2; i++) {
      const yaw = chance() * 0.49 - 0.237;
      B(x, y + i * 0.042 + 0.017, z, 0.279, 0.033, 0.212, 0xbaa98b, wood, [0, yaw, 0]);
      B(x, y + i * 0.042 + 0.037, z, 0.289, 0.008, 0.221, i ? 0x63432f : 0x454f43, wood, [0, yaw, 0]);
    }
  }
  mug(-11.67, 0.378, -4.917);
  add(drum, -11.855, 0.592, -4.768, 0.072, 0.427, 0.072, 0x485146, zinc);
  add(drum, -11.855, 0.815, -4.768, 0.074, 0.077, 0.074, brass, zinc);
  for (let j = 0; j < 29; j++) {
    const x = -12.323 + j * 0.022,
      h = 0.011 * Math.cos(j * 0.943) + 0.007 * Math.sin(j * 0.269);
    const c = [4, 5, 10, 11, 23, 24].includes(j) ? 0xd1b880 : 0x696c5a;
    const pts = [
      [x, 0.979 + h, -3.425],
      [x, 0.989 + h, -3.647],
      [x, 0.534 + h, -3.814],
      [x, 0.523 + h, -4.325],
      [x, 0.232 + 0.026 * Math.sin(j * 0.548), -4.368 + h]
    ];
    for (let k = 0; k < 4; k++) rod(pts[k], pts[k + 1], 0.028, c, wood, 0.026);
    const p = pts[4];
    rod(p, [x - 0.01, p[1] - 0.067 * chance(), p[2] - 0.025], 0.006, 0xd8c79f);
  }
  for (const [x, z] of [
    [-0.968, -2.186],
    [-5.255, -4.306]
  ]) {
    add(drum, x, 0.454, z, 0.283, 0.052, 0.283, larch);
    for (let j = 0; j < 3; j++) {
      const a = j * 2.094;
      rod(
        [x + 0.19 * Math.cos(a), 0, z + 0.19 * Math.sin(a)],
        [x + 0.121 * Math.cos(a), 0.444, z + 0.121 * Math.sin(a)],
        0.041,
        trim
      );
    }
    mug(x - 0.127, 0.483, z - 0.054);
    B(x + 0.086, 0.496, z + 0.017, 0.136, 0.028, 0.222, 0x44524c, wood, [0, 0.38, 0]);
  }
  const ctx = {
    blade,
    green,
    shade,
    weave,
    floor,
    B,
    add,
    rod,
    make,
    board,
    windowWall,
    curtain,
    pendant,
    mason,
    roof,
    wood,
    rock,
    zinc,
    light,
    soft,
    oak,
    cedar,
    trim,
    steel,
    brass,
    putty,
    larch,
    bark,
    root,
    drum,
    leaf,
    glass,
    mug
  };
  entry(ctx);
  kitchen(ctx);
  lounge(ctx);
  suite(ctx);
  addDetails(ctx);
  for (const [m, b] of batches) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
    if (b.uv.length) geometry.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    if (m.aoMap === shade.texture) floorUV(geometry);
    if (m === patinated) {
      const uv = [];
      for (let j = 0; j < b.p.length; j += 3) uv.push(b.p[j] / 6.517, b.p[j + 2] / 5.707);
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
    geometry.setIndex(b.i);
    const o = new T.Mesh(geometry, m);
    o.castShadow = o.receiveShadow = !m.transparent;
    (m === stand ? proxy : m === study || m === studyFrame ? bay : root).add(o);
  }
  return root;
}
