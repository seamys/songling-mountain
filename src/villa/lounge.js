import { stream } from '../core/generation.js';
import * as T from 'three';

// North-facing living bay. World coordinates are metres, with the back of
// the sofa just north of the gallery. The record cabinet faces the chair.
export function lounge(ctx) {
  const { B, add, rod, make, wood, zinc, light, oak, cedar, trim, steel, brass, drum, leaf } = ctx;
  const PI = Math.PI,
    tau = 2 * PI,
    { sin, cos, abs, min } = Math;
  const random = stream('lounge');
  const range = (a, b) => a + (b - a) * random(),
    choose = (arr) => arr[Math.floor(random() * arr.length)];
  const ink = 0x242321,
    bone = 0xe7d8b6,
    muted = 0x67745f;
  const covers = [
    0x486468, 0xb0996c, 0xc8bb9c, 0xb4784b, 0x4e614c, 0x9c533a, 0x544739, 0x9a8062, 0x403f40
  ];
  const sphere = new T.SphereGeometry(1, 14, 9);
  const brassware = make({ roughness: 0.32, metalness: 0.64 });
  const enamel = make({ roughness: 0.216 });
  const felt = make({ roughness: 0.97, side: T.DoubleSide });
  const hide = make({ roughness: 0.58 });
  const pale = make({ roughness: 0.69 });
  const embers = make({ roughness: 0.99, emissive: 0xff4813, emissiveIntensity: 1.64 });
  const dark = make({ roughness: 0.975 });
  const stone = make({ roughness: 0.98 });
  stone.userData.substrate = 'rock';
  const ball = (x, y, z, a, b, c, col, m = brassware, rot) => add(sphere, x, y, z, a, b, c, col, m, rot);
  const reel = new T.CylinderGeometry(1, 1, 1, 40);
  const cyl = (x, y, z, r, h, c, m = brassware, rot = null) => add(reel, x, y, z, r, h, r, c, m, rot);
  const hoop = (x, y, z, r, t, c, m = brassware, rot = [PI / 2, 0, 0]) =>
    add(new T.TorusGeometry(r, t, 6, 32), x, y, z, 1, 1, 1, c, m, rot);
  function softBox(x, y, z, w, h, d, r, c, m = hide, rot = null, sag = 0) {
    const half = [w * 0.5, h * 0.5, d * 0.5];
    r = min(r, ...half.map((k) => k * 0.89));
    const g = new T.BoxGeometry(w, h, d, 8, 8, 8);
    const p = g.attributes.position,
      n = g.attributes.normal;
    for (let j = 0; j < p.count; j++) {
      const raw = [p.getX(j), p.getY(j), p.getZ(j)];

      const u = raw.map(
        (q, i) =>
          Math.sign(q) *
          (abs(q) / half[i] > 0.501
            ? half[i] - r + (abs(q) / half[i] - 0.5) * r * 2
            : (abs(q) / half[i]) * 2 * (half[i] - r))
      );
      const mid = u.map((q, i) => Math.sign(q) * min(half[i] - r, abs(q)));
      const dir = new T.Vector3(...u.map((q, i) => q - mid[i])).normalize();
      const a = mid[0] + r * dir.x,
        b = mid[1] + r * dir.y,
        v = mid[2] + r * dir.z;
      const crown = (1 - (a / half[0]) ** 2) * (1 - (v / half[2]) ** 2);
      p.setXYZ(j, a, b + dir.y * sag * crown, v);
      n.setXYZ(j, dir.x, dir.y, dir.z);
    }
    add(g, x, y, z, 1, 1, 1, c, m, rot);
  }
  function surface(m, freq, amount) {
    m.customProgramCacheKey = () => String(freq);
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 posRoom;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nposRoom=position;');
      s.fragmentShader =
        'varying vec3 posRoom;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec3 q=floor(posRoom*${freq.toFixed(1)});
        float n=fract(sin(dot(mod(q,264.),vec3(9.827,3.457,7.315)))*14893.);
        float w=sin(posRoom.x*1409.+posRoom.y*919.)*sin(posRoom.z*832.+posRoom.y*1557.);
        diffuseColor.rgb*=1.+(n-.46)*${amount.toFixed(2)}+.082*w;`
        );
    };
  }
  surface(hide, 241, 0.207);
  surface(felt, 339, 0.394);
  // Granite surround with irregularly laid stones and a recessed firebox.
  const f = -1.322;
  B(-14.245, 1.913, f, 0.123, 3.825, 1.896, 0x493f37, stone);
  B(-14.153, 0.628, f, 0.124, 0.81, 1.282, 0x170f0b, dark);
  B(-13.839, 0.098, f, 0.894, 0.187, 2.016, 0x574a3d, stone);
  B(-13.824, 0.209, f, 0.918, 0.076, 2.095, 0x70665b, stone);
  B(-13.833, 0.254, f, 0.608, 0.023, 1.226, 0x201f1a, dark);
  const blocks = [0x7b6a5a, 0x80796d, 0x675851, 0x98826b, 0x948978, 0x75634f, 0x6b625a];
  function courses(z0, z1, lo, hi, steps) {
    for (let j = 0; j < steps; j++) {
      const h = (hi - lo) / steps;
      let z = z0;
      while (z < z1 - 0.01) {
        let d = min(z1 - z, range(0.258, 0.59));
        if (z1 - z - d < 0.163) d = z1 - z;
        const thick = range(0.328, 0.432);
        softBox(
          -14.222 + 0.5 * thick,
          lo + h * (j + 0.5),
          z + d / 2,
          thick,
          h - 0.009,
          d - 0.01,
          range(0.013, 0.036),
          choose(blocks),
          stone,
          [range(-0.028, 0.028), range(-0.054, 0.054), 0]
        );
        z += d;
      }
    }
  }
  for (let s of [-1, 1]) {
    const z = f + s * 0.77;
    B(-14.019, 0.657, z, 0.414, 0.826, 0.356, 0x463c36, stone);
    courses(z - 0.174, z + 0.174, 0.246, 1.074, 4);
  }
  courses(f - 0.958, f + 0.958, 1.067, 1.34, 1);
  courses(f - 0.925, f + 0.925, 1.473, 3.808, 11);
  B(-13.963, 1.411, f, 0.64, 0.151, 2.123, 0x72462b, wood);
  B(-13.857, 1.311, f, 0.239, 0.051, 2.034, 0x493425, wood);
  for (let j = 0; j < 7; j++) {
    const y = 0.317 + j * 0.107;
    for (let i = 0; i < 5; i++) {
      const z = f - 0.581 + 0.232 * i + (j % 2) * 0.116;
      B(-14.084, y, z, 0.024, 0.102, 0.227, 0x40291f, dark, null, 0.17 + random() * 0.36);
    }
  }
  for (const k of [-0.358, 0.358]) {
    rod([-13.967, 0.316, f + k], [-13.686, 0.316, f + k], 0.052, steel, zinc);
    B(-13.703, 0.403, f + k, 0.036, 0.276, 0.044, steel, zinc);
    ball(-13.703, 0.566, f + k, 0.034, 0.036, 0.034, 0x8d6a39);
    B(-13.936, 0.286, f + k, 0.042, 0.082, 0.056, ink, zinc);
  }
  for (let j = 0; j < 12; j++) B(-13.862, 0.335, f - 0.44 + 0.08 * j, 0.235, 0.021, 0.026, steel, zinc);
  for (let j = 0; j < 92; j++) {
    const hot = random() < 0.336;
    add(
      leaf,
      range(-13.981, -13.71),
      range(0.348, 0.409),
      f + range(-0.459, 0.452),
      range(0.018, 0.059),
      range(0.011, 0.041),
      range(0.018, 0.049),
      hot ? 0xb74a18 : 0x2b2622,
      hot ? embers : dark,
      [random(), random(), random()]
    );
  }
  for (const [x, y, l, r, t] of [
    [-13.952, 0.469, 0.893, 0.103, -0.08],
    [-13.789, 0.446, 0.872, 0.078, 0.11],
    [-13.863, 0.589, 0.8, 0.071, 0.23]
  ]) {
    add(drum, x, y, f, r, l, r, 0x34201a, wood, [1.571, t, 0.09]);
    for (let j = 0; j < 13; j++)
      B(
        x + r * 0.906,
        y + range(-0.018, 0.026),
        f + range(-0.26, 0.26),
        0.01,
        0.012,
        range(0.029, 0.085),
        0xdd4419,
        random() < 0.39 ? embers : dark,
        [0, t, 0.21]
      );
  }
  // Mantel clock, worn guidebooks, framed photographs and ivy.
  const axis = [0, PI / 2, 0];
  const timepiece = [-13.714, 1.688, f + 0.333];
  const [tx, ty, tz] = timepiece;
  B(tx - 0.089, 1.525, tz, 0.212, 0.073, 0.417, 0x4c392b);
  cyl(tx - 0.078, ty, tz, 0.174, 0.127, 0x3c362c, wood, [0, 0, PI / 2]);
  cyl(tx - 0.01, ty, tz, 0.15, 0.012, bone, pale, [0, 0, PI / 2]);
  hoop(tx, ty, tz, 0.155, 0.011, brass, brassware, axis);
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12;
    rod(
      [tx, ty + 0.13 * sin(a), tz + 0.13 * cos(a)],
      [tx, ty + 0.113 * sin(a), tz + 0.113 * cos(a)],
      0.005,
      0x252217,
      zinc
    );
  }
  rod([tx + 0.007, ty, tz], [tx + 0.007, ty + 0.076, tz + 0.032], 0.009, ink, zinc);
  rod([tx + 0.007, ty, tz], [tx + 0.007, ty + 0.028, tz - 0.109], 0.006, ink, zinc);
  for (let j = 0; j < 2; j++) {
    const x = -13.932 + j * 0.114,
      z = f - 0.592 + 0.248 * j,
      h = j ? 0.293 : 0.421;
    B(x, 1.487 + h / 2, z, 0.038, h, h * 0.803, 0x45312a, wood);
    B(x + 0.021, 1.487 + h / 2, z, 0.013, h - 0.042, h * 0.803 - 0.042, bone, pale);
    B(x + 0.03, 1.487 + h / 2, z, 0.013, h - 0.082, h * 0.803 - 0.082, 0x607074, pale);
    for (let i = 0; i < 7; i++) {
      const H = h * (0.162 + 0.151 * random());
      B(
        x + 0.04,
        1.536 + H * 0.5,
        z + ((i - 3) * (h * 0.803 - 0.09)) / 7,
        0.008,
        H,
        (h * 0.803 - 0.09) / 7,
        0x44463e,
        pale
      );
    }
  }
  const vase = (x, y, z, r, c) => {
    ball(x, y + r * 0.82, z, r, r * 0.891, r, c, enamel);
    cyl(x, y + r * 1.62, z, r * 0.51, r * 0.57, c, enamel);
    cyl(x, y + r * 1.906, z, r * 0.433, 0.002, ink, dark);
    for (let k = 0; k < 8; k++) {
      const p = [x, y + 1.78 * r, z],
        a = range(0, tau),
        u = range(0.082, 0.225),
        q = [x + cos(a) * u, y + r * 1.79 + range(0.24, 0.452), z + sin(a) * u];
      rod(p, q, 0.0038, 0x706747, pale);
      for (let j = 0; j < 6; j++) {
        const f = 0.32 + 0.132 * j;
        ball(
          ...p.map((b, i) => b * (1 - f) + f * q[i]),
          0.016,
          0.049,
          0.008,
          choose([0x69734b, 0x827e55, 0x76794f]),
          felt,
          [a * 0.403, j * 0.87, j % 2 ? 1 : -1]
        );
      }
    }
  };
  vase(-13.908, 1.487, f + 0.796, 0.083, 0x68755d);

  // An old kilim on the floor. Rust and indigo bands have a slightly irregular
  // weave and the wool fringe is cut by hand.
  const rug = make({ roughness: 1 });
  rug.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 rugXY;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrugXY=position.xz;');
    s.fragmentShader =
      'varying vec2 rugXY;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 p=rugXY+vec2(11.323,.823);
      vec2 d=vec2(1.977,1.398)-abs(p);
      float k=min(d.x,d.y);
      vec3 terracotta=vec3(.203,.043,.018), blue=vec3(.038,.057,.052),linen=vec3(.557,.357,.147),buff=vec3(.309,.113,.043);
      vec3 c=terracotta;
      vec2 cell=abs(fract(p/.618+.5)-.5)*2.;
      float grid=cell.x+cell.y;
      if(grid<.812)c=blue;
      if(grid<.52)c=buff;
      if(grid<.34)c=linen;
      if(grid<.185)c=terracotta;
      if(grid>1.714)c=linen;
      float a=d.x<d.y?p.y:p.x;
      if(k<.316)c=blue;
      if(k<.266)c=buff;
      if(k<.228)c=blue;
      if(abs(k-.172)+abs(fract(a/.191)-.5)*.167<.078)c=linen;
      if(abs(k-.172)+abs(fract(a/.191)-.5)*.167<.042)c=terracotta;
      if(k<.086)c=terracotta;
      if(abs(k-.049)<.012||abs(k-.279)<.009||abs(k-.345)<.01)c=linen;
      float warp=sin(456.*p.x)*sin(p.y*684.);
      c*=.925+.19*warp+.042*sin(31.*p.x)+.036*sin(15.*p.y);
      diffuseColor.rgb=c;`
      );
  };
  const rx = -11.323,
    rz = -0.823;
  B(rx, 0.016, rz, 3.954, 0.026, 2.796, 0xffffff, rug);
  for (let i = 0; i < 163; i++)
    for (const s of [-1, 1]) {
      const z = rz - 1.38 + i * 0.017;
      rod(
        [rx + 1.975 * s, 0.017, z],
        [rx + (1.977 + range(0.033, 0.072)) * s, 0.011, z + range(-0.01, 0.01)],
        0.008,
        0xb69a73,
        felt
      );
    }
  // Leather settee. Its curved cushions are slightly offset, with a low back
  // to keep the view to the valley clear from the kitchen.
  const sx = -11.25;
  for (const x of [sx - 1.215, sx + 1.215])
    for (const z of [0.151, 0.876]) {
      B(x, 0.105, z, 0.091, 0.216, 0.087, 0x483325);
      B(x, 0.044, z, 0.094, 0.029, 0.09, brass, brassware);
    }
  B(sx, 0.204, 0.481, 2.783, 0.137, 0.963, 0x603b29);
  softBox(sx, 0.294, 0.47, 2.85, 0.152, 1.001, 0.041, 0x80432b);
  softBox(sx, 0.577, 0.877, 2.843, 0.627, 0.226, 0.046, 0x713823, hide, [-0.075, 0, 0]);
  for (let i = 0; i < 3; i++) {
    const x = sx + (i - 1) * 0.816;
    softBox(
      x,
      0.423,
      0.341,
      0.814,
      0.18,
      0.808,
      0.065,
      [0x9b5231, 0x924a2a, 0x99522e][i],
      hide,
      [0.016, range(-0.014, 0.014), 0],
      0.022
    );
    softBox(
      x,
      0.714,
      0.673,
      0.817,
      0.545,
      0.218,
      0.071,
      [0x944929, 0xa65b34, 0x914829][i],
      hide,
      [-0.189, 0, range(-0.023, 0.022)],
      0.009
    );
    for (const k of [-1, 1]) {
      ball(x + k * 0.159, 0.737, 0.572, 0.014, 0.014, 0.009, 0x612d1b, hide);
      rod([x + k * 0.16, 0.733, 0.569], [x + k * 0.166, 0.671, 0.558], 0.004, 0x783d25, hide);
    }
    B(x, 0.435, -0.063, 0.696, 0.008, 0.01, 0x6e3821, hide);
  }
  for (const t of [-1, 1]) {
    softBox(sx + t * 1.327, 0.513, 0.411, 0.217, 0.471, 0.992, 0.079, 0x854428);
    softBox(sx + t * 1.329, 0.738, 0.412, 0.197, 0.082, 0.946, 0.039, 0x9d5933);
  }
  softBox(-12.27, 0.741, 0.255, 0.477, 0.497, 0.209, 0.097, 0xc3a268, felt, [-0.21, 0.671, 0.25], 0.026);
  softBox(-10.323, 0.694, 0.307, 0.486, 0.416, 0.223, 0.108, muted, felt, [-0.453, -0.837, -0.22], 0.04);
  softBox(
    -10.534,
    0.62,
    0.264,
    0.616,
    0.219,
    0.201,
    0.081,
    0x744930,
    felt,
    [-0.163, -0.284, 0.19],
    0.024
  );
  // Thick wool blanket draped down the oak frame and partly onto the seat.
  const knit = new T.BufferGeometry(),
    verts = [],
    indices = [],
    nx = 35,
    ny = 19;
  for (let i = 0; i <= nx; i++) {
    const u = i / nx,
      x = -11.991 + 0.672 * u + 0.024 * sin(6 * u),
      ripple = 0.021 * sin(u * 26.2) + 0.013 * sin(u * 53.7);
    const nodes = [
      [1.009, 0.434 + 0.071 * sin(8 * u)],
      [1.004, 0.856],
      [0.946, 0.907],
      [0.755, 1.018],
      [0.675, 1.021],
      [0.61, 0.983],
      [0.562, 0.907],
      [0.478, 0.565],
      [0.291, 0.547],
      [-0.064, 0.539],
      [-0.1, 0.362 + 0.076 * sin(u * 6.318)]
    ];
    for (let j = 0; j <= ny; j++) {
      const t = (j / ny) * (nodes.length - 1),
        a = min(nodes.length - 2, Math.floor(t)),
        f = t - a;
      const z = nodes[a][0] * (1 - f) + nodes[a + 1][0] * f;
      const y = nodes[a][1] * (1 - f) + nodes[a + 1][1] * f;
      verts.push(
        x + 0.073 * sin(j * 0.29),
        y + 0.024 + ripple + 0.015 * sin(t + u * 18),
        z - 0.018 - 0.016 * sin(t + u * 24.1)
      );
      let k = i * (ny + 1) + j;
      if (i && j) indices.push(k - ny - 2, k - 1, k, k - ny - 2, k, k - ny - 1);
    }
  }
  knit.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  knit.setIndex(indices);
  knit.computeVertexNormals();
  add(knit, 0, 0, 0, 1, 1, 1, 0xbcb095, felt);
  for (let i = 0; i <= nx; i++) {
    const pick = (j) => verts.slice((i * (ny + 1) + j) * 3, (i * (ny + 1) + j) * 3 + 3);
    if ([2, 4, 5, 9, 26, 29, 31, 32].includes(i))
      for (let j = 0; j < ny; j++) {
        const p = pick(j),
          q = pick(j + 1);
        rod(p, q, i % 2 ? 0.014 : 0.008, i % 2 ? 0x423f34 : 0x8e4e31, felt);
      }
    const p = pick(ny);
    rod(p, [p[0] - 0.021 * random(), p[1] - range(0.032, 0.112), p[2] - 0.015], 0.006, 0xc9bf9f, felt);
  }
  // Vintage armchair turned toward the people on the sofa, not along a grid.
  const angle = -0.746,
    chairX = -10.105,
    chairZ = -2.077;
  const Q = (x, y, z) => [
    chairX + cos(angle) * x + sin(angle) * z,
    y,
    chairZ - sin(angle) * x + cos(angle) * z
  ];
  const chairRot = (r) => new T.Quaternion().setFromEuler(new T.Euler(r, angle, 0, 'YXZ'));
  for (const s of [-1, 1]) {
    rod(Q(0.33 * s, 0.031, 0.363), Q(0.303 * s, 0.348, 0.245), 0.057, trim);
    rod(Q(0.334 * s, 0.031, -0.447), Q(0.316 * s, 0.71, -0.277), 0.056, trim);
    rod(Q(0.339 * s, 0.277, 0.367), Q(0.339 * s, 0.283, -0.364), 0.079, cedar);
    rod(Q(0.334 * s, 0.608, 0.339), Q(0.334 * s, 0.661, -0.326), 0.054, oak, wood, 0.083);
    rod(Q(0.334 * s, 0.605, 0.273), Q(0.334 * s, 0.085, 0.34), 0.046, trim);
  }
  softBox(...Q(0, 0.391, 0.014), 0.623, 0.174, 0.659, 0.061, muted, felt, chairRot(-0.084), 0.023);
  softBox(...Q(0, 0.73, -0.271), 0.622, 0.73, 0.162, 0.076, 0x65705e, felt, chairRot(-0.219), 0.018);
  softBox(...Q(0, 0.944, -0.222), 0.487, 0.184, 0.143, 0.063, 0x777352, felt, chairRot(-0.219), 0.018);
  // Wide reading lamp, with a spun-brass cap and folded linen shade.
  const lamp = [-9.68, 1.34, 0.34],
    [lx, ly, lz] = lamp;
  cyl(lx, 0.053, lz, 0.219, 0.046, 0x443932);
  cyl(lx, 0.689, lz, 0.019, 1.279, brass);
  cyl(lx, 1.224, lz, 0.054, 0.136, 0x493327);
  const pleat = make({
    roughness: 0.73,
    emissive: 0xffb14c,
    emissiveIntensity: 0.655,
    side: T.DoubleSide
  });
  add(new T.CylinderGeometry(0.182, 0.319, 0.391, 64, 1, true), lx, ly, lz, 1, 1, 1, 0xe0ba7d, pleat);
  hoop(lx, ly - 0.195, lz, 0.32, 0.007, 0x755432);
  hoop(lx, ly + 0.195, lz, 0.183, 0.008, 0x755432);
  for (let j = 0; j < 36; j++) {
    const a = (tau * j) / 36;
    rod(
      [lx + 0.319 * cos(a), ly - 0.195, lz + 0.319 * sin(a)],
      [lx + 0.181 * cos(a), ly + 0.195, lz + 0.181 * sin(a)],
      0.006,
      0xb28a59,
      felt
    );
  }
  ball(lx, ly, lz, 0.08, 0.118, 0.08, bone, light);
  rod([lx, ly + 0.129, lz], [lx, ly + 0.244, lz], 0.016, steel, zinc);
  ball(lx, ly + 0.24, lz, 0.032, 0.028, 0.032, brass);
  // Coffee table with tapered legs and a low shelf.
  const mx = -11.561,
    mz = -0.968;
  softBox(mx, 0.423, mz, 1.499, 0.083, 0.713, 0.038, 0x8c5634, wood, [0, -0.063, 0]);
  B(mx, 0.166, mz, 1.154, 0.038, 0.451, 0x6a422d, wood, [0, -0.063, 0]);
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const x = mx + i * 0.562,
        z = mz + j * 0.21 + i * 0.031;
      rod([x, 0.389, z], [x + 0.104 * i, 0.027, z + 0.066 * j], 0.062, 0x66402b);
    }
  function book(x, y, z, w, h, d, c, a = 0) {
    B(x, y + h / 2, z, w - 0.012, h - 0.005, d - 0.006, 0xdbc8a4, pale, [0, a, 0]);
    for (const o of [y + 0.002, y + h - 0.002]) B(x, o, z, w, 0.004, d, c, felt, [0, a, 0]);
    B(x - (w / 2 - 0.002) * cos(a), y + h / 2, z + (w / 2 - 0.002) * sin(a), 0.008, h, d, c, felt, [
      0,
      a,
      0
    ]);
  }
  for (let j = 0; j < 3; j++)
    book(mx + 0.253, 0.187 + 0.037 * j, mz, 0.221, 0.037, 0.296, choose(covers), range(-0.136, 0.345));
  book(mx - 0.511, 0.466, mz - 0.033, 0.271, 0.037, 0.36, 0x41605c, 0.09);
  book(mx - 0.49, 0.503, mz - 0.02, 0.234, 0.023, 0.297, 0xb29368, -0.081);
  // Open map and spectacles over an unfinished route.
  const bx = mx - 0.022,
    bz = mz + 0.065;
  for (const s of [-1, 1]) {
    B(bx + s * 0.107, 0.478, bz, 0.215, 0.02, 0.282, 0x454e46, felt, [0, 0, s * 0.064]);
    B(bx + s * 0.107, 0.493, bz, 0.201, 0.015, 0.274, bone, pale, [0, 0, s * 0.064]);
    for (let i = 0; i < 12; i++) {
      const w = 0.142 * range(0.664, 1.054),
        x = bx + s * 0.107;
      B(x, 0.5016, bz - 0.111 + i * 0.0112, w, 0.001, 0.0031, 0x766952, pale, [0, 0, s * 0.064]);
    }
  }
  for (const s of [-1, 1]) {
    const x = bx + 0.089 + s * 0.032;
    hoop(x, 0.517, bz + 0.068, 0.028, 0.0022, 0x44362c);
    rod([x + s * 0.028, 0.517, bz + 0.067], [x + s * 0.014, 0.512, bz - 0.069], 0.003, 0x483628, zinc);
  }
  rod([bx + 0.082, 0.518, bz + 0.068], [bx + 0.096, 0.518, bz + 0.068], 0.004, brass, brassware);
  B(bx - 0.121, 0.504, bz + 0.139, 0.018, 0.003, 0.089, 0x9f3923, felt, [0, 0.12, 0]);
  cyl(mx + 0.452, 0.472, mz + 0.056, 0.085, 0.012, 0x88614a, wood);
  cyl(mx + 0.452, 0.528, mz + 0.056, 0.048, 0.104, 0x859680, enamel);
  cyl(mx + 0.452, 0.581, mz + 0.056, 0.044, 0.004, 0x39251b, dark);
  hoop(mx + 0.452, 0.582, mz + 0.056, 0.046, 0.0031, bone, enamel);
  hoop(mx + 0.506, 0.529, mz + 0.056, 0.027, 0.006, 0x839582, enamel, [0, 0, 0]);
  vase(mx + 0.31, 0.466, mz - 0.137, 0.066, 0xb48a5b);

  // A working turntable and its half-filled rack, by the fireplace.
  const ax = -14.028,
    az = 0.273;
  for (const z of [az - 0.42, az + 0.38])
    for (const x of [ax - 0.164, ax + 0.171])
      rod([x, 0.134, z], [x + 0.024, 0.006, z + 0.022], 0.045, trim);
  for (const y of [0.131, 0.593]) B(ax, y, az, 0.501, 0.047, 0.948, cedar);
  for (const z of [az - 0.449, az + 0.037, az + 0.45]) B(ax, 0.365, z, 0.501, 0.441, 0.037, trim);
  B(ax - 0.238, 0.361, az, 0.023, 0.446, 0.948, 0x2b231c);
  let p = az - 0.416;
  for (let k = 0; k < 34; k++) {
    const w = range(0.006, 0.014);
    B(ax + range(0.012, 0.057), 0.326, p, 0.322, 0.333, w, choose(covers), felt);
    p += w + 0.001;
  }
  B(ax + 0.029, 0.349, az + 0.234, 0.395, 0.363, 0.33, 0x513725);
  B(ax + 0.227, 0.349, az + 0.234, 0.018, 0.334, 0.303, 0x413b33, felt);
  for (let k = 0; k < 38; k++)
    B(ax + 0.238, 0.349, az + 0.09 + 0.0077 * k, 0.005, 0.325, 0.002, 0x8a7653, felt);
  B(ax, 0.652, az - 0.148, 0.41, 0.078, 0.537, 0x352e27, wood);
  cyl(ax, 0.704, az - 0.199, 0.167, 0.029, 0x99805c);
  cyl(ax, 0.719, az - 0.199, 0.157, 0.006, 0x241f1c, enamel);
  cyl(ax, 0.724, az - 0.199, 0.054, 0.004, 0xba512a, pale);
  cyl(ax, 0.729, az - 0.199, 0.006, 0.015, brass);
  for (let i = 1; i < 6; i++) hoop(ax, 0.722, az - 0.199, 0.061 + i * 0.015, 0.0007, 0x484240);
  cyl(ax - 0.122, 0.724, az + 0.055, 0.027, 0.047, brass);
  rod([ax - 0.122, 0.752, az + 0.055], [ax + 0.08, 0.741, az - 0.116], 0.012, 0x998668, brassware);
  B(ax + 0.08, 0.736, az - 0.116, 0.039, 0.021, 0.022, 0x252326, zinc);
  B(ax + 0.034, 0.674, az + 0.281, 0.306, 0.116, 0.27, 0x312f28, zinc);
  B(ax + 0.196, 0.674, az + 0.281, 0.01, 0.113, 0.264, 0xa9885c, brassware);
  for (let i = 0; i < 4; i++)
    cyl(ax + 0.211, 0.669, az + 0.195 + i * 0.058, 0.018, 0.024, steel, zinc, [0, 0, PI / 2]);
  for (let j = 0; j < 2; j++)
    book(
      ax + 0.003,
      0.736 + j * 0.027,
      az + 0.281,
      0.23,
      0.027,
      0.154,
      choose(covers),
      range(-0.19, 0.22)
    );
}
