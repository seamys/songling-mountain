import { stream } from '../core/generation.js';
import * as T from 'three';

// The split-level landing, sleeping room and wet room share a single datum.
// Dimensions in metres. The north face of the bed wall is the dressing room.
export function suite(ctx) {
  const { B, add, rod, make, wood, rock, zinc, oak, cedar, trim, brass, larch, bark } = ctx;
  const Y = 1.02,
    P = Math.PI,
    { sin, cos, abs, max, min, exp } = Math;
  const wall = make({ roughness: 0.94 }),
    wool = ctx.weave(make({ roughness: 1, side: T.DoubleSide })),
    porcelain = make({ roughness: 0.23 });
  const metal = make({ roughness: 0.37, metalness: 0.51 }),
    leather = ctx.weave(make({ roughness: 0.61 }), true),
    lamps = make({ emissive: 0xffb961, emissiveIntensity: 0.82 });
  const shade = make({ roughness: 0.8, emissive: 0xffb460, emissiveIntensity: 0.5, side: T.DoubleSide });
  ctx.weave(shade);
  const milk = 0xe6d8ba,
    sage = 0x70775c,
    clay = 0x9f5139,
    forest = 0x354f45,
    black = 0x252626,
    night = 0x47372d;
  const cube = new T.BoxGeometry(1, 1, 1, 5, 5, 5),
    ball = new T.SphereGeometry(1, 18, 11);
  const random = stream('suite');
  const cyl = (x, y, z, rt, rb, h, c, m = wood, a = null, n = 20) =>
    add(new T.CylinderGeometry(rt, rb, h, n), x, y, z, 1, 1, 1, c, m, a);
  const oval = (x, y, z, rx, ry, rz, c, m = porcelain, a = null) =>
    add(ball, x, y, z, rx, ry, rz, c, m, a);
  const hoop = (x, y, z, r, t, c = brass, m = metal, a = [P / 2, 0, 0]) =>
    add(new T.TorusGeometry(r, t, 5, 32), x, y, z, 1, 1, 1, c, m, a);
  const book = (x, y, z, c, w = 0.177, t = 0.03, h = 0.23, a = 0) => {
    const rot = [0, a, 0];
    B(x, y + t / 2, z, w, t, h, 0xcdb997, wall, rot);
    for (const s of [0, t]) B(x, y + s, z, w + 0.008, 0.004, h + 0.008, c, wool, rot);
    B(x - w * 0.5 * cos(a), y + t * 0.5, z + w * 0.5 * sin(a), 0.01, t, h, c, wool, rot);
  };
  const pillow = (x, y, z, w, h, d, c, a = null, m = wool) => {
    const g = cube.clone(),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) * 2,
        A = p.getY(i) * 2,
        Z = p.getZ(i) * 2;
      const t = (abs(X) ** 3.9 + abs(A) ** 3.5 + abs(Z) ** 3.7) ** (-1 / 3.7);
      const dip =
        x > -23.3 && x < -23 && z < 8.81 && z > 8.1 && A > 0 ? 0.32 * exp(-7 * (X * X + Z * Z)) : 0;
      p.setXYZ(i, X * t * 0.5, (A * t + 0.018 * cos(Z * 17 + X * 8) - dip) * 0.5, Z * t * 0.5);
    }
    g.computeVertexNormals();
    add(g, x, y, z, w, h, d, c, m, a);
  };
  // Parametric cloth surfaces retain folds and irregular hems even up close.
  function skin(nx, nz, sample, c, m = wool) {
    const vertices = [],
      idx = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        vertices.push(...sample(i / nx, j / nz));
        const k = j * (nx + 1) + i;
        if (i * j) idx.push(k - 2 - nx, k - 1, k, k - 2 - nx, k, k - 1 - nx);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, 0, 0, 0, 1, 1, 1, c, m);
  }
  // Sloping ceiling, infill and a full-height partition. Keep the landing free.
  const ceiling = (x) => 4.19 - 0.096 * (x + 22.201);
  function crossWall(x0, x1, z, paint) {
    const x = (x0 + x1) / 2,
      w = x1 - x0,
      H = ceiling(x1) - Y - 0.025;
    B(x, Y + H * 0.5, z, w, H, 0.142, paint, wall);
    const n = Math.ceil(w / 0.113);
    for (let k = 0; k < n; k++) {
      const px = x0 + ((k + 0.5) * w) / n,
        dy = max(0.02, ceiling(px) - Y - H);
      B(px, Y + H + dy * 0.5, z, w / n + 0.002, dy + 0.01, 0.137, paint, wall);
    }
    B(x, Y + H - 0.121, z + 0.059, w, 0.243, 0.096, oak);
    B(x, Y + 0.075, z, w, 0.15, 0.173, trim);
  }
  crossWall(-26.21, -20.765, 7.814, 0xb9a081);
  B(-20.781, 2.478, 7.813, 0.115, 2.916, 0.185, trim);
  // Oiled fir floorboards and fitted threshold strips.
  for (let i = 0; i < 41; i++) {
    const x = -26.21 + (i + 0.5) * 0.191;
    let z = x < -23.545 ? 7.893 : 5.268;
    if (x > -20.74) z = 5.204;
    let j = 1;
    while (z < 11.847) {
      const d = min(11.849 - z, (j === 1 ? 1.19 : 3.44) + random() * 1.62);
      B(
        x,
        1.027,
        z + d * 0.5,
        0.189,
        0.014,
        max(0.002, d - 0.003),
        oak,
        ctx.floor,
        null,
        0.722 + random() * 0.254
      );
      z += d;
      j++;
    }
  }
  // Separate bath, pocket door and brass pull on the leading edge. The clear
  // opening is 1.01 m; the panel runs inside the north wall cassette.
  const split = -23.543;
  for (const [a, b] of [
    [5.266, 6.363],
    [7.381, 7.789]
  ]) {
    B(split, 2.632, (a + b) / 2, 0.157, 3.24, b - a, 0x9d8266, wall);
    B(split + 0.084, 2.184, b - 0.027, 0.062, 2.306, 0.076, oak);
  }
  B(split, 3.686, 6.87, 0.166, 1.129, 1.024, 0x93765d, wall);
  for (const z of [6.37, 7.38]) B(split, 2.092, z, 0.193, 2.174, 0.053, trim);
  B(split, 3.163, 6.883, 0.199, 0.088, 1.11, trim);
  B(split, 1.043, 6.874, 0.205, 0.034, 0.973, brass, metal);
  B(split, 2.092, 6.349, 0.084, 2.096, 0.05, oak);
  B(split + 0.041, 1.994, 6.351, 0.012, 0.218, 0.034, brass, metal);
  // A deep-tiled shower, low curb, long drain and leaded bronze pipe.
  B(-24.912, 1.034, 6.511, 2.604, 0.03, 2.461, 0x48443a, wall);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      B(
        -26.21 + 0.3245 * (i + 0.5),
        1.053,
        5.279 + 0.307 * (j + 0.5),
        0.319,
        0.012,
        0.302,
        0x777465,
        rock,
        null,
        0.63 + 0.27 * random()
      );
    }
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 10; j++) {
      const y = 1.172 + j * 0.223,
        clr = [0x456155, 0x566c61, 0x53675f, 0x4e675e][~~(random() * 4)];
      B(-26.075 + i * 0.232, y, 5.295, 0.227, 0.218, 0.046, clr, porcelain);
      B(-26.183, y, 5.392 + i * 0.222, 0.043, 0.218, 0.217, clr, porcelain);
    }
  // Screen stops short, allowing entry from the washstand. Frosted glass has
  // a fixed tint to stay independent from the exterior reflection probe.
  B(-25.574, 1.089, 6.654, 1.161, 0.089, 0.099, 0xbcb39f, rock);
  for (const x of [-26.12, -24.994]) B(x, 2.161, 6.654, 0.041, 2.202, 0.041, 0x594934, metal);
  for (const y of [1.161, 3.254]) B(-25.557, y, 6.654, 1.171, 0.033, 0.04, 0x594934, metal);
  for (let i = 0; i < 34; i++) {
    const c = i % 2 === 0 ? 0x74837a : 0x64756b;
    B(-26.093 + 0.0325 * i, 2.206, 6.655, 0.026, 2.054, 0.013, c, porcelain);
  }
  B(-26.012, 1.064, 5.973, 0.058, 0.015, 1.016, 0x41413d, zinc);
  cyl(-26.043, 2.503, 5.94, 0.014, 0.014, 1.27, brass, metal);
  rod([-26.043, 3.124, 5.94], [-25.665, 3.124, 5.94], 0.022, brass, metal);
  cyl(-25.665, 3.073, 5.94, 0.053, 0.121, 0.079, brass, metal);
  cyl(-26.044, 1.946, 5.939, 0.031, 0.031, 0.33, brass, metal, [P / 2, 0, 0]);
  B(-26.014, 2.147, 6.39, 0.282, 0.025, 0.23, bark);
  for (let j = 0; j < 3; j++)
    cyl(
      -26.071 + j * 0.073,
      2.23,
      6.38,
      0.021,
      0.033,
      0.142,
      [0x734321, 0xccb890, 0x303431][j],
      porcelain
    );
  // Wall-hung WC with cistern against the west wall, clear approach to east.
  B(-26.038, 1.618, 7.201, 0.244, 1.121, 0.904, 0xb0a78d, wall);
  B(-26.039, 2.197, 7.195, 0.272, 0.047, 0.935, 0x675a4e, rock);
  B(-25.908, 1.937, 7.203, 0.017, 0.144, 0.242, brass, metal);
  pillow(-25.636, 1.338, 7.21, 0.579, 0.282, 0.387, 0xddd5bd, null, porcelain);
  pillow(-25.624, 1.508, 7.21, 0.602, 0.069, 0.421, milk, null, porcelain);
  cyl(-25.989, 2.288, 7.42, 0.071, 0.071, 0.144, 0xd8d4c7, wool);
  // Recessed vanity. Rolled towels, tray and an old amber pump bottle.
  B(-24.282, 1.591, 5.634, 1.201, 0.497, 0.586, bark);
  for (let i = 0; i < 2; i++) {
    B(-24.282, 1.473 + i * 0.236, 5.946, 1.181, 0.218, 0.039, oak);
    B(-24.282, 1.514 + i * 0.236, 5.981, 0.269, 0.017, 0.032, brass, metal);
  }
  B(-24.279, 1.873, 5.637, 1.254, 0.086, 0.683, 0xb0a18b, rock);
  oval(-24.29, 1.941, 5.702, 0.325, 0.099, 0.215, 0xd8d0b9);
  oval(-24.29, 2.016, 5.702, 0.284, 0.032, 0.188, 0xbdb69f);
  cyl(-24.302, 2.055, 5.455, 0.016, 0.016, 0.301, brass, metal);
  rod([-24.302, 2.197, 5.455], [-24.302, 2.197, 5.659], 0.026, brass, metal);
  cyl(-23.828, 2.01, 5.604, 0.039, 0.052, 0.187, 0x915a27, porcelain);
  cyl(-23.828, 2.129, 5.604, 0.023, 0.019, 0.063, black, metal);
  B(-23.806, 2.16, 5.604, 0.073, 0.01, 0.018, black, metal);
  for (let j = 0; j < 2; j++)
    cyl(-24.77 + 0.124 * j, 1.98, 5.689, 0.063, 0.063, 0.328, 0xd3c7a7, wool, [P / 2, 0, 0]);
  B(-24.3, 2.66, 5.362, 0.965, 0.961, 0.091, cedar);
  B(-24.3, 2.66, 5.417, 0.891, 0.887, 0.027, 0x829592, make({ metalness: 0.86, roughness: 0.15 }));
  for (const x of [-24.841, -23.757]) {
    cyl(x, 2.678, 5.476, 0.043, 0.043, 0.495, 0xffddaf, lamps);
    for (const s of [-1, 1]) cyl(x, 2.678 + s * 0.25, 5.476, 0.049, 0.049, 0.041, brass, metal);
  }
  for (const z of [7.611, 7.654]) B(-24.53, 2.116, z, 1.27, 0.033, 0.039, brass, metal);
  for (let n = 0; n < 2; n++)
    skin(
      36,
      11,
      (u, v) => [
        -25.04 + 0.545 * n + u * 0.42,
        2.141 - v * (0.714 - 0.12 * n) + 0.011 * cos(u * 23),
        7.606 - 0.026 * sin(u * 31 + 0.92 * v)
      ],
      n ? 0xc2ad8b : sage
    );

  // Shallow hanging and folded storage facing a bench. A coat and russet shirt
  // have been left on their hangers instead of behind the closed oak shutters.
  B(-22.12, 2.162, 5.326, 2.55, 2.241, 0.082, bark);
  for (const x of [-23.39, -22.55, -21.19, -20.85]) B(x, 2.166, 5.567, 0.053, 2.252, 0.59, oak);
  for (const y of [1.092, 1.437, 2.943, 3.278]) B(-22.123, y, 5.563, 2.583, 0.058, 0.596, oak);
  B(-22.11, 1.261, 5.851, 2.487, 0.271, 0.034, cedar);
  B(-22.968, 2.18, 5.869, 0.796, 1.474, 0.043, oak);
  B(-22.681, 2.06, 5.91, 0.027, 0.238, 0.031, brass, metal);
  rod([-22.548, 2.798, 5.607], [-21.182, 2.798, 5.607], 0.033, brass, metal);
  const coats = [0x7f7656, 0xa18c74, 0x8f573e, 0xb9b39e, 0x373e3d, 0x4b5141, 0x6b6458, 0x987d5d];
  for (let i = 0; i < 8; i++) {
    const x = -22.433 + i * 0.149 + (i > 4 ? 0.144 : 0),
      h = 0.796 + random() * 0.313;
    hoop(x, 2.786, 5.597, 0.043, 0.007, brass, metal, [0, P / 2, 0]);
    for (const s of [-1, 1]) rod([x, 2.75, 5.597], [x, 2.66, 5.597 + s * 0.201], 0.023, 0x937551);
    for (const s of [-1, 1])
      skin(
        13,
        12,
        (u, v) => {
          const z = 5.601 + (u - 0.5) * (0.43 + 0.11 * v);
          return [
            x + s * (0.046 + 0.019 * sin(u * 29 + 2 * v) + v * 0.015),
            2.732 - 0.148 * abs(u - 0.5) - v * h + 0.022 * sin(u * 12 + v * 2),
            z + 0.03 * v * sin(v * 3)
          ];
        },
        coats[i]
      );
    pillow(x + 0.018, 2.63 - h * 0.434, 5.79, 0.139, h * 0.877, 0.105, coats[i], [-0.18, 0.19, 0]);
  }
  for (let i = 0; i < 3; i++) {
    pillow(-21.021, 1.535 + i * 0.169, 5.618, 0.237, 0.157, 0.397, i === 1 ? clay : milk);
    B(-21.016, 1.616 + i * 0.167, 5.571, 0.321, 0.043, 0.584, larch);
  }
  B(-22.438, 1.448, 7.535, 1.817, 0.071, 0.411, cedar);
  for (const x of [-23.266, -21.603]) B(x, 1.238, 7.534, 0.096, 0.395, 0.384, bark);
  pillow(-22.733, 1.531, 7.54, 1.172, 0.107, 0.396, sage);
  // A knitted pullover drapes over the edge of the dressing bench.
  skin(
    29,
    26,
    (u, v) => [
      -22.151 + 0.413 * u + 0.052 * sin(5 * v),
      1.51 - 0.264 * max(0, v - 0.55) * 2.12 + 0.013 * sin(u * 31 + v * 4),
      7.688 - 0.366 * min(1, v / 0.55) + 0.018 * sin(u * 31)
    ],
    clay
  );
  for (let j = 0; j < 7; j++) B(-21.911 + j * 0.119, 2.374, 7.719, 0.025, 1.635, 0.051, oak);
  B(-22.687, 2.376, 7.698, 0.805, 1.231, 0.114, bark);
  B(-22.686, 2.38, 7.632, 0.735, 1.158, 0.024, 0x9e9d85, metal);
  for (const s of [-1, 1]) {
    const x = -22.795 + 0.116 * s;
    oval(x, 1.082, 7.141, 0.084, 0.051, 0.164, 0x684637, leather, [0, 0.139 + s * 0.117, 0]);
    oval(x, 1.14, 7.188, 0.08, 0.048, 0.089, 0x453a32, leather);
  }
  // Master bedroom. The frame faces the tree-lined windows. Thick linen follows
  // the mattress edge, with compressed folds near the sleeper and a turned cuff.
  const X = -23.66;
  B(X, 1.246, 9.104, 1.806, 0.378, 1.93, night);
  B(X, 1.383, 9.05, 2.054, 0.161, 2.214, cedar);
  B(X, 1.357, 10.143, 2.05, 0.049, 0.018, larch);
  B(X, 1.847, 7.972, 3.673, 1.227, 0.117, cedar);
  for (let i = 0; i < 28; i++) {
    const x = X + (0.5 + i - 14) * 0.129;
    B(x, 1.837, 8.031, 0.122, 1.152, 0.039, oak, wood, null, 0.71 + random() * 0.29);
  }
  B(X, 2.466, 7.971, 3.799, 0.057, 0.205, trim);
  pillow(X, 1.535, 9.076, 1.942, 0.213, 2.102, 0xdbcfb8);
  // Striped handwoven rug anchored below the bed with a border and fringed ends.
  const rugZ = 9.653,
    carpet = ctx.weave(make({ roughness: 1, aoMap: ctx.shade.texture }));
  B(X, 1.047, rugZ, 3.545, 0.025, 2.756, 0x86462d, carpet);
  for (let j = 0; j < 25; j++) {
    B(X, 1.061, 8.395 + 0.105 * j, 3.492, 0.002, 0.087, j % 2 === 0 ? 0x764032 : 0x824b35, carpet);
  }
  for (const sign of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const c = [0x472b21, 0xbe9763, 0x5f4226, 0xbe9763, 0x413831][k];
      B(X, 1.064, rugZ + sign * (1.152 + 0.043 * k), 3.444, 0.002, 0.034, c, carpet);
      B(X + sign * (1.539 + 0.043 * k), 1.064, rugZ, 0.031, 0.002, 2.706, c, carpet);
    }
  for (let k = 0; k < 25; k++)
    for (const s of [-1, 1]) {
      const x = X - 1.433 + k * 0.119,
        z = rugZ + s * 1.078;
      B(x, 1.066, z, 0.063, 0.003, 0.063, k % 2 ? 0xbc8151 : 0x3a392c, carpet, [0, P / 4, 0]);
    }
  for (const s of [-1, 1])
    for (let k = 0; k < 110; k++)
      B(
        X - 1.733 + 0.0316 * k,
        1.05,
        rugZ + s * 1.423,
        0.014,
        0.013,
        0.094 + random() * 0.049,
        0xccb181,
        carpet,
        [0, (random() - 0.5) * 0.32, 0]
      );
  for (const s of [-1, 1]) {
    pillow(X + s * 0.476, 1.791, 8.277, 0.923, 0.261, 0.611, 0xcdbda0, [0.27, 0.07 * s, 0.036]);
    pillow(X + s * 0.483, 1.792, 8.447 + s * 0.076, 0.849, 0.242, 0.564, milk, [
      0.25,
      -0.13 * s,
      0.072 * s
    ]);
  }
  const clamp = (t) => max(0, min(1, t));
  const bed = (u, v) => {
    const a = u * 2 - 1,
      edge = max(0, (abs(a) - 0.814) / 0.186),
      end = max(0, (v - 0.783) / 0.217);
    const b = clamp(v / 0.783),
      side = Math.sign(a) * (min(0.938, abs(a) * 1.154) + 0.067 * sin(edge * 1.79));
    const x = X + side + 0.032 * v + 0.018 * sin(10 * v + 2 * a);
    const z =
      8.594 +
      b * 1.482 +
      0.115 * sin(end * 1.74) +
      (0.097 * sin(a * 4) - 0.23 * a + 0.038 * sin(a * 10)) * (1 - b);
    const r = exp(-((u - 0.295) ** 2 * 36 + (v - 0.329) ** 2 * 45));
    const y =
      1.726 -
      0.319 * edge ** 1.47 -
      0.303 * end ** 1.61 +
      0.189 * edge * end +
      0.028 * sin(a * 9 + v * 8) +
      0.013 * sin(29 * a - v * 14) +
      0.008 * cos(43 * a + v * 20) +
      r * 0.115 +
      0.014 * sin(8 * v + 38 * a) * edge;
    return [x, y, z];
  };
  skin(78, 51, bed, 0xd6c4a5);
  skin(
    74,
    12,
    (u, v) => {
      const [x, y, z] = bed(u, v * 0.144);
      return [x + 0.001, y + 0.026 + 0.058 * sin(v * P), z - 0.034 + 0.049 * sin(u * 18) * v];
    },
    0xe8d9bd
  );
  // The green camp blanket has slipped off one side at the foot of the bed.
  const blanket = (u, v) => {
    const [x, y, z] = bed(u, 0.537 + 0.294 * v + 0.039 * sin(u * 6) - 0.051 * u);
    return [
      x + 0.048 * u,
      y + 0.032 + 0.009 * sin(36 * u + v * 6) + 0.007 * cos(73 * u - v),
      z + 0.044 * u
    ];
  };
  skin(75, 25, blanket, 0x535f4b);
  for (const [v, w, c] of [
    [0.064, 0.027, 0xc8b692],
    [0.124, 0.016, 0xc8b692],
    [0.762, 0.08, 0x7d4231],
    [0.906, 0.023, 0xd6bd8f]
  ])
    skin(
      73,
      5,
      (u, t) => {
        const [x, y, z] = blanket(u, v + t * w);
        return [x, y + 0.006, z];
      },
      c
    );
  for (let k = 0; k < 77; k++) {
    const [x, y, z] = blanket((k + 0.25) / 77, 1);
    rod([x, y, z], [x + 0.014 * sin(k), y - 0.056 - random() * 0.034, z + 0.07], 0.007, 0xbda27f, wool);
  }
  // Unequal nightstands and brass-shaded bedside lights.
  for (const s of [-1, 1]) {
    const x = X + s * 1.461,
      z = 8.34;
    B(x, 1.32, z, 0.576, 0.491, 0.446, bark);
    B(x, 1.591, z, 0.631, 0.053, 0.519, oak);
    for (let k = 0; k < 2; k++) {
      B(x, 1.203 + k * 0.228, 8.567, 0.556, 0.212, 0.028, larch);
      B(x, 1.25 + k * 0.228, 8.596, 0.169, 0.02, 0.028, brass, metal);
    }
    const lx = x + 0.068 * s;
    cyl(lx, 1.644, 8.258, 0.106, 0.123, 0.051, night, metal);
    cyl(lx, 1.824, 8.258, 0.025, 0.039, 0.329, brass, metal);
    oval(lx, 1.771, 8.258, 0.098, 0.117, 0.098, s < 0 ? forest : 0x965839);
    add(
      new T.CylinderGeometry(0.131, 0.191, 0.263, 32, 1, true),
      lx,
      2.06,
      8.258,
      1,
      1,
      1,
      0xffd89a,
      shade
    );
    oval(lx, 2.029, 8.258, 0.045, 0.061, 0.045, 0xffcc77, lamps);
    for (const k of [-1, 1])
      hoop(lx, 2.06 + k * 0.132, 8.258, k === 1 ? 0.13 : 0.19, 0.0065, trim, metal);
  }
  book(-22.336, 1.621, 8.366, forest, 0.18, 0.041, 0.234, 0.093);
  book(-22.344, 1.666, 8.376, clay, 0.155, 0.029, 0.216, -0.133);
  for (const s of [-1, 1]) {
    hoop(-22.313 + s * 0.034, 1.707, 8.395, 0.028, 0.0024, 0x59442a);
    rod([-22.313 + s * 0.061, 1.707, 8.395], [-22.314 + s * 0.04, 1.711, 8.287], 0.004, 0x59442a, metal);
  }
  rod([-22.323, 1.708, 8.395], [-22.303, 1.708, 8.395], 0.006, 0x59442a, metal);
  cyl(-24.965, 1.696, 8.431, 0.039, 0.042, 0.159, 0x8e9181, porcelain);
  B(-25.169, 1.622, 8.493, 0.231, 0.009, 0.139, 0xd4c7a7, wall, [0, -0.22, 0]);
  // Pair of linen slippers and a dark cardigan on the reading chair.
  for (const s of [-1, 1]) {
    const z = 9.683 + s * 0.114;
    oval(-22.344, 1.092, z, 0.159, 0.024, 0.076, 0x665543, wool, [0, s * 0.15, 0]);
    oval(-22.277, 1.115, z, 0.088, 0.045, 0.076, 0xb9a584, wool, [0, s * 0.15, 0]);
  }
  const C = -19.713,
    Z = 11.015;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      rod([C + sx * 0.336, Y, Z + sz * 0.327], [C + sx * 0.27, Y + 0.42, Z + sz * 0.27], 0.054, trim);
    }
  pillow(C, 1.389, Z, 0.764, 0.168, 0.803, night);
  pillow(C, 1.493, Z, 0.699, 0.129, 0.722, 0x9d5736, null, leather);
  pillow(C + 0.341, 1.739, Z, 0.203, 0.739, 0.775, 0x93522e, [0, 0, -0.187], leather);
  for (const s of [-1, 1]) {
    rod([C - 0.286, 1.41, Z + s * 0.383], [C - 0.327, 1.722, Z + s * 0.383], 0.048, trim);
    B(C, 1.733, Z + s * 0.382, 0.783, 0.068, 0.094, cedar);
  }
  skin(
    34,
    43,
    (u, v) => {
      const x = C + 0.526 - min(1, v / 0.32) * 0.284 - 0.539 * max(0, (v - 0.75) / 0.25);
      return [
        x + 0.025 * sin(u * 14),
        1.594 + 0.545 * sin(P * min(v / 0.74, 1)) + 0.017 * cos(34 * u + 8 * v),
        Z - 0.199 + u * 0.414 + 0.046 * cos(v * 5)
      ];
    },
    0x35443e
  );
  // Narrow framed mountain woodcuts above the headboard.
  for (const s of [-1, 1]) {
    const x = X + s * 0.444;
    B(x, 3.111, 7.922, 0.755, 0.787, 0.061, trim);
    B(x, 3.111, 7.959, 0.682, 0.718, 0.012, 0xbca987, wall);
    B(x, 3.111, 7.968, 0.556, 0.582, 0.007, 0x79847c, wall);
    oval(x + 0.139 * s, 3.234, 7.975, 0.061, 0.061, 0.004, 0xdeae6c, wall);
    for (let i = 0; i < 3; i++)
      skin(
        34,
        1,
        (u, v) => [
          x + (u - 0.5) * 0.556,
          2.82 +
            v * (0.296 - 0.074 * i + 0.053 * sin(7 * u + i * 2 + s) + 0.016 * cos(17 * u + 3 * s + i)),
          7.981 + i * 0.004
        ],
        [0x53615b, 0x34433f, 0x263631][i]
      );
  }
}
