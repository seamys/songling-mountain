import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial
} from 'three';
import { stream } from '../core/generation.js';

// Small pockets of moisture beneath the eaves and at the edge of the clearing.
// Each ellipse is deliberately set back from the gravel, paving and side stairs.
const banks = [
  [
    [-24.4, -5.82, 1.85, 0.76],
    [-20.1, -6.66, 1.76, 1.1],
    [-15.17, -6.31, 1.42, 0.68],
    [-12.3, -5.23, 1.27, 0.68],
    [-11.42, -7.77, 1.66, 0.94],
    [-8.67, -6.36, 1.79, 0.79],
    [-6.01, -8.01, 1.12, 0.81],
    [-4.16, -6.84, 1.44, 0.94],
    [-2.46, -4.88, 1.46, 0.81],
    [0.12, -5.73, 1.12, 0.88],
    [2.26, -4.62, 1.41, 0.66],
    [3.52, -7.43, 1.2, 0.96]
  ],
  [
    [-23.4, 13.45, 1.74, 0.72],
    [-19.92, 13.98, 1.1, 0.78],
    [-16.3, 15.55, 0.95, 0.85],
    [-19.32, 17.65, 1.66, 1.04],
    [-1.91, 12.43, 1.05, 0.83],
    [1.54, 11.98, 1.66, 0.74],
    [-0.17, 14.17, 1.84, 0.87],
    [-2.06, 16.32, 1.15, 1.04]
  ]
];
const { sin, cos, PI } = Math;
const fronds = [0x566033, 0x737942, 0x586838, 0x69733f, 0x495832].map((c) => new Color(c));
const litter = [0x745433, 0x967449, 0x75532e, 0x725f3e, 0x574630, 0x9a673b].map((c) => new Color(c));

// The triangulated slope differs from the analytical terrain, especially
// on the uphill edge of the road. Conform both shadow rings to that surface.
function rootShade(scene, sample, feet) {
  const position = [],
    rgba = [],
    faces = [];
  const n = 10;
  for (const [x, z, r] of feet) {
    const first = position.length / 3;
    position.push(x, sample(x, z) + 0.012, z);
    rgba.push(0.01, 0.008, 0.005, 0.8);
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n;
        const d = r * (ring ? 5.8 + Math.sin(x + i * 2.3) : 1.68);
        const u = x + Math.cos(a) * d,
          v = z + Math.sin(a) * d;
        position.push(u, sample(u, v) + 0.012, v);
        rgba.push(0.014, 0.011, 0.006, ring ? 0 : 0.55);
        const m = first + 1 + n * ring + i,
          other = m + (i === n - 1 ? 1 - n : 1);
        if (!ring) faces.push(first, m, other);
        else faces.push(m - n, m, other, m - n, other, other - n);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(position, 3));
  geo.setAttribute('color', new Float32BufferAttribute(rgba, 4));
  geo.setIndex(faces);
  const shade = new Mesh(
    geo,
    new MeshBasicMaterial({
      side: DoubleSide,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      forceSinglePass: true
    })
  );
  shade.name = '林缘根荫';
  scene.add(shade);
}

export function undergrowth(scene, sample) {
  const feet = scene.getObjectByName('林缘树干')?.userData.feet;
  if (feet?.length) rootShade(scene, sample, feet);
  const rng = stream('undergrowth');
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const meshes = banks.map((pockets, index) => {
    const position = [],
      colors = [],
      faces = [];
    function point(x, y, z, c, k) {
      const i = position.length / 3;
      position.push(x, y, z);
      colors.push(c.r * k, c.g * k, c.b * k);
      return i;
    }

    // A folded blade. Ground litter samples the terrain at each of its five
    // vertices. On a live frond the same fold follows the arch of the stem.
    function blade(x, z, dx, dz, width, base, rise, c, light) {
      const length = Math.hypot(dx, dz);
      const ux = (dz * width) / length,
        uz = (-dx * width) / length;
      function tip(t, s, lift, tint) {
        const a = x + t * dx + s * ux,
          b = z + t * dz + s * uz;
        const y = base === null ? sample(a, b) + 0.004 : base + rise * t;
        return point(a, y + lift * width, b, c, tint * light);
      }
      const a = tip(0, 0, 0, 0.6),
        b = tip(0.41, 1, 0.07, 0.88),
        m = tip(0.5, 0, 0.36, 1.15),
        e = tip(0.57, -0.83, 0.16, 0.77),
        end = tip(1, 0, 0.08, 1);
      faces.push(a, m, b, b, m, end, a, e, m, m, e, end);
    }

    function fern(x, z, size) {
      const phase = rng() * 2 * PI;
      for (let j = 0; j < 6; j++) {
        const angle = phase + j * 2.4 + 0.34 * rng(),
          dx = cos(angle),
          dz = sin(angle);
        const reach = size * (0.64 + 0.45 * rng()),
          h = size * (0.62 + 0.54 * rng());
        const c = fronds[Math.floor(rng() * fronds.length)];
        let left, right;
        for (let n = 0; n <= 8; n++) {
          const t = n / 8,
            dist = reach * t * (0.36 + 0.64 * t);
          const u = x + dist * dx,
            v = z + dist * dz;
          const y = sample(u, v) - 0.008 + h * t * (2.94 - 2.51 * t);
          const w = 0.0036 - 0.0028 * t,
            light = 0.41 + 0.65 * t;
          const a = point(u - dz * w, y, v + dx * w, c, light);
          const b = point(u + dz * w, y, v - dx * w, c, light);
          if (n) faces.push(left, a, right, right, a, b);
          left = a;
          right = b;
          if (!n || n === 8) continue;
          for (const side of [-1, 1]) {
            const span = size * (0.11 + 0.123 * sin(PI * t)) * (0.8 + 0.31 * rng()) * (1 - 0.43 * t);
            const sweep = 0.43 + 0.41 * t;
            blade(
              u,
              v,
              span * (dx * sweep + dz * side),
              span * (dz * sweep - dx * side),
              size * (0.028 + 0.022 * t),
              y,
              span * (0.48 - 0.67 * t + 0.2 * rng()),
              c,
              light * (0.86 + 0.28 * rng())
            );
          }
        }
      }
    }

    for (const [cx, cz, rx, rz] of pockets) {
      // Tallest at the centre, smaller companion crowns leaning outwards.
      for (let k = 0; k < 3; k++) {
        const a = rng() * 2 * PI,
          r = k ? 0.28 + 0.45 * rng() : 0.08;
        fern(cx + rx * r * cos(a), cz + rz * r * sin(a), k ? 0.19 + 0.16 * rng() : 0.36 + 0.14 * rng());
      }
      for (let i = 0; i < 76; i++) {
        const a = rng() * 2 * PI,
          r = rng() ** 0.62;
        const x = cx + rx * r * cos(a),
          z = cz + rz * r * sin(a);
        const angle = rng() * 2 * PI,
          length = 0.055 + 0.093 * rng();
        const dx = length * cos(angle),
          dz = length * sin(angle);
        const c = litter[Math.floor(rng() * litter.length)];
        blade(x, z, dx, dz, length * (0.15 + 0.1 * rng()), null, 0, c, 0.55 + 0.53 * rng());
        // Brown paired needles, rooted at a common sheath.
        const u = x + dz,
          v = z - dx;
        const start = point(u, sample(u, v) + 0.004, v, c, 0.43);
        for (const turn of [0.12, 0.39]) {
          const ex = u + dx + turn * dz,
            ez = v + dz - turn * dx;
          const end = point(ex, sample(ex, ez) + 0.006, ez, c, 0.85);
          const edge = point(u + dz * 0.03, sample(u, v) + 0.005, v - dx * 0.03, c, 0.69);
          faces.push(start, end, edge);
        }
      }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, material);
    mesh.name = index ? '车道林缘蕨丛' : '露台坡地蕨丛';
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return mesh;
  });
  return function update(eye) {
    for (const mesh of meshes) {
      const { center, radius } = mesh.geometry.boundingSphere;
      mesh.visible = eye.distanceToSquared(center) < (radius + 47) ** 2;
    }
  };
}
