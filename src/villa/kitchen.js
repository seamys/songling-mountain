import { stream } from '../core/generation.js';
import * as T from 'three';

// Morning, just after breakfast. All surfaces are in metre coordinates, Y up.
// The central aisle, to the south of the island, also serves the bedroom wing.
export function kitchen(ctx) {
  const { B, add, rod, make, wood, rock, zinc, light, oak, cedar, trim, steel, brass, larch, bark } =
    ctx;
  const { sin, cos, PI } = Math;
  const R = stream('kitchen');
  const ceramic = make({ roughness: 0.33 }),
    linen = ctx.weave(make({ roughness: 0.95, side: T.DoubleSide })),
    metal = make({ roughness: 0.24, metalness: 0.64 }),
    matte = make({ roughness: 0.85 });
  const olive = 0x586048,
    sage = 0x828066,
    ecru = 0xe3d5b9,
    dark = 0x392d26,
    clay = 0xad4d2d,
    honey = 0xb58353,
    chrome = 0xb8b6ac,
    coal = 0x272724;
  const orb = new T.SphereGeometry(1, 12, 9),
    disk = new T.CylinderGeometry(1, 1, 1, 20),
    shapes = new Map();
  function ball(x, y, z, w, h, d, c, m = ceramic, a = null) {
    add(orb, x, y, z, w, h, d, c, m, a);
  }
  function C(x, y, z, r, h, c, m = ceramic) {
    add(disk, x, y, z, r, h, r, c, m);
  }
  function turn(x, y, z, profile, c, m = ceramic, scale = 1) {
    let k = profile.join(),
      g = shapes.get(k);
    if (!g) {
      const p = [];
      for (let j = 0; j < profile.length; j += 2) p.push(new T.Vector2(profile[j], profile[j + 1]));
      g = new T.LatheGeometry(p, 26);
      shapes.set(k, g);
    }
    add(g, x, y, z, scale, scale, scale, c, m);
  }
  function curve(points, r, c, m = metal) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const g = new T.TubeGeometry(path, 18, r, 7, false);
    add(g, 0, 0, 0, 1, 1, 1, c, m);
  }
  // Timber and enamel with an actual radius on the lip.
  function round(x, y, z, w, h, d, b, c, m = wood, theta = 0) {
    const key = [w, h, d, b].join();
    let g = shapes.get(key);
    if (!g) {
      const a = w / 2 - b,
        q = d / 2 - b,
        r = b * 0.6,
        p = new T.Shape();
      p.moveTo(-a + r, -q);
      p.lineTo(a - r, -q);
      p.quadraticCurveTo(a, -q, a, -q + r);
      p.lineTo(a, q - r);
      p.quadraticCurveTo(a, q, a - r, q);
      p.lineTo(-a + r, q);
      p.quadraticCurveTo(-a, q, -a, q - r);
      p.lineTo(-a, -q + r);
      p.quadraticCurveTo(-a, -q, -a + r, -q);
      g = new T.ExtrudeGeometry(p, {
        depth: h - 2 * b,
        bevelEnabled: true,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 3,
        curveSegments: 4
      });
      g.center().rotateX(-PI / 2);
      shapes.set(key, g);
    }
    add(g, x, y, z, 1, 1, 1, c, m, [0, theta, 0]);
  }
  function bowl(x, y, z, c, s = 1) {
    turn(
      x,
      y,
      z,
      [
        0, 0, 0.06, 0, 0.12, 0.044, 0.142, 0.082, 0.143, 0.096, 0.135, 0.096, 0.116, 0.061, 0.059, 0.014,
        0, 0.014
      ],
      c,
      ceramic,
      s
    );
  }
  function plate(x, y, z, c, s = 1) {
    turn(
      x,
      y,
      z,
      [0, 0, 0.081, 0, 0.119, 0.012, 0.135, 0.024, 0.135, 0.029, 0.123, 0.025, 0.099, 0.011, 0, 0.011],
      c,
      ceramic,
      s
    );
    turn(x, y, z, [0.119, 0.024, 0.123, 0.0258], olive, ceramic, s);
  }
  function mug(x, y, z, c, flip = 1, drink = false) {
    turn(
      x,
      y,
      z,
      [0, 0, 0.034, 0, 0.043, 0.006, 0.047, 0.092, 0.047, 0.101, 0.043, 0.101, 0.04, 0.017, 0, 0.012],
      c
    );
    curve(
      [
        [x + 0.044 * flip, y + 0.084, z],
        [x + 0.076 * flip, y + 0.081, z],
        [x + 0.078 * flip, y + 0.047, z],
        [x + 0.046 * flip, y + 0.026, z]
      ],
      0.006,
      c,
      ceramic
    );
    if (drink) C(x, y + 0.076, z, 0.042, 0.004, 0x361a0c);
  }
  function fruit(x, y, z, n) {
    const cols = [0xa24222, 0xc17e25, 0x88913c, 0xc9a333, 0x972922];
    for (let j = 0; j < n; j++) {
      const a = j * 2.41,
        r = j < 4 ? 0.059 : j < 7 ? 0.042 : 0,
        v = x + cos(a) * r,
        w = z + sin(a) * r,
        t = y + 0.074 + (j < 4 ? 0 : j < 7 ? 0.062 : 0.125);
      ball(v, t, w, 0.048, 0.044, 0.048, cols[j % 5], matte);
      rod([v, t + 0.038, w], [v + 0.008, t + 0.062, w + 0.005], 0.004, 0x543721, wood);
    }
  }
  function jar(x, y, z, h, c, r = 0.059) {
    C(x, y + h * 0.45, z, r, h * 0.9, c);
    C(x, y + h * 0.927, z, r * 0.91, h * 0.115, dark, wood);
    C(x, y + h * 0.945, z, r * 0.935, 0.005, brass, metal);
    B(x, y + h * 0.48, z - r, 0.064, 0.037, 0.004, 0xd4c39b, matte);
    for (let k = 0; k < 5; k++)
      B(
        x + k * 0.008 - 0.016,
        y + 0.48 * h,
        z - r - 0.002,
        0.005,
        0.006 + R() * 0.009,
        0.0012,
        0x665440,
        matte
      );
  }
  function herb(x, y, z, s = 1) {
    turn(
      x,
      y,
      z,
      [0, 0, 0.086, 0, 0.108, 0.138, 0.116, 0.141, 0.116, 0.169, 0, 0.169],
      0x885133,
      matte,
      s
    );
    C(x, y + 0.171 * s, z, 0.099 * s, 0.005, dark, matte);
    for (let i = 0; i < 26; i++) {
      let a = i * 2.4,
        r = (0.044 + 0.135 * R()) * s,
        p = x + cos(a) * r,
        q = z + sin(a) * r,
        t = y + (0.26 + R() * 0.19) * s;
      rod([x, y + 0.168 * s, z], [p, t, q], 0.003, 0x515735, matte);
      for (let k = 0; k < 3; k++) {
        add(
          ctx.blade,
          p,
          t,
          q,
          0.024 * s,
          (0.067 + R() * 0.056) * s,
          0.103 * s,
          [0x47582b, 0x77803d, 0x848750][k],
          ctx.green,
          [0, a + k * 2.09, 0]
        );
      }
    }
  }
  function lamp(x, z, h, top, r, c) {
    C(x, (top + h + 0.164) / 2, z, 0.007, top - h - 0.164, coal, metal);
    C(x, top - 0.026, z, 0.071, 0.052, trim, metal);
    turn(
      x,
      h,
      z,
      [r, 0, r, 0.019, 0.111, 0.149, 0.057, 0.191, 0.041, 0.213, 0.041, 0.261, 0, 0.261],
      c,
      ceramic
    );
    C(x, h + 0.002, z, r - 0.008, 0.014, 0xffd192, light);
    C(x, h + 0.019, z, r + 0.002, 0.012, brass, metal);
    ball(x, h, z, 0.077, 0.061, 0.077, 0xffe1ac, light);
  }
  // Service wall. No cabinets intrude into the clear 1.45 m work aisle.
  B(-11.839, 0.473, 5.844, 4.901, 0.823, 0.642, trim);
  B(-11.814, 0.056, 5.887, 4.919, 0.109, 0.536, coal);
  B(-13.979, 0.469, 4.341, 0.628, 0.839, 2.419, trim);
  B(-14.017, 0.062, 4.329, 0.532, 0.118, 2.383, steel);
  for (let i = 0; i < 8; i++) {
    const x = -13.414 + i * 0.536;
    if (i === 5 || i === 6) continue;
    for (let j = 0; j < 2; j++) {
      const y = j ? 0.785 : 0.392,
        h = j ? 0.186 : 0.582;
      round(x, y, 5.504, 0.523, h, 0.051, 0.005, olive, matte);
      B(x, y, 5.473, 0.443, h - 0.073, 0.013, 0x4c553f, matte);
      B(x, y + h * 0.31, 5.439, 0.162, 0.017, 0.019, brass, metal);
      for (const f of [-1, 1]) B(x + 0.067 * f, y + h * 0.31, 5.456, 0.018, 0.017, 0.042, brass, metal);
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = 3.439 + i * 0.598;
    B(-13.649, 0.484, z, 0.037, 0.782, 0.586, sage, matte);
    B(-13.622, 0.74, z, 0.036, 0.016, 0.159, brass, metal);
  }
  // Carved-in stone sink and gooseneck faucet.
  for (const [x, z, w, d] of [
    [-13.718, 5.827, 1.169, 0.757],
    [-10.867, 5.827, 2.962, 0.757],
    [-12.74, 5.518, 0.792, 0.139],
    [-12.74, 6.095, 0.792, 0.229],
    [-13.967, 4.278, 0.715, 2.357]
  ])
    B(x, 0.909, z, w, 0.066, d, 0xb6a385, rock);
  B(-12.74, 0.808, 5.781, 0.791, 0.011, 0.403, 0x747676, metal);
  for (const f of [-1, 1]) {
    B(-12.74 + f * 0.389, 0.873, 5.781, 0.016, 0.148, 0.423, chrome, metal);
    B(-12.74, 0.877, 5.781 + f * 0.196, 0.792, 0.142, 0.02, chrome, metal);
  }
  C(-12.804, 0.817, 5.82, 0.059, 0.009, steel, metal);
  curve(
    [
      [-12.75, 0.94, 6.06],
      [-12.75, 1.253, 6.057],
      [-12.75, 1.295, 5.88],
      [-12.75, 1.208, 5.82]
    ],
    0.015,
    brass
  );
  for (let i of [-1, 1]) {
    C(-12.75 + i * 0.117, 0.993, 6.06, 0.024, 0.101, brass, metal);
    B(-12.75 + i * 0.136, 1.052, 6.06, 0.098, 0.017, 0.017, brass, metal);
  }
  // Handmade tile and solid oak open crockery shelves.
  for (let i = 0; i < 36; i++)
    for (let j = 0; j < 8; j++) {
      const c = [0xada48c, 0xc6b797, 0x959277, 0xa6a28a, 0xb8b09c][Math.floor(R() * 5)];
      B(
        -14.235 + 0.134 * i,
        1.007 + 0.128 * j,
        6.174,
        0.13,
        0.124,
        0.044,
        c,
        ceramic,
        null,
        0.78 + R() * 0.31
      );
    }
  for (const y of [1.692, 2.096]) {
    B(-12.777, y, 6.017, 3.034, 0.051, 0.336, oak);
    for (let i = 0; i < 3; i++) {
      const x = -14.14 + i * 1.356;
      rod([x, y - 0.248, 6.136], [x, y - 0.016, 5.893], 0.02, brass, metal);
    }
    for (let j = 0; j < 5; j++)
      jar(
        -14.064 + 0.172 * j,
        y + 0.026,
        5.999,
        0.131 + R() * 0.147,
        [olive, ecru, 0x845130, 0x4c4435, clay][j]
      );
    for (let k = 0; k < 3; k++) {
      const x = -12.319 + k * 0.351;
      if (k === 0) for (let i = 0; i < 5; i++) plate(x, y + 0.029 + i * 0.019, 5.997, ecru, 0.957);
      if (k === 1)
        for (let i = 0; i < 3; i++) bowl(x, y + 0.026 + i * 0.045, 6.027, i % 2 ? olive : ecru, 0.857);
      if (k === 2) mug(x, y + 0.026, 5.979, y > 2 ? clay : ecru);
    }
  }
  B(-12.78, 1.652, 6.031, 2.737, 0.018, 0.041, 0xffc681, light);
  herb(-12.909, 2.123, 5.997, 0.988);
  herb(-13.82, 0.947, 5.589, 1.35);
  for (let j = 0; j < 5; j++) plate(-13.424, 0.943 + j * 0.018, 5.759, ecru, 0.941);
  // Oven, black gas trivet and a red enamel casserole.
  B(-10.467, 0.49, 5.505, 1.059, 0.774, 0.104, 0x303435, zinc);
  round(-10.467, 0.411, 5.443, 0.896, 0.479, 0.042, 0.017, 0x151c1c, ceramic);
  B(-10.467, 0.652, 5.361, 0.83, 0.038, 0.042, chrome, metal);
  for (const f of [-1, 1]) B(-10.467 + f * 0.381, 0.652, 5.399, 0.046, 0.046, 0.068, chrome, metal);
  for (let j = 0; j < 6; j++)
    add(disk, -10.899 + 0.169 * j, 0.793, 5.411, 0.043, 0.08, 0.043, chrome, metal, [PI / 2, 0, 0]);
  B(-10.463, 0.954, 5.811, 0.989, 0.036, 0.581, coal, zinc);
  for (let i of [-1, 1])
    for (let j of [-1, 1]) {
      const x = -10.463 + i * 0.252,
        z = 5.815 + j * 0.132;
      C(x, 0.984, z, 0.086, 0.026, steel, metal);
      for (let k = 0; k < 4; k++) B(x, 0.994, z, 0.22, 0.011, 0.01, chrome, metal, [0, (k * PI) / 4, 0]);
    }
  turn(
    -10.651,
    1.002,
    5.774,
    [0, 0, 0.119, 0, 0.146, 0.032, 0.153, 0.145, 0.146, 0.166, 0.133, 0.178, 0, 0.181],
    clay
  );
  ball(-10.651, 1.182, 5.774, 0.154, 0.034, 0.154, 0x923d25);
  for (let i of [-1, 1])
    round(-10.651 + i * 0.174, 1.131, 5.774, 0.089, 0.022, 0.085, 0.009, clay, ceramic);
  C(-10.651, 1.232, 5.774, 0.032, 0.044, steel, metal);
  round(-10.471, 1.82, 5.925, 1.151, 0.125, 0.583, 0.019, 0x4d5549, zinc);
  B(-10.471, 1.762, 5.858, 0.833, 0.008, 0.147, 0xffda9a, light);
  B(-10.471, 2.116, 5.939, 0.62, 0.492, 0.38, 0x4a5049, zinc);
  B(-10.471, 3.146, 6.016, 0.291, 1.683, 0.247, steel, zinc);
  // Rounded vintage fridge with a grocery note, a photo and magnet clips.
  round(-8.955, 0.986, 5.776, 0.813, 1.957, 0.798, 0.053, 0xd5cfb7, ceramic);
  for (const [y, h] of [
    [0.721, 1.36],
    [1.684, 0.551]
  ]) {
    round(-8.956, y, 5.366, 0.795, h, 0.146, 0.044, 0xd8cfae, ceramic);
    B(-9.259, y + 0.047, 5.237, 0.033, 0.331, 0.038, chrome, metal);
    for (const f of [-1, 1]) B(-9.259, y + 0.047 + f * 0.139, 5.271, 0.029, 0.031, 0.077, chrome, metal);
  }
  B(-8.801, 1.827, 5.287, 0.198, 0.039, 0.017, brass, metal);
  for (let i = 0; i < 3; i++) {
    let x = -9.035 + 0.136 * i,
      y = 1.122 + 0.152 * i;
    B(x, y, 5.289, 0.124, 0.17, 0.006, ecru, matte, [0, 0, i * 0.094 - 0.073]);
    if (i === 1) B(x, y + 0.008, 5.282, 0.105, 0.115, 0.007, 0x40574a, matte);
    else
      for (let j = 0; j < 6; j++)
        B(x, y + 0.035 - 0.015 * j, 5.284, 0.047 + R() * 0.04, 0.004, 0.005, 0x6d6057, matte);
    ball(x, y + 0.069, 5.275, 0.016, 0.016, 0.013, i ? olive : clay);
  }

  // A wall rail with mismatched copper pans, and a small flour cupboard.
  const copper = 0xb06b43;
  B(-14.219, 1.983, 4.286, 0.036, 0.03, 2.165, brass, metal);
  for (let j = 0; j < 4; j++) {
    let z = 3.521 + j * 0.498,
      y = 1.623 - 0.127 * R(),
      r = 0.128 + R() * 0.059;
    B(-14.169, (1.984 + y) * 0.5, z, 0.026, 1.99 - y, 0.051, steel, zinc);
    add(disk, -14.141, y, z, r, 0.075, r, copper, metal, [0, 0, PI / 2]);
    add(disk, -14.093, y, z, r * 0.845, 0.027, r * 0.845, j % 2 ? coal : 0x6f422a, metal, [
      0,
      0,
      PI / 2
    ]);
  }
  herb(-13.921, 0.942, 3.422, 0.891);
  for (let i = 0; i < 4; i++)
    jar(-14.084, 0.944, 4.079 + i * 0.204, 0.246 - 0.023 * i, i % 2 ? ecru : olive, 0.079);
  B(-9.664, 1.891, 5.972, 0.483, 0.76, 0.425, olive, matte);
  for (let i = 0; i < 2; i++) {
    B(-9.788 + i * 0.238, 1.892, 5.737, 0.227, 0.742, 0.037, sage, matte);
    ball(-9.705 + i * 0.072, 1.62, 5.706, 0.012, 0.012, 0.017, brass, metal);
  }
  // Moka pot and knives along the back counter.
  turn(
    -11.338,
    0.943,
    5.767,
    [0, 0, 0.071, 0, 0.057, 0.096, 0.049, 0.106, 0.071, 0.198, 0.069, 0.214, 0, 0.221],
    chrome,
    metal
  );
  C(-11.338, 1.177, 5.767, 0.02, 0.029, coal, matte);
  curve(
    [
      [-11.284, 1.138, 5.767],
      [-11.235, 1.145, 5.767],
      [-11.213, 1.061, 5.767]
    ],
    0.013,
    coal,
    matte
  );
  mug(-11.591, 0.942, 5.769, ecru, -1);
  B(-11.923, 1.071, 5.998, 0.236, 0.258, 0.137, larch);
  for (let j = 0; j < 4; j++)
    B(-12.011 + j * 0.054, 1.255, 5.996, 0.021, 0.131, 0.057, coal, matte, [-0.16, 0, 0]);
  // Butcher's block. Peg joints and lower slats with the stockpot underneath.
  const iX = -11.464,
    iZ = 3.609;
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      B(iX + u * 0.842, 0.422, iZ + v * 0.331, 0.098, 0.844, 0.098, oak);
      B(iX + u * 0.842, 0.044, iZ + v * 0.331, 0.106, 0.072, 0.106, 0x574332, zinc);
    }
  for (let j = 0; j < 13; j++) B(iX - 0.816 + j * 0.136, 0.19, iZ, 0.12, 0.037, 0.691, cedar);
  for (const v of [-1, 1]) {
    B(iX, 0.745, iZ + v * 0.326, 1.633, 0.211, 0.088, oak);
    B(iX, 0.153, iZ + v * 0.326, 1.713, 0.052, 0.067, cedar);
    for (const u of [-1, 1]) {
      B(iX + 0.394 * u, 0.748, iZ + v * 0.377, 0.752, 0.156, 0.034, honey);
      B(iX + 0.394 * u, 0.748, iZ + v * 0.413, 0.143, 0.026, 0.041, brass, metal);
    }
  }
  round(iX, 0.871, iZ, 1.957, 0.081, 0.865, 0.012, honey);
  for (let i = 0; i < 5; i++) bowl(-11.011, 0.211 + i * 0.042, 3.541, olive, 1.15);
  C(-11.827, 0.342, 3.565, 0.214, 0.264, 0x625e50, zinc);
  C(-11.827, 0.471, 3.565, 0.231, 0.025, 0xb9af98, zinc);
  C(-11.827, 0.498, 3.565, 0.041, 0.04, coal);
  for (let f of [-1, 1]) B(-11.827 + f * 0.221, 0.437, 3.565, 0.109, 0.037, 0.079, coal);
  round(-11.59, 0.935, 3.641, 0.593, 0.043, 0.367, 0.013, 0x9b6134, wood, 0.119);
  function bread(x, y, z) {
    ball(x, y + 0.061, z, 0.15, 0.082, 0.087, 0xb36c2f, matte);
    for (let i = -1; i < 2; i++)
      ball(
        x + i * 0.066,
        y + 0.131 - i * i * 0.009,
        z,
        0.012,
        0.015,
        0.064,
        0xd7a057,
        matte,
        [0, 0.34, 0]
      );
  }
  bread(-11.656, 0.968, 3.677);
  B(-11.458, 0.958, 3.551, 0.224, 0.006, 0.039, chrome, metal, [0, -0.09, 0]);
  B(-11.284, 0.965, 3.566, 0.137, 0.019, 0.029, bark, wood, [0, -0.09, 0]);
  for (let j = 0; j < 27; j++)
    ball(-11.831 + R() * 0.427, 0.958, 3.52 + R() * 0.243, 0.006, 0.002, 0.004, 0xd49a53, matte);
  bowl(-12.148, 0.914, 3.483, ecru, 1.066);
  fruit(-12.148, 0.913, 3.483, 7);
  for (let j = 0; j < 2; j++) {
    let x = -10.714 - 0.137 * j;
    turn(
      x,
      0.914,
      3.732,
      [0, 0, 0.049, 0, 0.048, 0.175, 0.024, 0.213, 0.021, 0.277, 0, 0.277],
      j ? 0x475236 : 0x652e1c
    );
    C(x, 1.184, 3.732, 0.024, 0.033, 0x9c8041, metal);
    C(x, 1.003, 3.732, 0.05, 0.079, ecru, matte);
  }
  // Striped cotton with loose folds, hanging across the island.
  function napkin(x, y, z, w, length, drop, theta, col) {
    const c = cos(theta),
      s = sin(theta),
      pt = (a, b, d) => [x + a * c + d * s, y + b, z - a * s + c * d];
    const verts = [],
      tris = [];
    const u = 36,
      v = 14;
    for (let i = 0; i <= u; i++) {
      const t = i / u,
        l = t - 0.5,
        amp = 0.008 * sin(24 * t) + 0.004 * cos(11 * t);
      for (let j = 0; j <= v; j++) {
        const k = j / v,
          along = Math.min(1, k * 1.4),
          hang = Math.max(0, k * 3.5 - 2.5);
        let p = pt(
          l * w + hang * 0.013 * sin(t * 13),
          0.008 + amp * (0.633 + along) - hang * drop,
          -along * length - hang * (0.023 + amp * 2)
        );
        if (!drop) p = pt(l * w, 0.008 + amp * 0.49, -k * length);
        verts.push(...p);
        if (i && j) {
          let idx = verts.length / 3 - 1;
          tris.push(idx - v - 2, idx - 1, idx, idx - v - 2, idx, idx - v - 1);
        }
      }
    }
    for (const [a, b] of [
      [0, 3],
      [3, 5],
      [5, 7],
      [7, 8],
      [8, 29],
      [29, 31],
      [31, 36]
    ]) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      g.setIndex(tris.slice(a * v * 6, b * v * 6));
      g.computeVertexNormals();
      add(g, 0, 0, 0, 1, 1, 1, [3, 7, 29].includes(a) ? col : ecru, linen);
    }
  }
  napkin(-10.938, 0.922, 3.454, 0.354, 0.29, 0.391, -0.023, 0x304739);
  for (const x of [-11.969, -10.978]) {
    lamp(x, 3.568, 2.097, 3.783, 0.194, olive);
  }
  rod([-12.1, 3.788, 3.568], [-10.855, 3.788, 3.568], 0.048, trim);
  for (let x of [-11.969, -10.978]) rod([x, 3.804, 3.568], [x, 3.979, 4.1], 0.044, bark);
  // Dining nook. Four spindle chairs around an edge-softened trestle table.
  const X = -6.486,
    Z = -1.01;
  round(X, 0.743, Z, 2.122, 0.083, 1.055, 0.016, 0x956444);
  B(X, 0.668, Z, 1.635, 0.08, 0.314, cedar);
  B(X, 0.302, Z, 1.43, 0.103, 0.095, bark);
  for (let f of [-1, 1]) {
    const x = X + f * 0.67;
    B(x, 0.056, Z, 0.172, 0.094, 0.845, cedar);
    ctx.shade.foot(x, Z, 0.172, 0.845);
    B(x, 0.389, Z, 0.131, 0.674, 0.255, oak);
    for (let i of [-1, 1]) rod([x, 0.313, Z], [x, 0.677, Z + 0.287 * i], 0.071, oak);
  }
  function chair(x, z, t, col) {
    const a = cos(t),
      b = sin(t),
      p = (u, y, v) => [x + a * u + b * v, y, z - b * u + a * v];
    round(x, 0.442, z, 0.474, 0.056, 0.458, 0.018, cedar, wood, t);
    round(x, 0.484, z - 0.017, 0.448, 0.064, 0.416, 0.024, col, linen, t);
    for (let u of [-1, 1]) {
      for (let v of [-1, 1]) {
        const base = p(0.22 * u, 0.004, 0.216 * v);
        rod(base, p(0.156 * u, 0.427, 0.153 * v), 0.038, oak);
        ctx.shade.foot(base[0], base[2], 0.038, 0.038);
      }
      rod(p(0.188 * u, 0.203, 0.177), p(0.188 * u, 0.203, -0.177), 0.024, oak);
      rod(p(0.191 * u, 0.434, 0.18), p(0.206 * u, 0.933, 0.249), 0.036, oak);
    }
    for (let i = -3; i <= 3; i++) {
      const pt = p(0.047 * i, 0.674, 0.239 - i * i * 0.003);
      add(
        disk,
        ...pt,
        0.011,
        0.456,
        0.011,
        oak,
        wood,
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          new T.Vector3(0.137 * b, 1, 0.137 * a).normalize()
        )
      );
    }
    round(...p(0, 0.942, 0.245), 0.476, 0.077, 0.073, 0.016, 0x825538, wood, t);
    rod(p(-0.187, 0.199, 0), p(0.187, 0.199, 0), 0.026, cedar);
  }
  chair(X - 0.507, Z + 0.766, 0.212, 0x687053);
  chair(X + 0.522, Z + 0.94, -0.237, 0x854427);
  chair(X - 0.537, Z - 0.847, PI + 0.023, 0xb09868);
  chair(X + 0.509, Z - 0.788, PI - 0.117, 0x667053);
  lamp(X, Z, 1.825, 3.802, 0.323, 0x535238);
  // One person still has coffee, the other left the newspaper open.
  const Y = 0.786;
  for (const s of [-1, 1]) {
    const x = X + 0.509 * s,
      z = Z + 0.292 * s;
    plate(x, Y, z, ecru, 1.096);
    for (let k = 0; k < (s === 1 ? 8 : 3); k++) {
      const a = k * 2.45,
        r = 0.081 - 0.007 * k;
      ball(
        x + cos(a) * r,
        Y + 0.026,
        z + sin(a) * r,
        0.018,
        0.014,
        0.016,
        k % 2 ? 0x983422 : 0x4a4256,
        matte
      );
    }
    if (s === 1) {
      ball(x, Y + 0.028, z, 0.068, 0.015, 0.058, 0xeac583, matte);
      ball(x + 0.006, Y + 0.041, z - 0.008, 0.072, 0.015, 0.051, 0xf5e7c6, matte);
      ball(x - 0.012, Y + 0.056, z, 0.028, 0.016, 0.028, 0xd98919);
    }
    mug(x + 0.24 * s, Y, z - 0.189 * s, s === 1 ? olive : clay, s, true);
    napkin(x - 0.199 * s, Y + 0.005, z + 0.123, 0.123, 0.232, 0.0, s * 0.078, clay);
    B(x - 0.204 * s, Y + 0.023, z + 0.029, 0.014, 0.01, 0.18, chrome, metal, [0, -0.1, 0]);
    for (let i = -1; i <= 1; i++)
      B(x - 0.196 * s + i * 0.007, Y + 0.023, z - 0.079, 0.003, 0.006, 0.059, chrome, metal);
    B(x + 0.199 * s, Y + 0.008, z, 0.022, 0.009, 0.224, chrome, metal, [0, 0.066, 0]);
  }
  bowl(X - 0.054, Y, Z, 0x827f66, 0.959);
  fruit(X - 0.054, Y, Z, 6);
  jar(X + 0.165, Y, Z + 0.093, 0.108, 0x792f23, 0.044);
  plate(X + 0.798, Y, Z - 0.199, ecru, 1.038);
  bread(X + 0.798, Y + 0.018, Z - 0.199);
  for (let j = 0; j < 3; j++)
    B(X - 0.591, Y + 0.003 + j * 0.005, Z + 0.247, 0.523, 0.005, 0.384, 0xddd3bc, matte, [
      0,
      0.067 + j * 0.047,
      0
    ]);
  const angle = 0.161;
  function ink(i, j, w, d, c) {
    B(
      X - 0.591 + cos(angle) * i + sin(angle) * j,
      Y + 0.016,
      Z + 0.247 - sin(angle) * i + cos(angle) * j,
      w,
      0.001,
      d,
      c,
      matte,
      [0, angle, 0]
    );
  }
  ink(0, -0.142, 0.479, 0.019, 0x565043);
  ink(-0.135, -0.039, 0.182, 0.113, 0x716851);
  for (let a = 0; a < 5; a++)
    for (let j = 0; j < 28; j++) {
      if (j < 14 && a < 2) continue;
      ink(-0.197 + a * 0.098, -0.112 + j * 0.01, 0.044 + R() * 0.042, 0.0031, 0x787368);
    }
  turn(
    X + 0.15,
    Y,
    Z - 0.195,
    [0, 0, 0.05, 0, 0.063, 0.115, 0.027, 0.166, 0.023, 0.188, 0, 0.188],
    0x885f44
  );
  for (let j = 0; j < 7; j++) {
    let x = X + 0.15 + 0.137 * cos(j * 2.4),
      z = Z - 0.193 + 0.082 * sin(j * 2.4),
      y = Y + 0.32 + R() * 0.152;
    rod([X + 0.15, Y + 0.177, Z - 0.195], [x, y, z], 0.003, olive, matte);
    for (let k = 0; k < 6; k++)
      ball(x + 0.016 * sin(k), y, z + 0.016 * cos(k), 0.014, 0.008, 0.016, 0xe8d7b6, matte);
    ball(x, y + 0.009, z, 0.012, 0.01, 0.011, 0xd6922a, matte);
  }
}
