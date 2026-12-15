import * as T from 'three';
import { stream } from '../core/generation.js';
import { terrainAxis } from './terrain-data.js';
import { noise } from './height.js';

// Project short props onto the rendered triangles. The noise function alone
// can miss the actual ground by a metre on a coarsely sampled hillside.
function yardSurface(height) {
  // The terrain workers are still running. Recreate only the relevant
  // jittered vertices from buildRows, caching them across neighbouring yards.
  const axis = terrainAxis(),
    vertices = new Map();
  function vertex(i, j) {
    const key = j * axis.length + i;
    if (!vertices.has(key)) {
      const amp = 0.14 * Math.min(axis[i + 1] - axis[i], axis[j + 1] - axis[j]);
      const x = axis[i] + amp * noise(i * 72, j * 57),
        z = axis[j] + amp * noise(i * 93, j * 86);
      vertices.set(key, new T.Vector3(Math.fround(x), Math.fround(height(x, z)), Math.fround(z)));
    }
    return vertices.get(key);
  }
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
  const hit = new T.Vector3();
  return (x, z) => {
    const row = axis.findIndex((t) => t >= z),
      col = axis.findIndex((t) => t >= x);
    ray.origin.set(x, 3000, z);
    for (let j = row - 2; j <= row; j++)
      for (let i = col - 2; i <= col; i++) {
        const a = vertex(i, j),
          b = vertex(i, j + 1),
          c = vertex(i + 1, j + 1),
          d = vertex(i + 1, j);
        if (ray.intersectTriangle(a, b, d, false, hit) || ray.intersectTriangle(b, c, d, false, hit))
          return hit.y;
      }
    return height(x, z);
  };
}

// Four metres of weathered siding or staggered slate, repeated in each
// building's local frame. Mipmaps keep the narrow seams quiet in flight.
export function surface(finish) {
  const rand = stream('settlement');
  const masonry = finish === 5,
    roof = finish === 3,
    width = 384,
    height = 288;
  const pixels = new Uint8Array(width * height * 4);
  const grain = Float32Array.from({ length: 512 }, () => rand() - 0.5);
  for (let y = 0; y < height; y++) {
    const pitch = masonry ? 32 : roof ? 24 : 16,
      row = Math.floor(y / pitch),
      v = y % pitch;
    for (let x = 0; x < width; x++) {
      const length = masonry ? [48, 64, 96][row % 3] : roof ? 32 : 192;
      const u = (x + ((row % 2) * length) / 2) % width;
      const tile = grain[row * 19 + Math.floor(u / length)];
      const edges = v === 0 ? 0.49 : v === 1 ? 0.74 : v === pitch - 1 ? 1.1 : 1;
      const grainLine = grain[(y + Math.floor(u / 49)) % height];
      const weather = masonry
        ? tile * 89 + grainLine * 26 + (rand() - 0.5) * 56
        : roof
          ? tile * 69 + grain[u] * 17 + v * 0.8
          : tile * 30 + grainLine * 34;
      const tone = Math.min(
        255,
        (211 + weather + (rand() - 0.5) * 23) * edges * (u % length < (masonry ? 3 : 1) ? 0.58 : 1)
      );
      const i = (y * width + x) * 4;
      pixels[i] = tone;
      pixels[i + 1] = tone;
      pixels[i + 2] = tone;
      pixels[i + 3] = 255;
    }
  }
  const map = new T.DataTexture(pixels, width, height);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: roof ? 0.032 : 0.013,
    vertexColors: true,
    roughness: 0.88
  });
}

// Keep the silhouettes and main roofs in the persistent settlement batches.
// Near details use a single instance buffer at each site, with no tick loop.
export function settlement(scene, height) {
  const groundY = yardSurface(height);
  const random = stream('settlement'),
    pick = (list) => list[Math.floor(random() * list.length)];
  const trim = 0x49382c,
    slate = 0x474d4d,
    iron = 0x333b3a,
    stone = 0x9b8d79;
  const transforms = [],
    colors = [];
  const dummy = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  function box(p, w, h, d, tint, rotation = 0) {
    dummy.position.copy(p);
    dummy.scale.set(w, h, d);
    if (typeof rotation === 'number') dummy.rotation.set(0, rotation, 0);
    else if (rotation.isQuaternion) dummy.quaternion.copy(rotation);
    else dummy.rotation.copy(rotation);
    dummy.updateMatrix();
    transforms.push(dummy.matrix.clone());
    colors.push(new T.Color(tint));
  }
  function beam(start, end, size, tint) {
    const dir = end.clone().sub(start),
      length = dir.length();
    const rotation = new T.Quaternion().setFromUnitVectors(up, dir.normalize());
    box(start.clone().lerp(end, 0.5), size, length, size, tint, rotation);
  }
  function batch(name, origin, distance) {
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ roughness: 0.84 }),
      transforms.length
    );
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    transforms.forEach((matrix, i) => {
      matrix.elements[12] -= origin.x;
      matrix.elements[13] -= origin.y;
      matrix.elements[14] -= origin.z;
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, colors[i]);
    });
    mesh.computeBoundingSphere();
    const lod = new T.LOD();
    lod.position.copy(origin);
    lod.name = name + ' · 近景';
    lod.addLevel(mesh, 0);
    lod.addLevel(new T.Group(), distance, 0.08);
    scene.add(lod);
    transforms.length = colors.length = 0;
  }
  function station(P, R) {
    // Window sills, weather hoods, mullions and the circular ventilation intake.
    for (let j = 0; j < 60; j++) {
      const a = ((j + 0.5) * Math.PI) / 30;
      if (j % 3 !== 0) {
        box(R(24.21, a, 9.21), 1.39, 0.14, 0.47, 0xb9c4c6, a);
        box(R(24.18, a, 7), 1.22, 0.13, 0.29, 0x758187, a);
        box(R(24.17, a, 8.32), 1.12, 0.075, 0.083, 0x748085, a);
      }
      if (j % 5 === 2) {
        box(R(24.07, a, 3.36), 1.48, 1.29, 0.22, iron, a);
        for (let k = 0; k < 6; k++)
          box(
            R(24.26, a, 2.85 + k * 0.195),
            1.55,
            0.079,
            0.24,
            0x99a29f,
            new T.Euler(0.37, a, 0, 'YXZ')
          );
      }
    }
    // Braced mountings, panel dividers and cable raceways on the service roof.
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 2; j++) {
        const x = -60 + i * 4.36,
          z = -6.7 + j * 7;
        for (const s of [-1, 1]) {
          box(P(x + s * 1.55, 7.08, z - 1.7), 0.13, 1.64, 0.13, iron);
          box(P(x + s * 1.55, 6.97, z + 1.7), 0.13, 0.61, 0.13, iron);
          box(P(x + s * 1.48, 7.8, z), 0.048, 0.06, 5.18, 0x9ba2a7, new T.Euler(0.23, 0, 0));
        }
        for (let k = -2; k <= 2; k++)
          box(
            P(x, 7.804 - k * 0.229, z + k * 0.974),
            4.08,
            0.043,
            0.052,
            0xa9b4b9,
            new T.Euler(0.23, 0, 0)
          );
      }
    for (const s of [-1, 1]) {
      box(P(s * 1.47, 1.16, 24.33), 2.63, 1.52, 0.16, 0x7e8888);
      box(P(s * 0.27, 2, 24.44), 0.09, 1.06, 0.13, 0xc5ced2);
      beam(P(s * 3.06, 1.32, 29.6), P(s * 3.06, -0.66, 33.56), 0.085, iron);
      for (let k = 0; k < 4; k++)
        box(P(s * 3.06, 0.73 - 0.66 * k, 29.6 + 1.32 * k), 0.087, 1.18, 0.087, iron);
    }
    batch('观测站 · 通风百叶与光伏支架', P(0, 12, 0), 560);
  }
  function home({ H, w, d, h, slope, ang, chapel, offset, entry, land, ground }) {
    const timber = pick([0x664631, 0x604a39, 0x584638, 0x78533a]);
    const shutters = pick([0x44574c, 0x69503b, 0x625e50, 0x425054]);
    const half = w / 2,
      end = d / 2,
      span = half + 0.95,
      ridge = h + half * slope;
    const place = (x, y, z, b, a, c, color) => box(H(x, y, z), b, a, c, color, ang);
    const onLand = (x, z, dy) => {
      const p = H(x, 0, z);
      p.y = groundY(p.x, p.z) + dy;
      return p;
    };
    place(0, ridge + 0.29, 0, 0.43, 0.26, d + 2.11, slate);
    for (const s of [-1, 1]) {
      // Fascia and gutters run just below the real roof overhang.
      place(s * span, h - 0.95 * slope - 0.13, 0, 0.21, 0.32, d + 2.03, trim);
      place(s * (span + 0.16), h - 0.95 * slope - 0.18, 0, 0.19, 0.15, d + 2.06, iron);
      const eave = h - 0.95 * slope - 0.25;
      const pipeZ = s * (end - 0.41);
      beam(H(s * (span + 0.16), eave, pipeZ), H(s * (half + 0.15), eave - 0.31, pipeZ), 0.107, iron);
      beam(H(s * (half + 0.15), eave - 0.31, pipeZ), H(s * (half + 0.15), 0.12, pipeZ), 0.107, iron);
      place(0, 0.27, s * end, w + 0.23, 0.55, 0.23, stone);
      place(s * half, 0.27, 0, 0.22, 0.55, d + 0.21, stone);
      for (const q of [-1, 1]) {
        place(q * (half - 0.08), h * 0.49, s * (end - 0.03), 0.33, h, 0.31, timber);
        beam(
          H(0, ridge + 0.09, s * (end + 0.93)),
          H(q * span, h - 0.95 * slope + 0.09, s * (end + 0.93)),
          0.24,
          timber
        );
        const cx = q * 0.27 * w;
        place(cx, h * 0.756, s * (end + 0.13), 2.01, 0.142, 0.44, trim);
        place(
          cx,
          h * 0.56,
          s * (end + 0.089),
          1.59,
          h * 0.3,
          0.032,
          random() < 0.12 ? 0x9d7955 : 0x354045
        );
      }
      for (let i = -1; i <= 1; i++) {
        const z = i * d * 0.286;
        place(s * (half + 0.1), h * 0.57, z, 0.115, h * 0.337, 0.094, timber);
        place(s * (half + 0.1), h * 0.58, z, 0.119, 0.096, 1.67, timber);
        place(s * (half + 0.13), h * 0.39, z, 0.34, 0.135, 2.05, trim);
        place(s * (half + 0.13), h * 0.749, z, 0.39, 0.14, 2.04, trim);
        if (!chapel)
          for (const q of [-1, 1])
            place(s * (half + 0.08), h * 0.57, z + q * 1.078, 0.153, h * 0.344, 0.47, shutters);
      }
    }
    // Flashing, cap and paired flue pots.
    const stack = (dy, b, a, c, color) => place(-0.27 * w, h + dy, -0.18 * d, b, a, c, color);
    stack(3.12, 0.93, 0.14, 1.16, trim);
    stack(3.58, 1.12, 0.19, 1.29, stone);
    for (const q of [-1, 1]) place(-0.27 * w, h + 3.87, -0.18 * d + q * 0.26, 0.31, 0.5, 0.32, 0x754c39);
    const porch = (x, y, z) => H(x, y + entry, end + z);
    // Individually founded landings and masonry flights, even on cross-slopes.
    const floor = entry + 0.14;
    place(0, floor - 0.17, end + 1.02, 4.42, 0.34, 2.21, chapel ? stone : timber);
    for (const s of [-1, 1]) {
      for (const z of [0.32, 1.83]) {
        const bottom = land(s * 1.88, end + z) - ground - 0.35;
        const rise = Math.max(0.4, floor - bottom);
        place(s * 1.88, floor - rise / 2, end + z, 0.39, rise, 0.4, timber);
      }
      place(s * 1.9, floor + 0.47, end + 1.04, 0.12, 0.13, 1.85, timber);
      place(s * 1.9, floor + 0.91, end + 1.04, 0.16, 0.13, 1.85, timber);
      if (chapel) place(s * 1.9, floor + 0.48, end + 1.87, 0.16, 1.09, 0.16, timber);
    }
    const stepRun = 0.349;
    const maxSteps = Math.floor((offset - end - 6.5) / stepRun);
    let count = 2;
    const level = (i) => land(0, end + 2.12 + i * stepRun) - ground;
    while (count < maxSteps && floor - level(count) > count * 0.205) count++;
    const drop = Math.max(0.05, floor - level(count));
    const rise = drop / (count + 1);
    for (let k = 0; k < count; k++) {
      const top = floor - rise * (k + 1);
      const depth = Math.max(0.33, top - level(k) - 0.04 + 0.52);
      place(
        0,
        top - depth / 2,
        end + 2.12 + stepRun * (k + 0.5),
        2.67,
        depth,
        stepRun + 0.016,
        k % 2 ? 0x817564 : 0x736650
      );
    }
    if (count > 4)
      for (const s of [-1, 1]) {
        const x = s * 1.23;
        beam(porch(x, 1.08, 2.1), porch(x, 1.08 - drop, 2.12 + count * stepRun), 0.107, timber);
        for (const k of [0, Math.floor(count / 2), count - 1])
          place(
            x,
            floor + 0.43 - k * rise,
            end + 2.16 + stepRun * (k + 0.36),
            0.092,
            1.02,
            0.092,
            timber
          );
      }
    // Split exposed downhill walls into occupied lower floors. The entrance
    // stays clear while the flanking basement windows follow the grade.
    for (const s of [-1, 1]) {
      place(0, -0.15, s * end, w + 0.36, 0.25, 0.32, trim);
      for (const q of [-1, 1]) {
        const x = q * w * 0.318,
          base = land(x, s * end) - ground;
        for (let y = -1.53; y > base + 0.75; y -= 2.65) {
          place(x, y, s * (end + 0.06), 1.54, 1.24, 0.16, 0x2b3738);
          place(x, y - 0.69, s * (end + 0.18), 1.89, 0.17, 0.41, stone);
          place(x, y + 0.72, s * (end + 0.16), 1.87, 0.21, 0.36, timber);
          place(x, y, s * (end + 0.16), 0.12, 1.27, 0.12, timber);
        }
      }
      for (let k = -1; k <= 1; k++) {
        const z = k * d * 0.315,
          base = land(s * half, z) - ground;
        if (base < -2.3) {
          place(s * (half + 0.06), -1.52, z, 0.19, 1.12, 1.55, 0x303b3a);
          place(s * (half + 0.19), -2.13, z, 0.38, 0.17, 1.83, stone);
        }
      }
    }
    if (entry < -3.8) {
      place(0, entry + 3.56, end + 0.085, w + 0.18, 0.27, 0.28, timber);
      place(0, 1.92, end + 0.08, 1.48, 1.76, 0.19, 0x34403c);
      place(0, 1.9, end + 0.21, 0.12, 1.78, 0.12, timber);
    }
    if (chapel) {
      place(0, 13.73, 0.29 * d, 5.96, 0.3, 5.95, 0xb0a18b);
      for (const s of [-1, 1]) {
        for (let j = 0; j < 8; j++)
          place(0, 10.63 + j * 0.26, 0.29 * d + s * 2.88, 1.81, 0.13, 0.23, timber);
        place(s * 2.73, 11.6, 0.29 * d, 0.15, 2.59, 1.83, slate);
      }
      return;
    }
    place(0, entry + 2.77, end + 0.16, 2.15, 0.19, 0.23, trim);
    for (const s of [-1, 1]) {
      place(s * 0.94, entry + 1.53, end + 0.18, 0.15, 2.51, 0.19, trim);
      place(s * 0.41, entry + 1.88, end + 0.14, 0.67, 1.04, 0.05, 0x3b4544);
      place(s * 0.41, entry + 0.83, end + 0.15, 0.62, 0.74, 0.073, timber);
      beam(porch(1.81 * s, 2.19, 1.8), porch(s * 1.18, 2.88, 1.8), 0.125, timber);
    }
    place(0.69, entry + 1.29, end + 0.211, 0.105, 0.256, 0.107, 0xc49b5a);
    place(-1.22, entry + 2.15, end + 0.26, 0.24, 0.43, 0.26, 0xc6a56d);
    place(-1.22, entry + 2.407, end + 0.26, 0.36, 0.11, 0.37, iron);
    // Short paths turn toward the road. Stop the outlying cottages at the
    // garden boundary so the paths never run through the next row of houses.
    const side = random() < 0.5 ? -1 : 1;
    const bend = (random() - 0.5) * 3;
    const pathStart = 2.57 + count * stepRun;
    const run = Math.min(9, offset - end - pathStart - 4.1);
    for (let k = 0; k < run; k++) {
      const t = k / run;
      box(
        onLand(bend * t * t, end + pathStart + k, -0.21),
        1.51 + random() * 0.42,
        0.63,
        0.91 + random() * 0.12,
        pick([0x9f9075, 0x99876f, 0x958971, 0xa79981]),
        ang + random() * 0.19 - 0.095
      );
    }
    if (random() < 0.75) {
      const x = side * (half + 1.61);
      let last;
      for (let j = 0; j < 5; j++) {
        const post = onLand(x, end - 3 + j * 2.13, 0.46);
        box(post, 0.146, 1.61, 0.16, timber, ang);
        if (last)
          for (const y of [-0.08, 0.45]) {
            const rise = new T.Vector3(0, y, 0);
            beam(last.clone().add(rise), post.clone().add(rise), 0.111, timber);
          }
        last = post;
      }
    }
    if (random() < 0.49) {
      const x = -side * (half + 0.57);
      const base = onLand(x, -0.21 * d + 1, 0);
      const left = onLand(x, -0.21 * d - 0.1, 0),
        right = onLand(x, -0.21 * d + 2.1, 0);
      const top = Math.max(base.y, left.y, right.y) + 0.07;
      const depth = top - Math.min(base.y, left.y, right.y) + 0.23;
      base.y = top - depth / 2;
      box(base, 1.15, depth, 2.32, trim, ang);
      const rows = 3 + Math.floor(random() * 4);
      for (let r = 0; r < rows; r++)
        for (let j = 0; j < 7 - r; j++) {
          const p = H(x + random() * 0.12, 0, -0.21 * d + (j + r * 0.5) * 0.329);
          p.y = top + 0.096 + r * 0.195;
          box(
            p,
            0.84 + random() * 0.16,
            0.192,
            0.323,
            pick([0xa47a4d, 0x855b3b, 0x76472e, 0x977457]),
            ang
          );
        }
    }
  }
  return {
    groundY,
    home,
    station,
    finish: () => batch('松溪村 · 屋脊与庭院', new T.Vector3(-1250, -106, -970), 680)
  };
}
