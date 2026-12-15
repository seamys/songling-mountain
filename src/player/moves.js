// Contact poses in metres. +Z is forward. IK targets are ankles and wrists, left then right.

const { sin, cos, PI, abs, sqrt, max, min } = Math,
  tau = PI * 2;
const sat = (t) => min(1, max(0, t)),
  mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, t) => {
  let q = sat((t - a) / (b - a));
  return q * q * (3 - 2 * q);
};

const vec = (a, b, t) => a.map((v, i) => mix(v, b[i] ?? 0, t));
const spin = (x, y, z, a = 0) => [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a)];
const blink = (t) => max(0, 1 - abs(((t + 0.186 * sin(1.04 * t)) % 3.743) - 2.19) * 11);
const sides = [1, -1];
export function cadence(speed) {
  const r = ss(1.867, 3.677, speed);
  return mix(0.731 + 0.284 * speed, 1.175 + 0.124 * speed, r);
}
export function walk(t, speed = 0, phase = 0, turn = 0, slope = null) {
  const u = ss(0.012, 0.8, speed),
    run = ss(1.867, 3.677, speed),
    idle = 1 - u,
    breath = sin(t * 2.23),
    sway = sin(phase * tau - 0.18);
  const wave = cos((phase - 0.055) * tau),
    duty = 0.603 - 0.266 * run,
    stride = speed / max(0.72, cadence(speed)),
    a = min(0.475, stride * duty * 0.5);
  const swing = wave * (0.126 + 0.121 * run) * u;
  let lift = 0.96 - 0.018 * u + 0.004 * breath * idle - 0.014 * idle + 0.014 * idle * sin(t * 0.72);
  const x = 0.03 * idle * sin(0.61 * t + 1.5) + sway * 0.032 * u;
  lift +=
    u *
    (-0.025 * cos(tau * (phase * 2 - 0.09)) - 0.064 * run + 0.064 * run * cos(tau * (phase * 2 + 0.18)));
  const feet = [],
    hands = [],
    knees = [],
    elbows = [];
  for (const s of sides) {
    const f = (phase + (s > 0 ? 0 : 0.5)) % 1,
      stance = f < duty,
      k = stance ? f / duty : (f - duty) / (1 - duty);
    // A load-bearing foot moves backwards by exactly the root displacement.
    const p = stance ? k : 1 - ss(0.02, 0.966, k);
    const z = (1 - 2 * p) * a + (stance ? 0 : -0.031 * sin(tau * k)) + 0.048 * s * idle;
    const pitch =
      (stance
        ? -0.272 * (1 - ss(0, 0.197, k)) + 0.574 * ss(0.73, 1, k)
        : 0.574 - 0.846 * ss(0.14, 0.92, k) + 0.173 * sin(k * PI * 2)) *
      (1 + 0.4 * run) *
      u;
    const heel = 0.089 + max(0, sin(pitch)) * 0.196 + max(0, -sin(pitch)) * 0.064;
    const X = s * (0.123 - 0.025 * u + 0.025 * idle);
    const Y =
      heel +
      (stance ? 0 : sin(PI * k) * (0.099 + 0.304 * run) * (1.354 - 0.858 * k) * u) +
      (slope ? slope(X, z) : 0);
    // Roll about heel and toe pivots instead of spinning the foot in place.
    const Z = z + 0.076 * (1 - cos(pitch)) * (pitch > 0 ? 1 : -1) + 0.088 * sin(pitch);
    feet.push([X, Y, Z, pitch, s * (0.122 - 0.076 * u), 0]);
    knees.push([s * 0.076, 0.09, 1]);
    lift = min(
      lift,
      Y + sqrt(max(0.1, 0.867 ** 2 - (Z + 0.002) ** 2 - (X - x - s * 0.111) ** 2)) + 0.007
    );
    const cycle = -s * cos((phase - 0.017) * tau) * u;
    const dz = 0.082 + 0.077 * run + cycle * (0.251 + 0.149 * run);
    const h =
      0.018 + (0.028 + cycle * 0.039) * u + 0.159 * run + 0.084 * abs(cycle) ** 2 + 0.148 * cycle * run;
    hands.push([
      s * (0.253 + 0.013 * u + 0.028 * run + 0.013 * sin(t * 1.8 + s)) - 0.07 * turn,
      h,
      dz,
      0.368 + 0.021 * breath + 0.033 * s + 0.229 * run,
      -0.001,
      0.08 * s,
      0
    ]);
    elbows.push([s * (0.33 + 0.253 * run), -0.48, -1]);
  }
  for (const a of hands) {
    a[0] += x * 0.64;
    a[1] += lift;
    a[2] += 0.031 * idle * breath;
  }
  return {
    hip: [x, lift, 0],
    pelvis: [0.026, -swing * 0.72, 0.037 * sway * u + 0.041 * idle],
    chest: [
      0.032 + 0.046 * u + 0.209 * run + 0.009 * breath,
      swing * 0.81 - 0.08 * turn,
      0.028 * sway * u + 0.056 * turn - 0.028 * idle
    ],
    head: [
      0.028 + 0.059 * u + 0.011 * breath,
      0.129 * sin(t * 0.78) * idle + 0.027 * wave - 0.28 * turn,
      0.022 * sin(t * 1.19)
    ],
    feet,
    hands,
    knees,
    elbows,
    blink: blink(t)
  };
}

// Cubic interpolation of planted positions. Flat tangents at holds prevent drifting contacts.
const track = (t, keys) => {
  let i = 0;
  while (i + 2 < keys.length && t > keys[i + 1][0]) i++;
  const A = keys[max(0, i - 1)],
    B = keys[i],
    C = keys[i + 1],
    D = keys[min(i + 2, keys.length - 1)],
    dt = C[0] - B[0],
    x = sat((t - B[0]) / dt);
  return B.slice(1).map((b, j) => {
    const k = j + 1,
      c = C[k],
      m = (b - A[k]) * (c - b) > 0 ? ((c - A[k]) * dt) / (C[0] - A[0]) : 0,
      n = (D[k] - c) * (c - b) > 0 ? ((D[k] - b) * dt) / (D[0] - B[0]) : 0;
    return b + (c - b) * x * x * (3 - 2 * x) + (m * (1 - x) - n * x) * x * (1 - x);
  });
};
const motion = (p, sx, h, z, side) => [p[0] + sx * side, p[1] + h, p[2] + z];
const plus = (p, o) => p.map((x, i) => x + (o[i] || 0));
const sidehand = (p, yaw, s, x, y, z, curl = 0.31) => [...plus(p, spin(x * s, y, z, yaw)), curl];
// Blend the start and end of a contact sequence with the actual breathing
// pose. Targets live in the chair, mattress or vehicle frame at this point.
function atMark(F, u, x, y, z, a, clock) {
  if (u >= 1) return F;
  const W = walk(clock),
    orient = (q) => [q[0], q[1] + a, q[2]];
  const pt = (q) => [...plus(spin(...q.slice(0, 3), a), [x, y, z]), ...q.slice(3)];
  F.hip = vec(pt(W.hip), F.hip, u);
  for (const k of ['pelvis', 'chest', 'head']) F[k] = vec(orient(W[k]), F[k], u);
  for (let j = 0; j < 2; j++) {
    const foot = pt(W.feet[j]);
    foot[4] += a;
    F.feet[j] = vec(foot, F.feet[j], u);
    F.hands[j] = vec(pt(W.hands[j]), F.hands[j], u);
    for (const k of ['elbows', 'knees']) F[k][j] = vec(spin(...W[k][j], a), F[k][j], u);
  }
  return F;
}
export function action(seat, t, stand, ground, clock = 0, rising = false) {
  const name = seat[0],
    y = seat[3],
    b = ground;
  if (name === '床') {
    const lift = rising ? 0.034 * sin(PI * t) ** 2 : 0;
    const F = bed(t + lift, stand, b, y, clock, rising);
    return atMark(F, ss(0, 0.105, t), stand[0], b, stand[1], PI / 2, clock);
  }
  const [x, z] = stand,
    desk = ['工作台木椅', '旋转扶手椅', '书桌椅', '餐椅'].includes(name),
    work = name === '工作台木椅' || name === '旋转扶手椅';
  const low = ss(0.196, 0.836, t),
    land = ss(0.777, 0.967, t),
    lean = sin(PI * ss(0.06, 0.964, t)),
    side = abs(x) > 0.29;
  const shift = ss(0.044, side ? 0.68 : 0.78, t),
    drop = y + 0.102;
  const hip = [
    mix(x, 0, shift) + 0.028 * sin(PI * 2 * t),
    mix(b + 0.952, drop, low) - 0.014 * sin(PI * land),
    mix(z, 0, ss(0.17, 0.864, t)) + 0.037 * lean
  ];
  const relax = ss(0.74, 1, t),
    breath = 0.009 * sin(clock * 1.96);
  const push = rising ? sin(PI * ss(0.14, 0.993, t)) : 0,
    loose = desk ? 0 : relax;
  const pitch =
    0.04 +
    (work ? 0.244 : desk ? 0.393 : 0.59) * lean +
    relax * (desk ? 0.094 : -0.113) +
    (work ? 0.072 : 0.185) * push;
  hip[2] += 0.063 * push;
  hip[0] += 0.026 * loose;
  const F = {
    hip,
    pelvis: [0.018 - 0.071 * low, -0.127 * x * lean, 0.032 * lean],
    chest: [
      pitch + breath,
      0.116 * x * lean + 0.017 * sin(clock * 0.94) - 0.069 * loose,
      -0.073 * x * lean + 0.043 * loose
    ],
    head: [
      0.028 + 0.303 * lean + 0.018 * low + 0.103 * relax * desk + 0.138 * push,
      0.16 * sin(clock * 0.55) * low - 0.234 * x * lean - 0.121 * loose,
      0.03 * low
    ],
    feet: [],
    hands: [],
    knees: [],
    elbows: [],
    blink: blink(clock)
  };
  for (const s of sides) {
    const lead = x * s < 0,
      step = ss(lead ? 0.015 : 0.236, lead ? 0.417 : 0.721, t);
    const stagger = s * 0.057,
      front = desk ? 0.387 : 0.427;
    const heel = b + 0.09 + (side ? 0.082 : 0.038) * sin(step * PI);
    F.feet.push([
      mix(x + 0.134 * s, s * (desk ? 0.124 : 0.165), step),
      heel,
      mix(z + s * 0.042, front + stagger, step),
      0.015 * sin(step * PI),
      0.145 * s,
      0
    ]);
    F.knees.push([0.081 * s, 0.82 * low, 1]);
    const rest = sidehand(hip, 0.0, s, 0.136, 0.062 + breath * 0.18, 0.277 + 0.031 * s, 0.29);
    if (!desk && s > 0) {
      rest[0] += 0.062 * relax;
      rest[1] -= 0.024 * relax;
      rest[2] -= 0.079 * relax;
    }
    const hand = vec(
      motion(hip, 0.246, -0.012, 0.121, s).concat(0.328),
      [s * 0.196, hip[1] + 0.054 + 0.025 * lean, hip[2] + 0.417, 0.25],
      ss(0, 0.53, t)
    );
    const dest = work
      ? [s * 0.148, y + 0.32 + 0.003 * sin(clock * 3 + s), 0.35 + 0.022 * s, 0.269]
      : rest;
    const arm = vec(hand, dest, ss(0.468, 0.973, t));
    if (work) {
      arm[2] -= 0.152 * lean;
      arm[1] += 0.046 * lean;
    }
    if (rising && !work) {
      const contact = sin(PI * ss(0.387, 1, t));
      arm[2] -= 0.069 * contact;
      arm[1] -= 0.021 * contact;
      arm[0] -= s * 0.034 * contact;
    }
    F.hands.push(arm);
    F.elbows.push([0.42 * s, -0.967, -0.844]);
  }
  return atMark(F, ss(0.0, 0.182, t), x, b, z, 0, clock);
}
function bed(t, stand, b, y, clock, rising) {
  const [x, z] = stand,
    a = PI / 2;
  const [X, Y, Z, spinY, pitch, bank] = track(t, [
    [0, x, b + 0.951, z, a, 0.04, 0],
    [0.12, 0.793, b + 0.915, -0.078, a, 0.361, -0.053],
    [0.268, 0.492, y + 0.109, -0.064, a, 0.294, -0.062],
    [0.338, 0.461, y + 0.104, -0.053, a, 0.08, -0.1],
    [0.494, 0.261, y + 0.13, 0.031, 0.857, -0.33, -0.334],
    [0.644, 0.096, y + 0.114, 0.064, 0.305, -0.723, -0.278],
    [0.833, 0.014, y + 0.124, 0.028, 0.037, -1.242, -0.115],
    [0.95, 0, y + 0.102, 0, 0, -1.538, -0.018],
    [1, 0, y + 0.114, 0, 0, -1.519, -0.037]
  ]);
  const hip = [X, Y, Z],
    r = ss(0.3, 0.93, t),
    sleep = ss(0.794, 1, t);
  const braceUp = rising ? sin(PI * ss(0.268, 0.976, t)) : 0;
  const F = {
    hip,
    pelvis: [-0.131 * r - 1.364 * ss(0.486, 0.942, t), spinY, 0.034 * r],
    chest: [
      pitch + 0.006 * sin(2 * clock) + 0.119 * braceUp,
      spinY - 0.066 * braceUp,
      bank - 0.109 * braceUp
    ],
    head: [
      pitch + 0.416 * sin(PI * t) + 0.176 * sleep + 0.343 * braceUp,
      spinY + 0.218 * sleep + 0.147 * braceUp,
      -0.052 * sleep
    ],
    hands: [],
    feet: [],
    knees: [],
    elbows: [],
    blink: max(blink(clock), ss(0.856, 0.972, t)),
    socks: t > 0.184,
    boots: []
  };
  for (const s of sides) {
    const boot = [0.974 + 0.029 * s, b + 0.108, -0.067 - 0.132 * s, 0, a + 0.069 * s];
    F.boots.push(boot);
    const u = t + (s < 0 ? 0.044 : -0.042) * sin(PI * t) * (rising ? -0.726 : 1) * ss(0.185, 0.314, t);
    const heel = track(u, [
      [0, x + 0.038 * s, b + 0.089, z - 0.138 * s, 0, a],
      [0.155, ...boot],
      [0.204, ...boot],
      [0.286, 0.922, b + 0.226, -0.062 - 0.139 * s, 0.264, a],
      [0.435, 0.996, b + 0.674, 0.251 - 0.123 * s, 0.678, 1.339],
      [0.566, 0.648, y + 0.216, 0.597 - 0.074 * s, 0.127, 0.881],
      [0.69, 0.314 + 0.092 * s, y + 0.217, 0.716, -0.533, 0.393],
      [0.824, 0.067 + 0.111 * s, y + 0.123, 0.822, -1.016, 0.07],
      [1, 0.112 * s, y + 0.071, s > 0 ? 0.78 : 0.862, -1.194, 0.168 * s]
    ]);
    F.feet.push(heel.concat(0.108 * s * sleep));
    F.knees.push(spin(0.11 * s, 0.16 + ss(0.13, 0.676, t) * 1.44, 1 - r * 0.92, spinY));
    const first = sidehand(hip, a, s, 0.257, 0.003, 0.126);
    const brace = [0.32 + 0.08 * s, y + 0.085, -0.053 - 0.31 * s, 0.21];
    const mid = s > 0 ? [0.356, y + 0.118, -0.11, 0.263] : sidehand(hip, spinY, s, 0.283, 0.228, 0.151);
    const atRest = s > 0 ? [0.254, y + 0.091, 0.03, 0.328] : [-0.119, y + 0.244, -0.145, 0.234];
    const hand = vec(
      vec(vec(first, brace, ss(0.015, 0.284, t)), mid, ss(0.366, 0.725, t)),
      atRest,
      ss(0.689, 0.96, t)
    );
    hand[4] = s < 0 ? 0.44 * sleep : 0.082 * sleep;
    F.hands.push(hand);
    F.elbows.push(spin(0.565 * s, -0.68, -0.833 * (1 - r), spinY));
  }
  return F;
}

// In vehicle space until the last foot leaves the running board. Time is normalised,
// so the exit can follow the same contacts with a different gaze and grip order.
export const driverMark = [1.414, -0.273, -1.122];
export function ride(t, vehicle, steering = 0, clock = 0, exit = false, level = 0) {
  const [A, Z, Y] = driverMark;
  const out = exit ? sin(PI * t) : 0;
  if (exit) t += 0.027 * out * sin(2 * PI * t);
  const door = ss(0.124, 0.321, t) * (1 - ss(0.801, 0.958, t));
  const [x, y, z, yaw, pitch, roll] = track(t, [
    [0, A, 0.949 + level, Z, Y, 0.045, 0],
    [0.112, 1.393, 0.933 + level, -0.247, -1.23, 0.247, 0.027],
    [0.211, 1.505, 0.942 + level, -0.318, -0.663, 0.135, 0.068],
    [0.32, 1.553, 0.929 + level, -0.115, -0.486, 0.229, 0.027],
    [0.396, 1.364, 0.924 + level, 0.126, -1.1, 0.45, -0.117],
    [0.474, 1.186, 1.003, 0.185, -1.052, 0.649, -0.184],
    [0.543, 0.904, 0.988, 0.214, -0.21, 0.875, -0.244],
    [0.611, 0.728, 0.924, 0.259, 0.24, 0.724, -0.146],
    [0.672, 0.54, 0.808, 0.33, 0.43, 0.384, -0.047],
    [0.74, 0.442, 0.802, 0.326, 0.183, 0.16, -0.124],
    [0.808, 0.489, 0.811, 0.339, 0.184, 0.133, -0.22],
    [0.931, 0.438, 0.807, 0.336, 0.017, 0.017, -0.032],
    [1, 0.433, 0.807, 0.333, 0, -0.078, 0]
  ]);
  const hip = [x + 0.039 * out, y + 0.013 * out, z + 0.026 * out];
  const feet = [
    track(t, [
      [0, 1.478, 0.09 + level, -0.134, 0.01, Y],
      [0.145, 1.478, 0.09 + level, -0.134, 0.01, Y],
      [0.24, 1.657, 0.197 + level, -0.181, 0.046, -0.623],
      [0.324, 1.457, 0.09 + level, 0.085, 0, -0.761],
      [0.43, 1.457, 0.09 + level, 0.085, 0, -0.761],
      [0.518, 1.29, 0.26, 0.191, 0.507, -0.68],
      [0.579, 1.14, 0.475, 0.22, 0.32, -0.84],
      [0.61, 0.961, 0.49, 0.197, 0.231, -0.826],
      [0.657, 0.958, 0.496, 0.243, 0.029, -0.273],
      [0.718, 0.934, 0.691, 0.463, -0.306, -0.573],
      [0.802, 0.582, 0.522, 0.733, -0.14, 0.089],
      [0.921, 0.563, 0.492, 0.726, -0.085, 0.075],
      [1, 0.56, 0.492, 0.726, -0.065, 0.052]
    ]).concat(0),
    track(t, [
      [0, 1.343, 0.09 + level, -0.372, 0, Y],
      [0.185, 1.343, 0.09 + level, -0.372, 0, Y],
      [0.288, 1.404, 0.09 + level, -0.381, 0, -0.976],
      [0.34, 1.353, 0.175, -0.328, 0.309, -0.923],
      [0.418, 1.176, 0.552, 0.063, 0.225, -1.212],
      [0.482, 0.946, 0.652, 0.239, 0.114, -0.967],
      [0.556, 0.675, 0.61, 0.506, -0.217, -0.371],
      [0.626, 0.386, 0.529, 0.683, -0.166, -0.106],
      [0.73, 0.314, 0.49, 0.732, -0.115, -0.097],
      [1, 0.314, 0.49, 0.732, -0.115, -0.097]
    ]).concat(0)
  ];
  // Transform the wrists in the same tilted plane as the rotating rim.
  const wheel = (s) => {
    const x = s * 0.188 * cos(steering) - 0.036 * sin(steering),
      y = s * 0.188 * sin(steering) + 0.036 * cos(steering);
    return [
      0.435 + x,
      1.212 + y * cos(0.29) + 0.078 * sin(0.29),
      0.59 + y * sin(0.29) - 0.078 * cos(0.29),
      1.038
    ];
  };
  const outer = vehicle.handle(door),
    inner = vehicle.handle(door, true);
  const angle = -1.19 * door;
  const latch = [
    outer.x + 0.095 * cos(angle),
    outer.y + 0.077,
    outer.z - 0.095 * sin(angle) - 0.041,
    0.659
  ];
  const pull = [
    inner.x - 0.071 * cos(angle),
    inner.y + 0.047,
    inner.z + 0.071 * sin(angle) - 0.051,
    0.721
  ];
  const l = sidehand(hip, yaw, 1, 0.266, 0.012, 0.077),
    r = sidehand(hip, yaw, -1, 0.248, 0.065, 0.096);
  let left = vec(l, latch, ss(0.007, 0.112, t));
  left = vec(left, [1.328, 1.241, 0.644, 0.34], ss(0.309, 0.391, t));
  left = vec(left, pull, ss(0.414, 0.568, t));
  left = vec(left, wheel(1), ss(0.943, 0.999, t));
  let right = vec(r, [1.072, 1.243, 0.149, 0.217], ss(0.294, 0.424, t));
  right = vec(right, [0.725, 1.231, 0.472, 0.494], ss(0.413, 0.562, t));
  right = vec(right, wheel(-1), ss(0.542, 0.647, t));
  left[7] = ss(0.943, 0.999, t);
  left[8] = steering;
  right[7] = ss(0.542, 0.647, t);
  right[8] = steering;
  const gaze = track(t, [
    [0, 0.053, Y],
    [0.098, 0.448, -1.18],
    [0.295, 0.312, -0.17],
    [0.446, 0.763, -1.107],
    [0.565, 0.99, -0.179],
    [0.668, 0.491, 0.273],
    [0.783, 0.313, 0.519],
    [0.91, 0.284, 0.41],
    [1, 0.051, -steering * 0.26]
  ]);
  const knees = [spin(0.134, 0.71, 0.98, yaw * 0.64), spin(-0.04, 0.51, 1, yaw * 0.62)];
  return atMark(
    {
      hip,
      feet,
      hands: [left, right],
      pelvis: [-0.069 * ss(0.444, 0.75, t), yaw, 0.024],
      chest: [pitch + 0.006 * sin(clock * 2) + 0.073 * out, yaw + 0.093 * out, roll - 0.054 * out],
      head: [gaze[0] + 0.108 * out, gaze[1] + 0.344 * out, roll * 0.52],
      elbows: [spin(0.63, -0.94, -0.276, yaw), spin(-0.44, -0.93, -0.72, yaw)],
      knees,
      blink: blink(clock),
      door
    },
    ss(0, 0.093, t),
    A,
    level,
    Z,
    Y,
    clock
  );
}
