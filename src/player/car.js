import * as T from 'three';

// Box-section mountain wagon. Wheel rotation is around local X; front kingpins
// steer independently around Y. All body coordinates are in metres.
export function createCar() {
  const root = new T.Group(),
    wheels = [],
    steer = [];
  root.name = '山林旅行车';
  const { sin, cos, PI } = Math,
    tau = 2 * PI;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  // +Z is the nose. The driver sits on the +X side. Keep the two grip
  // targets in the closed-door rest frame so arm IK can sample future poses.
  const hinge = V(0.904, 0, 0.877),
    grips = [V(0.94, 0.969, 0.065), V(0.725, 1.006, 0.484)];
  const door = new T.Group();
  door.name = '驾驶席车门';
  door.position.copy(hinge);
  const angle = (t) => -1.19 * T.MathUtils.clamp(t, 0, 1);
  function setDoor(t = 0) {
    door.rotation.y = angle(t);
  }
  function handle(t = 0, inside = false) {
    const p = grips[inside ? 1 : 0],
      a = angle(t),
      x = p.x - hinge.x,
      z = p.z - hinge.z;
    return V(hinge.x + cos(a) * x + sin(a) * z, p.y, hinge.z - sin(a) * x + cos(a) * z);
  }
  const materials = (r, m, opt = {}) =>
    new T.MeshStandardMaterial({ roughness: r, metalness: m, vertexColors: true, ...opt });
  const paint = materials(0.345, 0.37, { envMapIntensity: 0.94 });
  const metal = materials(0.37, 0.68),
    satin = materials(0.62, 0.42),
    rubber = materials(0.86, 0.03),
    cloth = materials(0.941, 0);
  const windows = materials(0.103, 0.46, {
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.629,
    depthWrite: false,
    envMapIntensity: 1.87
  });
  const head = materials(0.24, 0.247, { emissive: 0xffbd70, emissiveIntensity: 0.51 });
  const stop = materials(0.314, 0.27, { emissive: 0xff1602, emissiveIntensity: 0.109 });
  const blink = materials(0.23, 0.15, { emissive: 0xff7302, emissiveIntensity: 0.35 });
  windows.name = '旅行车烟色玻璃';
  stop.name = '后尾灯';
  head.name = '近光灯';
  const dk = 0x242521,
    black = 0x121613,
    green = 0x254337,
    olive = 0x355444,
    moss = 0x1a3129,
    ivory = 0xdfd2b0,
    chrome = 0xd5d4be,
    steel = 0x666762,
    brass = 0xbc925f;
  for (const [m, amp, scale] of [
    [cloth, 0.48, 289],
    [paint, 0.058, 176],
    [rubber, 0.4, 422]
  ]) {
    m.customProgramCacheKey = () => String(scale);
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 bodyPos;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbodyPos=position;');
      s.fragmentShader =
        'varying vec3 bodyPos;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec3 q=fract(floor(bodyPos*${scale}.0)*vec3(.171,.193,.166));
        q+=dot(q,q.yxz+31.21);
        float dust=fract((q.x+q.y)*q.z);
        float weave=sin(bodyPos.x*1270.+bodyPos.z*1315.)*sin(bodyPos.y*1379.);
        diffuseColor.rgb*=1.+${amp}*(dust-.5+.225*weave);`
        );
    };
  }
  const cube = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(1, 1, 1, 24);
  const banks = new Map();
  function put(geo, x, y, z, w, h, d, c, m = paint, a = null) {
    let batch = banks.get(m);
    if (!batch) banks.set(m, (batch = { p: [], n: [], c: [], idx: [] }));
    const pos = geo.attributes.position,
      nor = geo.attributes.normal,
      index = geo.index;
    const col = new T.Color(c),
      v = V(0, 0, 0),
      n = V(0, 0, 0),
      k = batch.p.length / 3;
    const q = a?.isQuaternion ? a : a ? new T.Quaternion().setFromEuler(new T.Euler(...a)) : null;
    for (let j = 0; j < pos.count; j++) {
      v.set(pos.getX(j) * w, pos.getY(j) * h, pos.getZ(j) * d);
      n.set(nor.getX(j) / w, nor.getY(j) / h, nor.getZ(j) / d).normalize();
      if (q) {
        v.applyQuaternion(q);
        n.applyQuaternion(q);
      }
      batch.p.push(x + v.x, y + v.y, z + v.z);
      batch.n.push(n.x, n.y, n.z);
      batch.c.push(col.r, col.g, col.b);
    }
    if (index) for (let j = 0; j < index.count; j++) batch.idx.push(k + index.getX(j));
    else for (let j = 0; j < pos.count; j++) batch.idx.push(k + j);
  }
  function flush(parent) {
    for (const [m, b] of banks) {
      const g = new T.BufferGeometry();
      for (const [name, array] of [
        ['position', b.p],
        ['color', b.c],
        ['normal', b.n]
      ])
        g.setAttribute(name, new T.Float32BufferAttribute(array, 3));
      g.setIndex(b.idx);
      g.computeBoundingSphere();
      const o = new T.Mesh(g, m);
      o.castShadow = !m.transparent;
      o.receiveShadow = true;
      o.name = m.name || '旅行车部件';
      parent.add(o);
    }
    banks.clear();
  }
  const B = (x, y, z, w, h, d, c, m, a) => put(cube, x, y, z, w, h, d, c, m, a);
  const Y = (x, y, z, r, h, c, m, a) => put(cylinder, x, y, z, r, h, r, c, m, a);
  const X = (x, y, z, r, h, c, m) => Y(x, y, z, r, h, c, m, [0, 0, PI * 0.5]);
  const Z = (x, y, z, r, h, c, m) => Y(x, y, z, r, h, c, m, [PI * 0.5, 0, 0]);
  const ring = (x, y, z, r, t, c, m, a = null) =>
    put(new T.TorusGeometry(r, t, 6, 36), x, y, z, 1, 1, 1, c, m, a);
  const bar = (p, q, w, c, m, d = w) => {
    const a = V(...p),
      b = V(...q),
      n = b.clone().sub(a),
      v = a.clone().lerp(b, 0.5);
    B(
      v.x,
      v.y,
      v.z,
      w,
      n.length(),
      d,
      c,
      m,
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), n.normalize())
    );
  };
  function round(x, y, z, w, h, d, r, c, m, a = null) {
    const g = new T.BoxGeometry(w, h, d, 4, 4, 4),
      p = g.attributes.position,
      n = g.attributes.normal;
    const v = V(0, 0, 0),
      lo = V(-w * 0.5 + r, -h * 0.5 + r, -d * 0.5 + r),
      hi = lo.clone().negate();
    for (let j = 0; j < p.count; j++) {
      v.fromBufferAttribute(p, j);
      const q = v.clone().clamp(lo, hi),
        dir = v.sub(q).normalize();
      q.addScaledVector(dir, r);
      p.setXYZ(j, q.x, q.y, q.z);
      n.setXYZ(j, dir.x, dir.y, dir.z);
    }
    put(g, x, y, z, 1, 1, 1, c, m, a);
  }
  function pane(a, b, c, d, col, m) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    put(g, 0, 0, 0, 1, 1, 1, col, m);
  }
  function mirror(s) {
    // The plinth is bolted to the leading edge of the moving vent frame.
    round(s * 0.873, 1.158, 0.728, 0.048, 0.068, 0.127, 0.016, dk, rubber);
    bar([s * 0.868, 1.171, 0.735], [s * 1.009, 1.276, 0.668], 0.029, dk, rubber);
    round(s * 1.011, 1.291, 0.677, 0.196, 0.123, 0.068, 0.022, green, paint, [0, s * 0.289, 0]);
    round(s * 1.001, 1.291, 0.641, 0.184, 0.112, 0.014, 0.006, dk, rubber, [0, s * 0.289, 0]);
    B(s * 0.998, 1.292, 0.632, 0.167, 0.093, 0.008, 0xaabbbe, metal, [0, s * 0.289, 0]);
  }
  // A steel ladder chassis, two axles and recessed wheel wells.
  // Two sealed bulkheads with an open footwell between. No solid slab
  // across the seat or door aperture, even down at sill height.
  B(0, 0.366, 0, 1.428, 0.063, 4.161, dk, rubber);
  B(0, 0.735, -1.533, 1.708, 0.733, 1.124, green);
  B(0, 0.735, 1.558, 1.706, 0.731, 1.07, green);
  B(0, 0.766, 0.999, 1.58, 0.716, 0.055, dk, rubber);
  B(0, 0.589, -0.974, 1.58, 0.44, 0.055, dk, rubber);
  B(0, 0.447, -0.073, 0.245, 0.134, 1.955, 0x35312d, rubber);
  B(0, 0.604, 0.014, 0.282, 0.245, 0.782, 0x2d2926, rubber);
  round(0, 0.737, -0.063, 0.266, 0.086, 0.587, 0.039, 0x553626, cloth);
  B(0, 0.604, 0.497, 0.222, 0.025, 0.147, black, rubber);
  bar([0, 0.568, 0.495], [0, 0.911, 0.427], 0.023, steel, satin);
  round(0, 0.928, 0.423, 0.063, 0.063, 0.07, 0.028, 0x3f2e20, rubber);
  B(0, 1.103, 1.425, 1.738, 0.116, 1.352, olive, paint, [-0.039, 0, 0]);
  for (const s of [-1, 1]) {
    B(s * 0.586, 0.371, 0, 0.107, 0.153, 4.093, black, satin);
    B(s * 0.743, 0.424, -0.022, 0.164, 0.168, 1.864, dk, rubber);
    round(s * 0.915, 0.361, -0.005, 0.219, 0.039, 1.724, 0.017, steel, satin);
    for (let j = 0; j < 5; j++)
      B(s * (0.862 + j * 0.033), 0.384, -0.006, 0.014, 0.008, 1.668, dk, rubber);
    for (const z of [-0.61, 0.16, 0.672]) B(s * 0.815, 0.329, z, 0.236, 0.039, 0.075, dk, satin);
    // Fixed inner door cards on the other three seats.
    B(s * 0.717, 0.827, -0.58, 0.082, 0.585, 0.839, 0x453c33, rubber);
    if (s < 0) B(s * 0.717, 0.827, 0.396, 0.082, 0.585, 1.126, 0x453c33, rubber);
    // Seat runners, leather box cushions, a narrow welt and belt release.
    for (let j = 0; j < 2; j++) {
      const x = s * 0.435,
        z = 0.355 - 0.832 * j;
      for (const t of [-1, 1]) {
        B(x + t * 0.161, 0.442, z, 0.044, 0.088, 0.459, dk, satin);
        B(x + t * 0.161, 0.493, z, 0.053, 0.022, 0.468, steel, metal);
      }
      round(x, 0.539, z, 0.401, 0.108, 0.419, 0.036, 0x26231f, rubber);
      B(x, 0.598, z, 0.464, 0.043, 0.428, 0x473729, rubber);
      round(x, 0.652, z, 0.513, 0.118, 0.463, 0.053, 0x633d29, cloth);
      round(x, 0.675, z + 0.014, 0.411, 0.088, 0.419, 0.039, 0x87543a, cloth);
      for (const t of [-1, 1]) {
        round(x + t * 0.215, 0.684, z, 0.09, 0.112, 0.437, 0.042, 0x78462b, cloth);
        B(x + t * 0.261, 0.661, z, 0.005, 0.006, 0.328, 0xaf8057, cloth);
      }
      for (let k = -2; k <= 2; k++)
        B(x + 0.063 * k, 0.719, z + 0.008, 0.0027, 0.0015, 0.343, 0x583421, cloth);
      B(s * 0.155, 0.68, z - 0.145, 0.05, 0.108, 0.063, dk, rubber);
      B(s * 0.155, 0.736, z - 0.145, 0.042, 0.011, 0.041, 0x893826, rubber);
    }
    for (const x of [0.245, 0.676]) B(s * x, 0.4, 0.748, 0.012, 0.006, 0.396, 0x443b32, rubber);
    for (let j = 0; j < 9; j++)
      B(s * 0.439, 0.401, 0.643 + j * 0.036, 0.334, 0.006, 0.011, 0x332f2a, rubber);
  }
  for (const [x, w] of [
    [0.354, 0.121],
    [0.54, 0.064]
  ]) {
    bar([x, 0.713, 0.956], [x, 0.491, 0.895], 0.023, steel, satin);
    B(x, 0.479, 0.885, w, 0.094, 0.026, dk, rubber, [0.38, 0, 0]);
    for (let j = -2; j <= 2; j++)
      B(x, 0.482 + 0.016 * j, 0.872 + 0.006 * j, w, 0.005, 0.006, black, rubber, [0.38, 0, 0]);
  }
  for (const z of [-1.372, 1.372]) {
    X(0, 0.396, z, 0.074, 1.686, black, satin);
    X(0, 0.387, z, 0.143, 0.298, dk, satin);
    for (const s of [-1, 1]) {
      B(s * 0.739, 0.332, z - 0.528, 0.282, 0.284, 0.023, 0x242522, rubber, [-0.143, 0, 0]);
      for (let j = 0; j < 17; j++) {
        const a = (PI * j) / 17,
          b = (PI * (j + 1)) / 17;
        const p = (t, r) => [s * 0.883, 0.417 + r * sin(t), z + r * cos(t)];
        bar(p(a, 0.484), p(b, 0.484), 0.118, dk, rubber, 0.086);
        bar(p(a, 0.491), p(b, 0.491), 0.129, olive, paint, 0.046);
      }
    }
  }
  const sideShape = new T.Shape();
  sideShape.moveTo(-2.09, 0.458);
  for (const z of [-1.372, 1.372]) {
    sideShape.lineTo(z - 0.468, 0.458);
    for (let k = 0; k <= 26; k++) {
      const a = (PI * k) / 26;
      sideShape.lineTo(z - 0.468 * cos(a), 0.458 + 0.445 * sin(a));
    }
  }
  sideShape.lineTo(2.09, 0.458);
  sideShape.lineTo(2.09, 1.123);
  sideShape.lineTo(0.88, 1.153);
  const driverSide = sideShape.clone();
  driverSide.lineTo(0.88, 0.527);
  driverSide.lineTo(-0.129, 0.527);
  driverSide.lineTo(-0.129, 1.146);
  const outsideHandle = (s, z) => {
    round(s * 0.903, 0.966, z, 0.026, 0.061, 0.183, 0.011, 0x202320, rubber);
    for (const a of [-1, 1]) B(s * 0.927, 0.969, z + a * 0.074, 0.033, 0.023, 0.017, chrome, metal);
    round(s * 0.94, 0.969, z, 0.018, 0.021, 0.156, 0.007, chrome, metal);
    X(s * 0.913, 0.921, z + 0.028, 0.011, 0.019, chrome, metal);
    B(s * 0.923, 0.921, z + 0.028, 0.002, 0.003, 0.011, black, rubber);
  };
  for (const s of [-1, 1]) {
    const shape = s > 0 ? driverSide : sideShape;
    shape.lineTo(-2.09, 1.141);
    shape.closePath();
    const fender = new T.ExtrudeGeometry(shape, {
      depth: 0.176,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelThickness: 0.011,
      bevelSize: 0.012
    });
    // Local extrusion runs along -X after the quarter turn.
    put(fender, s > 0 ? 0.88 : -0.704, 0, 0, 1, 1, 1, green, paint, [0, -PI / 2, 0]);
    // Pinstripe and rub strip are interrupted by the moveable door.
    const runs =
      s > 0
        ? [
            [-2.058, -0.12],
            [0.874, 2.058]
          ]
        : [[-2.058, 2.058]];
    for (const [lo, hi] of runs)
      B(s * 0.897, 1.045, (lo + hi) / 2, 0.017, 0.019, hi - lo, 0xbab086, satin);
    const end = s > 0 ? -0.12 : 0.862;
    B(s * 0.895, 0.594, (end - 0.862) / 2, 0.039, 0.056, end + 0.862, 0x242822, rubber);
    for (const z of s > 0 ? [-0.94] : [-0.94, -0.106, 0.929]) {
      B(s * 0.894, 0.892, z, 0.009, 0.496, 0.009, black, rubber);
      B(s * 0.902, 0.947, z - 0.021, 0.027, 0.077, 0.043, olive);
    }
    outsideHandle(s, -0.737);
    if (s < 0) outsideHandle(s, 0.065);
    for (const z of s > 0 ? [-0.527] : [-0.509, 0.383]) {
      B(s * 0.899, 1.13, z, 0.015, 0.035, 0.814, 0x171d1a, rubber);
    }
    B(s * 0.888, 0.491, -0.014, 0.018, 0.031, 1.678, moss);
    B(s * 0.761, 1.177, 1.409, 0.173, 0.033, 1.243, green, paint, [-0.039, 0, 0]);
    for (let j = 0; j < 6; j++)
      B(s * 0.581, 1.192, 0.968 + j * 0.035, 0.14, 0.013, 0.021, 0x1b211d, rubber, [-0.039, 0, 0]);
    B(s * 0.898, 1.011, 1.831, 0.02, 0.045, 0.091, 0xcf6c19, blink);
    X(s * 0.893, 0.983, -1.807, 0.07, 0.013, dk, satin);
    X(s * 0.901, 0.983, -1.807, 0.061, 0.012, olive, paint);
  }
  // Stainless scuff plate, seals, B-pillar latch, hinge knuckles and jambs.
  B(0.792, 0.529, 0.373, 0.183, 0.013, 0.98, 0x1c201e, rubber);
  B(0.799, 0.537, 0.365, 0.122, 0.007, 0.737, 0x888274, satin);
  for (const x of [0.761, 0.791, 0.821, 0.851]) B(x, 0.541, 0.371, 0.004, 0.002, 0.693, dk, satin);
  for (const z of [0.012, 0.72]) Y(0.799, 0.542, z, 0.008, 0.003, steel, metal);
  for (const z of [-0.108, 0.861]) {
    B(0.771, 0.839, z, 0.11, 0.612, 0.023, dk, rubber);
    B(0.728, 0.844, z, 0.016, 0.615, 0.029, olive, paint);
  }
  B(0.792, 0.911, -0.1, 0.052, 0.076, 0.015, steel, satin);
  for (const y of [0.891, 0.93]) Z(0.792, y, -0.086, 0.005, 0.027, chrome, metal);
  Y(0.792, 0.911, -0.073, 0.005, 0.044, chrome, metal);
  for (const y of [0.621, 1.036]) {
    B(0.895, y, 0.913, 0.018, 0.076, 0.072, green);
    Y(0.904, y, 0.877, 0.015, 0.087, olive, satin);
    for (const h of [-0.043, 0.043]) Y(0.904, y + h, 0.877, 0.012, 0.007, steel, metal);
    for (const h of [-0.02, 0.02]) X(0.908, y + h, 0.923, 0.005, 0.008, steel, satin);
  }
  // Raked windscreen, rubber gaskets, vent windows and visible interior.
  const A = 0.945,
    C = 0.575,
    H = 1.696;
  pane([-0.827, 1.152, A], [0.827, 1.152, A], [0.774, H, C], [-0.774, H, C], 0x54686a, windows);
  pane(
    [0.844, 1.134, -2.08],
    [-0.844, 1.134, -2.08],
    [-0.757, H, -1.975],
    [0.757, H, -1.975],
    0x425354,
    windows
  );
  B(0, 1.152, A, 1.766, 0.049, 0.077, black, rubber);
  B(0, 1.686, C, 1.65, 0.067, 0.078, green);
  for (const s of [-1, 1]) {
    const q = (y, z) => [s * (0.862 - (0.077 * (y - 1.143)) / 0.55), y, z];
    for (const [a, b, c, d] of [
      [-2.055, -1.084, -1.965, -1.066],
      [-1.084, -0.138, -1.066, -0.138],
      [-0.138, 0.923, -0.138, 0.57]
    ]) {
      if (s > 0 && a === -0.138) {
        bar(q(1.135, -0.14), q(1.689, -0.14), 0.089, green, paint, 0.091);
        bar(q(1.139, -0.087), q(1.688, -0.087), 0.06, black, rubber, 0.021);
        bar(q(1.143, 0.877), q(1.672, 0.541), 0.058, black, rubber, 0.019);
        B(0.792, 1.657, 0.229, 0.058, 0.019, 0.647, black, rubber);
        continue;
      }
      pane(q(1.139, a), q(1.139, b), q(1.693, d), q(1.693, c), 0x516265, windows);
      bar(q(1.139, a), q(1.695, c), 0.082, green, paint, 0.089);
      bar(q(1.145, a + 0.047), q(1.679, c + 0.047), 0.038, black, rubber, 0.027);
    }
    bar(q(1.154, 0.932), q(1.699, 0.586), 0.099, green, paint, 0.082);
    if (s < 0) bar(q(1.144, 0.458), q(1.693, 0.435), 0.028, chrome, metal);
    bar([s * 0.687, 1.174, 0.93], [s * 0.168, 1.181, 0.921], 0.019, dk, rubber);
    bar([s * 0.603, 1.177, 0.923], [s * 0.41, 1.209, 0.911], 0.015, steel, satin);
    if (s < 0) mirror(s);
    for (let j = 0; j < 2; j++) {
      const z = 0.287 - j * 0.832;
      round(s * 0.438, 1.079, z - 0.15, 0.54, 0.615, 0.135, 0.061, 0x78462b, cloth, [-0.104, 0, 0]);
      for (const t of [-1, 1]) {
        Y(s * 0.438 + t * 0.085, 1.41, z - 0.18, 0.009, 0.078, steel, satin);
        round(
          s * 0.438 + t * 0.22,
          1.069,
          z - 0.111,
          0.088,
          0.547,
          0.121,
          0.042,
          0x723f28,
          cloth,
          [-0.104, 0, 0]
        );
      }
      round(s * 0.438, 1.497, z - 0.191, 0.291, 0.157, 0.126, 0.054, 0x8c5a3c, cloth, [-0.104, 0, 0]);
      for (let i = 0; i < 5; i++)
        B(
          s * 0.438 + (i - 2) * 0.065,
          1.113,
          z - 0.085,
          0.004,
          0.354,
          0.006,
          0x563429,
          cloth,
          [-0.104, 0, 0]
        );
    }
  }
  // Padded dash, demister slots, walnut fascia and an old push-button radio.
  round(0, 1.139, 0.804, 1.61, 0.177, 0.218, 0.025, 0x373532, rubber);
  round(0, 1.216, 0.785, 1.584, 0.043, 0.217, 0.018, 0x2b2c27, rubber);
  B(0, 1.178, 0.683, 1.516, 0.063, 0.024, 0x68432a, cloth);
  for (const y of [1.143, 1.208]) B(0, y, 0.67, 1.515, 0.004, 0.005, 0x99876e, satin);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++)
      B(s * 0.414, 1.238, 0.824 + k * 0.019, 0.542, 0.003, 0.009, black, rubber);
    for (const x of [s * 0.695, s * 0.101]) {
      round(x, 1.177, 0.669, 0.099, 0.056, 0.016, 0.007, black, rubber);
      for (let j = -2; j <= 2; j++) B(x, 1.177 + j * 0.009, 0.66, 0.085, 0.003, 0.011, 0x515047, rubber);
      B(x + 0.018, 1.179, 0.652, 0.016, 0.011, 0.007, steel, satin);
    }
    Z(0.104 * s, 1.107, 0.667, 0.019, 0.033, 0x232521, rubber);
    Z(0.104 * s, 1.107, 0.648, 0.015, 0.006, 0x978769, satin);
  }
  round(0, 1.105, 0.694, 0.271, 0.066, 0.052, 0.012, 0x201f1b, rubber);
  B(0, 1.116, 0.667, 0.145, 0.022, 0.005, 0x81643b, satin);
  for (let j = -11; j <= 11; j++)
    B(j * 0.006, 1.12, 0.664, 0.001, j % 3 ? 0.006 : 0.011, 0.002, ivory, satin);
  B(0.028, 1.116, 0.662, 0.002, 0.022, 0.002, 0xf55526, satin);
  for (let j = -2; j <= 2; j++)
    round(j * 0.028, 1.092, 0.662, 0.023, 0.015, 0.017, 0.004, 0x504a3f, rubber);
  Y(0.435, 1.183, 0.683, 0.031, 0.2, dk, satin, [PI / 2 + 0.29, 0, 0]);
  bar([0, 1.672, 0.563], [0, 1.568, 0.637], 0.019, dk, rubber);
  round(0, 1.568, 0.641, 0.241, 0.075, 0.051, 0.017, dk, rubber);
  round(0, 1.568, 0.615, 0.227, 0.061, 0.008, 0.004, 0x788885, metal);
  // Canvas satchel and a strapped sleeping roll on the luggage shelf.
  B(0, 1.062, -1.464, 1.596, 0.135, 1.057, 0x2f2c25, cloth);
  round(0.324, 1.239, -1.572, 0.556, 0.29, 0.481, 0.105, 0x705035, cloth);
  round(0.336, 1.321, -1.626, 0.56, 0.15, 0.441, 0.06, 0x875e3b, cloth);
  for (const x of [0.19, 0.455]) {
    B(x, 1.253, -1.847, 0.038, 0.181, 0.016, 0x412918, cloth);
    B(x, 1.258, -1.859, 0.051, 0.034, 0.014, brass, satin);
  }
  X(-0.333, 1.25, -1.603, 0.128, 0.586, 0x6f7556, cloth);
  for (const s of [-1, 1]) X(-0.333 + s * 0.196, 1.25, -1.603, 0.133, 0.033, 0x482c18, cloth);
  // Front grille, paired headlamps and a cold-start crank aperture.
  B(0, 0.804, 2.078, 1.753, 0.624, 0.105, green);
  B(0, 0.868, 2.136, 1.127, 0.438, 0.04, black, rubber);
  for (let j = 0; j < 10; j++) B(0, 0.679 + 0.0418 * j, 2.161, 1.102, 0.014, 0.029, 0x6e7366, satin);
  B(0.263, 0.836, 2.188, 0.216, 0.063, 0.023, green);
  for (const s of [-1, 1]) {
    const x = s * 0.717;
    B(x, 0.873, 2.134, 0.314, 0.421, 0.046, moss);
    Z(x, 0.905, 2.153, 0.15, 0.059, black, rubber);
    Z(x, 0.905, 2.188, 0.127, 0.023, ivory, head);
    ring(x, 0.905, 2.199, 0.136, 0.014, chrome, metal);
    for (let j = -3; j < 4; j++)
      B(x + j * 0.031, 0.905, 2.202, 0.004, 0.223 - 0.011 * j * j, 0.007, 0xc6b994, metal);
    B(x, 0.708, 2.177, 0.193, 0.063, 0.037, 0xb4661f, blink);
    B(x, 0.521, 2.213, 0.093, 0.228, 0.103, dk, rubber);
  }
  round(0, 0.524, 2.141, 1.878, 0.151, 0.171, 0.042, 0x64695d, satin);
  B(0, 0.566, 2.227, 1.713, 0.016, 0.012, chrome, metal);

  // Split tailgate, wipe arc and brushed steel sill.
  B(0, 0.812, -2.073, 1.754, 0.636, 0.112, green);
  B(0, 1.127, -2.109, 1.69, 0.051, 0.067, chrome, satin);
  B(0, 0.812, -2.136, 1.318, 0.548, 0.018, black, rubber);
  round(0, 0.817, -2.151, 1.298, 0.527, 0.034, 0.014, olive, paint);
  B(0, 1.024, -2.186, 0.226, 0.061, 0.052, dk, rubber);
  B(0, 1.051, -2.217, 0.213, 0.026, 0.013, chrome, metal);
  B(0, 1.672, -2, 1.604, 0.061, 0.071, green);
  bar([-0.634, 1.164, -2.128], [-0.215, 1.237, -2.095], 0.021, dk, rubber);
  bar([-0.336, 1.225, -2.106], [0.331, 1.242, -2.112], 0.019, black, rubber);
  for (let j = 0; j < 8; j++)
    B(0, 1.206 + j * 0.054, -2.066 + j * 0.0102, 1.481, 0.002, 0.005, 0x7e5939, satin);
  for (const s of [-1, 1]) {
    B(s * 0.769, 0.871, -2.138, 0.183, 0.423, 0.075, dk, rubber);
    for (const [y, h, col, m] of [
      [0.73, 0.077, 0xf4eac9, metal],
      [0.869, 0.176, 0x9d2116, stop],
      [1.008, 0.079, 0xf38f1e, blink]
    ]) {
      B(s * 0.769, y, -2.189, 0.152, h, 0.033, col, m);
      for (let k = 0; k < 3; k++)
        B(s * 0.769, y + (0.5 * k - 0.5) * h * 0.834, -2.207, 0.146, 0.003, 0.006, 0x45271d, satin);
    }
    B(s * 0.503, 0.596, -2.187, 0.148, 0.072, 0.048, steel, satin);
    B(s * 0.49, 1.621, -2.058, 0.067, 0.135, 0.064, green);
    B(s * 0.49, 1.664, -2.092, 0.086, 0.032, 0.035, chrome, metal);
    B(s * 0.661, 0.509, -2.186, 0.104, 0.213, 0.142, dk, rubber);
  }
  round(0, 0.502, -2.142, 1.867, 0.153, 0.177, 0.036, 0x696b60, satin);
  B(0, 0.581, -2.159, 1.167, 0.021, 0.132, black, rubber);
  Z(-0.463, 0.352, -2.083, 0.049, 0.301, steel, satin);
  Z(-0.463, 0.352, -2.236, 0.038, 0.012, black, rubber);
  // Period enamel number plates, lettering built from small stamped rectangles.
  const stamps = [
    '111101101101111',
    '010110010010111',
    '111100111101111',
    '111001010010010',
    '101101111001001'
  ];
  for (const s of [-1, 1]) {
    const y = s > 0 ? 0.48 : 0.852,
      z = s > 0 ? 2.235 : -2.181;
    B(0, y, z, 0.411, 0.132, 0.013, chrome, satin);
    B(0, y, z + 0.008 * s, 0.398, 0.121, 0.007, 0x28352f, paint);
    for (let i = 0; i < stamps.length; i++)
      for (let j = 0; j < 15; j++) {
        if (stamps[i][j] === '1')
          B(
            -s * ((2 - i) * 0.062 - 0.015 * ((j % 3) - 1) + (i < 2 ? 0.017 : 0)),
            y + 0.017 * (2 - Math.floor(j / 3)),
            z + 0.013 * s,
            0.015,
            0.017,
            0.005,
            ivory,
            paint
          );
      }
    for (const r of [-1, 1]) Z(r * 0.181, y, z + 0.015 * s, 0.007, 0.01, chrome, metal);
  }
  // Cream rain roof. A welded rail carrier holds canvas bags and a rolled tent.
  round(0, 1.727, -0.656, 1.736, 0.122, 2.847, 0.057, ivory, paint);
  B(0, 1.682, -0.656, 1.779, 0.034, 2.878, 0xcbbe9f, satin);
  for (let j = -3; j <= 3; j++) B(0.184 * j, 1.792, -0.656, 0.023, 0.016, 2.59, 0xcfc4a9, paint);
  for (let j = 0; j < 8; j++) B(0, 1.846, -1.763 + j * 0.267, 1.588, 0.026, 0.067, 0x5d5b4a, satin);
  for (const s of [-1, 1]) {
    B(s * 0.758, 1.986, -0.813, 0.037, 0.032, 1.99, dk, satin);
    B(s * 0.715, 1.824, -0.813, 0.049, 0.044, 2.005, steel, satin);
    for (let j = 0; j < 4; j++) {
      const z = -1.761 + j * 0.632;
      bar([s * 0.815, 1.742, z], [s * 0.711, 1.852, z], 0.032, steel, satin);
      B(s * 0.861, 1.704, z, 0.063, 0.062, 0.081, dk, rubber);
      B(s * 0.756, 1.918, z, 0.024, 0.152, 0.027, steel, satin);
    }
    B(0, 1.978, -0.813 + s * 0.979, 1.504, 0.032, 0.029, dk, satin);
  }
  for (const [x, z, w, h, d, col] of [
    [-0.356, -1.176, 0.628, 0.303, 0.912, 0x847655],
    [0.296, -1.172, 0.616, 0.261, 0.92, 0xa87a4d]
  ]) {
    const cy = 1.863 + h * 0.5;
    round(x, cy, z, w, h, d, 0.103, col, cloth);
    round(x, cy + 0.024, z, w + 0.014, h * 0.623, d + 0.018, 0.081, col, cloth);
    for (const s of [-1, 1]) {
      const X = x + s * w * 0.272;
      B(X, cy + h / 2 + 0.004, z, 0.042, 0.012, d - 0.114, 0x483226, rubber);
      for (const t of [-1, 1]) {
        bar(
          [X, cy + h / 2 + 0.004, z + t * (d / 2 - 0.057)],
          [X, cy + h * 0.23, z + t * (d / 2 + 0.014)],
          0.037,
          0x453125,
          cloth,
          0.014
        );
        B(X, cy - 0.036, z + t * (d / 2 + 0.015), 0.042, h * 0.734, 0.015, 0x453125, rubber);
        B(X, cy + 0.009, z + t * (d / 2 + 0.028), 0.051, 0.046, 0.014, brass, satin);
      }
    }
  }
  X(0, 1.992, -0.266, 0.134, 1.27, 0x666d56, cloth);
  for (const x of [-0.467, 0.431]) X(x, 1.992, -0.266, 0.14, 0.033, 0x553e30, rubber);
  for (const s of [-1, 1]) {
    for (const r of [0.033, 0.058, 0.087, 0.113])
      ring(s * 0.634, 1.992, -0.266, r, 0.006, 0x40493a, cloth, [0, PI * 0.5, 0]);
    Z(s * 0.574, 1.935, 0.183, 0.097, 0.078, dk, satin);
    Z(s * 0.574, 1.935, 0.229, 0.084, 0.019, 0xe1ddc5, metal);
    for (let j = -2; j <= 2; j++)
      B(s * 0.574 + 0.028 * j, 1.936, 0.248, 0.008, 0.148 - 0.014 * j * j, 0.013, dk, rubber);
  }
  bar([-0.786, 1.152, 1.356], [-0.82, 1.978, 1.282], 0.006, steel, satin);
  flush(root);

  // Separate rigid batches for the driver's door. All coordinates below
  // refer to the closed car. Remap the complete assembly about one hinge.
  round(0.847, 0.845, 0.38, 0.09, 0.592, 0.951, 0.022, green, paint);
  round(0.799, 0.839, 0.383, 0.061, 0.576, 0.921, 0.022, olive, paint);
  B(0.897, 1.045, 0.38, 0.017, 0.019, 0.948, 0xbab086, satin);
  round(0.895, 0.594, 0.38, 0.039, 0.056, 0.952, 0.012, 0x242822, rubber);
  B(0.888, 1.13, 0.38, 0.032, 0.035, 0.938, 0x171d1a, rubber);
  for (const y of [0.621, 1.036]) {
    B(0.899, y, 0.837, 0.017, 0.066, 0.089, olive);
    Y(0.904, y, 0.877, 0.017, 0.045, green);
    for (const h of [-0.019, 0.019]) X(0.911, y + h, 0.814, 0.005, 0.008, steel, satin);
  }
  outsideHandle(1, 0.065);
  const vent = (y, z) => [0.854 - (0.072 * (y - 1.133)) / 0.522, y, z];
  const rearLow = vent(1.129, -0.053),
    rearHigh = vent(1.638, -0.053);
  const noseLow = vent(1.129, 0.86),
    noseHigh = vent(1.638, 0.537);
  pane(rearLow, noseLow, noseHigh, rearHigh, 0x516265, windows);
  for (const [a, b] of [
    [rearLow, rearHigh],
    [noseLow, noseHigh],
    [rearHigh, noseHigh]
  ]) {
    bar(a, b, 0.044, green, paint, 0.04);
    bar([a[0] - 0.003, a[1], a[2]], [b[0] - 0.003, b[1], b[2]], 0.028, black, rubber, 0.055);
  }
  bar(vent(1.137, 0.435), vent(1.643, 0.416), 0.026, chrome, metal);
  bar(vent(1.135, 0.413), vent(1.643, 0.394), 0.015, black, rubber);
  mirror(1);
  // Latch plate, edge seal, lock plunger, pull, release lever, winder
  // and a folded local road map in the bottom pocket.
  B(0.826, 0.843, -0.094, 0.047, 0.545, 0.011, dk, rubber);
  B(0.827, 0.917, -0.101, 0.051, 0.085, 0.009, steel, metal);
  B(0.827, 0.918, -0.107, 0.03, 0.032, 0.007, black, rubber);
  for (const y of [0.885, 0.949]) Z(0.827, y, -0.108, 0.005, 0.009, chrome, satin);
  Y(0.797, 1.155, 0.021, 0.008, 0.066, steel, satin);
  Y(0.797, 1.186, 0.021, 0.012, 0.024, dk, rubber);
  round(0.764, 0.849, 0.382, 0.042, 0.536, 0.865, 0.02, 0x483629, cloth);
  round(0.741, 0.864, 0.377, 0.025, 0.443, 0.792, 0.012, 0x70462f, cloth);
  round(0.749, 1.104, 0.384, 0.064, 0.059, 0.863, 0.021, 0x272922, rubber);
  for (const y of [0.816, 1.067]) B(0.727, y, 0.369, 0.006, 0.004, 0.723, 0xa27550, cloth);
  round(0.707, 0.898, 0.364, 0.078, 0.065, 0.52, 0.028, 0x483025, cloth);
  round(0.703, 0.932, 0.36, 0.077, 0.023, 0.506, 0.01, 0x5c4130, cloth);
  for (const z of [0.389, 0.579]) bar([0.739, 1.006, z], [0.714, 1.006, z], 0.024, dk, rubber);
  round(0.725, 1.006, 0.484, 0.026, 0.024, 0.212, 0.011, 0x35312f, rubber);
  B(0.711, 1.012, 0.484, 0.004, 0.005, 0.178, 0x938276, satin);
  round(0.725, 1.016, 0.146, 0.021, 0.053, 0.116, 0.009, black, rubber);
  B(0.71, 1.019, 0.145, 0.018, 0.018, 0.084, chrome, metal);
  X(0.721, 0.861, 0.678, 0.031, 0.024, chrome, satin);
  bar([0.703, 0.861, 0.678], [0.703, 0.919, 0.726], 0.016, chrome, satin);
  X(0.684, 0.919, 0.726, 0.016, 0.044, black, rubber);
  round(0.717, 0.688, 0.309, 0.039, 0.135, 0.437, 0.017, 0x2a2723, rubber);
  B(0.721, 0.763, 0.324, 0.009, 0.072, 0.226, 0xb1a68c, cloth, [0.079, 0, 0]);
  B(0.715, 0.764, 0.293, 0.006, 0.063, 0.179, 0x526a62, cloth, [0.032, 0, 0]);
  B(0.698, 0.752, 0.306, 0.006, 0.017, 0.429, 0x443a30, cloth);
  round(0.724, 0.66, 0.669, 0.024, 0.042, 0.105, 0.01, 0xa14327, satin);
  flush(door);
  for (const piece of door.children) piece.position.sub(hinge);
  root.add(door);
  // Tyres share a single geometry per material. Each wheel is transformed
  // independently so steering never tilts the spin axle into the bodywork.
  const wheel = new T.Group();
  X(0, 0, 0, 0.367, 0.216, 0x191b19, rubber);
  for (const s of [-1, 1]) {
    ring(s * 0.042, 0, 0, 0.316, 0.08, 0x232320, rubber, [0, PI / 2, 0]);
    for (const r of [0.291, 0.329, 0.35])
      ring(s * 0.117, 0, 0, r, 0.005, 0x343530, rubber, [0, PI / 2, 0]);
    X(s * 0.112, 0, 0, 0.223, 0.026, 0x66655b, metal);
    X(s * 0.128, 0, 0, 0.187, 0.016, 0xb2a78e, satin);
    ring(s * 0.129, 0, 0, 0.206, 0.014, 0xd2c5a4, metal, [0, PI / 2, 0]);
    X(s * 0.138, 0, 0, 0.103, 0.034, 0x877d68, satin);
    X(s * 0.156, 0, 0, 0.058, 0.021, 0x53534b, satin);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      X(s * 0.14, 0.148 * sin(a), 0.148 * cos(a), 0.028, 0.012, 0x292b26, rubber);
      X(s * 0.162, 0.079 * sin(a), 0.079 * cos(a), 0.011, 0.018, chrome, metal);
    }
  }
  for (let j = 0; j < 36; j++)
    for (let k = -1; k < 2; k++) {
      const a = (tau * (j + (k === 0 ? 0.45 : 0))) / 36;
      B(0.075 * k, 0.391 * sin(a), 0.391 * cos(a), 0.067, 0.046, 0.023, 0x2b2d29, rubber, [
        -a,
        0,
        0.28 * (k === 0 ? 1 : -1)
      ]);
    }
  flush(wheel);
  for (const z of [1.372, -1.372])
    for (const s of [-1, 1]) {
      const pivot = new T.Group(),
        spindle = wheel.clone();
      pivot.name = z > 0 ? '前桥转向' : '后桥';
      spindle.name = '车轮';
      pivot.position.set(0.78 * s, 0.402, z);
      pivot.add(spindle);
      root.add(pivot);
      wheels.push(spindle);
      if (z > 0) steer.push(pivot);
    }
  // The cluster leans back towards the windscreen. +X appears on the
  // driver's left when looking along +Z, so increasing dial angles turn clockwise.
  const cluster = new T.Group(),
    ink = new T.MeshBasicMaterial({ vertexColors: true });
  cluster.name = '双联仪表';
  cluster.position.set(0.435, 1.249, 0.691);
  cluster.rotation.x = 0.43;
  root.add(cluster);
  round(0, -0.012, 0.046, 0.316, 0.163, 0.099, 0.032, 0x282a25, rubber);
  round(0, 0, -0.002, 0.292, 0.132, 0.022, 0.011, 0x171916, rubber);
  const backlit = 0xe3cba0;
  const segments = [
    [0, 2, 3, 1],
    [1.5, 1, 1, 2],
    [1.5, -1, 1, 2],
    [0, -2, 3, 1],
    [-1.5, -1, 1, 2],
    [-1.5, 1, 1, 2],
    [0, 0, 3, 1]
  ];
  function numeral(x, y, n) {
    const mask = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111][n],
      u = 0.00142;
    segments.forEach(([dx, dy, w, h], j) => {
      if (mask & (1 << j)) B(x - dx * u, y + dy * u, -0.022, w * u, h * u, 0.0007, backlit, ink);
    });
  }
  for (const s of [-1, 1]) {
    const x = 0.069 * s;
    Z(x, 0, -0.013, 0.057, 0.014, 0x202721, rubber);
    ring(x, 0, -0.017, 0.056, 0.0035, 0xb09d79, satin);
    ring(x, 0, -0.021, 0.052, 0.0011, 0x39372e, rubber);
    for (let j = 0; j <= 40; j++) {
      const a = -2.3 + (4.6 * j) / 40,
        major = j % 5 === 0,
        r = major ? 0.045 : 0.047;
      const col = s < 0 && j >= 33 ? 0xd0653a : backlit;
      B(
        x - r * sin(a),
        r * cos(a),
        -0.021,
        major ? 0.002 : 0.001,
        major ? 0.008 : 0.004,
        0.001,
        col,
        ink,
        [0, 0, a]
      );
      if (major) {
        const nx = x - 0.033 * sin(a),
          ny = 0.033 * cos(a);
        numeral(nx + (s > 0 && j ? 0.0034 : 0), ny, j / 5);
        if (s > 0 && j) numeral(nx - 0.0034, ny, 0);
      }
    }
    B(x, -0.024, -0.021, 0.03, 0.009, 0.001, 0x4b4132, rubber);
    for (let j = 0; j < 5; j++)
      B(x + (j - 2) * 0.005, -0.022, -0.022, 0.003, 0.0015, 0.001, 0xc2ab85, ink);
  }
  flush(cluster);
  function pointer(x) {
    const p = new T.Group();
    p.position.set(x, 0, -0.024);
    B(0, 0.016, 0, 0.0023, 0.052, 0.002, 0xff7133, ink);
    Z(0, 0, -0.002, 0.006, 0.004, 0x543b2b, satin);
    flush(p);
    cluster.add(p);
    return p;
  }
  const speedo = pointer(0.069),
    tach = pointer(-0.069);
  // The column sets the rake. Rotating the wheel in that plane keeps the
  // two spoke roots on the same arc and sign as the wrists in ride().
  const column = new T.Group(),
    helm = new T.Group();
  column.position.set(0.435, 1.212, 0.59);
  column.rotation.x = 0.29;
  helm.name = '三辐方向盘';
  column.add(helm);
  root.add(column);
  put(new T.TorusGeometry(0.162, 0.016, 12, 80), 0, 0, 0, 1, 1, 1, 0x463024, rubber);
  ring(0, 0, -0.009, 0.15, 0.0016, 0x765441, cloth);
  for (const a of [PI, -1.686, 1.686]) {
    const radial = (r, z) => [-sin(a) * r, cos(a) * r, z];
    bar(radial(0.02, 0.008), radial(0.161, 0), 0.033, 0x332f28, rubber, 0.021);
    bar(radial(0.046, -0.004), radial(0.144, -0.011), 0.018, 0xa0947b, satin, 0.004);
    for (const r of [0.064, 0.098, 0.129]) Z(...radial(r, -0.013), 0.004, 0.004, dk, rubber);
  }
  Z(0, 0, 0, 0.052, 0.037, 0x29241f, rubber);
  ring(0, 0, -0.018, 0.045, 0.002, 0x8c826e, satin);
  Z(0, 0, -0.02, 0.039, 0.012, 0x2c2c26, rubber);
  ring(0, 0, -0.027, 0.023, 0.0017, brass, satin);
  for (const [x, r] of [
    [0.006, 0.011],
    [-0.007, 0.008]
  ])
    for (const s of [-1, 1]) {
      bar([x + s * r, -0.006, -0.027], [x, r - 0.003, -0.027], 0.0025, brass, satin);
    }
  flush(helm);
  // The exterior material is given strong cubemap reflections by lens.js.
  // Keep those meshes intact. The interior glass shares their geometry,
  // including the pane that moves with the driver's door.
  const panes = [],
    clear = new T.MeshBasicMaterial({
      color: 0xb7d2cf,
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
      side: T.DoubleSide
    });
  root.traverse((o) => {
    if (o.material === windows) panes.push(o);
  });
  const inner = panes.map((o) => {
    const m = o.clone(false);
    m.material = clear;
    m.name = '驾驶舱透光玻璃';
    m.visible = false;
    o.parent.add(m);
    return m;
  });
  let insideView = false;
  function cockpit(inside = false, steering = 0, speed = 0) {
    if (insideView !== inside) {
      insideView = inside;
      for (let i = 0; i < panes.length; i++) {
        panes[i].visible = !inside;
        inner[i].visible = inside;
        // The game's initial traversal enables shadows on every car mesh.
        inner[i].castShadow = false;
      }
    }
    helm.rotation.z = steering;
    const kph = Math.abs(speed) * 3.6;
    speedo.rotation.z = -2.3 + 4.6 * Math.min(kph / 80, 1);
    tach.rotation.z = -2.3 + 4.6 * Math.min((0.85 + kph * 0.061) / 8, 1);
  }
  cockpit();
  root.userData.wheelRadius = 0.402;
  return { root, wheels, steer, stop, door, setDoor, handle, cockpit };
}
