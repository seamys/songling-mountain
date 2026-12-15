// Distances use the resident's bind pose, in metres. Each sample describes
// the convex heel-to-toe profile as [drop below ankle, forward offset].
const { sin, cos, min, max, PI, sqrt } = Math;
const sole = [
  [0.0681, -0.0704],
  [0.0772, -0.0611],
  [0.0781, -0.0585],
  [0.0831, -0.0339],
  [0.0843, -0.0089],
  [0.0889, 0.1059],
  [0.0887, 0.1228],
  [0.0876, 0.1411],
  [0.0856, 0.1596],
  [0.0827, 0.1774],
  [0.0793, 0.1942],
  [0.0792, 0.1948],
  [0.0745, 0.207],
  [0.068, 0.2107],
  [0.0675, 0.211]
];
export function bootHeight(angle) {
  const s = sin(angle),
    c = cos(angle);
  let h = 0;
  for (let i = 0; i < sole.length; i++) h = max(h, sole[i][0] * c + sole[i][1] * s);
  return h;
}
// Integral of the rolling radius. A change in ankle pitch must not drag
// the material point currently touching the floor along with the runner.
export function rollDistance(p) {
  return (p * (bootHeight(0) + 4 * bootHeight(0.5 * p) + bootHeight(p))) / 6;
}
const mix = (a, b, t) => a + (b - a) * t;
const tau = 2 * PI;
const clamp = (v, a, b) => min(b, max(a, v));
const pulse = (x) => 0.5 - 0.5 * cos(PI * clamp(x, 0, 1));
export const contact = 0.323;
const strike = -0.13,
  release = 0.67;
const startZ = 0.289 + rollDistance(strike);
const takeoffZ = 0.289 + rollDistance(release);
const follow = (a, b, x) => {
  for (let i = 0; i < b.length; i++) a[i] = mix(a[i], b[i], x);
};

// Cubic Hermite samples with derivative in metres (or radians) per cycle.
// Carry both ankle velocity and boot roll through toe-off and landing.
function arc(t, a, b, v0, v1, s0, s1) {
  const u = (t - a) / (b - a),
    d = u * (1 - u) * (b - a);
  return mix(v0, v1, u * u * (3 - 2 * u)) + d * ((1 - u) * s0 - u * s1);
}
export function runningFoot(f, stride) {
  if (f < contact) {
    const p =
      f < 0.083
        ? arc(f, 0, 0.083, strike, 0, 0, 0)
        : f < 0.17
          ? 0
          : arc(f, 0.17, contact, 0, release, 0, 6.1);
    return [0.289 - f * stride + rollDistance(p), 0, p];
  }
  const p =
    f < 0.498
      ? arc(f, contact, 0.498, release, 1.29, 6.1, 0)
      : f < 0.9
        ? arc(f, 0.498, 0.9, 1.29, -0.21, 0, 0)
        : arc(f, 0.9, 1, -0.21, strike, 0, 0);
  const z =
    f < 0.421
      ? arc(
          f,
          contact,
          0.421,
          takeoffZ - stride * contact,
          -0.566,
          -stride + 6.1 * bootHeight(release),
          0
        )
      : f < 0.685
        ? arc(f, 0.421, 0.685, -0.566, -0.047, 0, 3.4)
        : f < 0.911
          ? arc(f, 0.685, 0.911, -0.047, 0.409, 3.4, 0)
          : arc(f, 0.911, 1, 0.409, startZ, 0, -stride);
  // Heel recovery happens behind the pelvis. The foot descends and opens
  // forward as the knee comes through, then sweeps back before contact.
  const clearance =
    f < 0.546
      ? arc(f, contact, 0.546, 0, 0.333, 0, 0)
      : f < 0.761
        ? arc(f, 0.546, 0.761, 0.333, 0.208, 0, -0.66)
        : arc(f, 0.761, 1, 0.208, 0, -0.66, 0);
  return [z, clearance, p];
}

export function blendRun(F, t, speed, phase, turn, slope, blend, rate) {
  const stride = clamp(speed / rate, 2.19, 2.65);
  const a = phase * tau,
    load = cos(2 * (a - 0.92)),
    support = cos(a - 0.88);
  const breathing = sin(t * 3.2);
  const weave = 0.021 * support;
  // Opposing shoulder and pelvic rotation with the upper body lagging
  // the lower body. The head stays comparatively level over the stance.
  const twist = cos(a + 0.48);
  const hip = [weave, 0.891 - 0.032 * load + 0.002 * breathing, 0.009 * sin(a * 2 - 0.63)];
  const pelvis = [0.06 + 0.021 * load, -0.125 * twist, -0.049 * support];
  const chest = [
    0.192 + 0.026 * cos(2 * a - 2.66) + 0.006 * breathing,
    0.161 * cos(a + 0.23) - 0.08 * turn,
    0.036 * cos(a - 0.48)
  ];
  const head = [0.063 + 0.014 * cos(2 * a - 2.93), 0.024 * cos(a - 0.09) - 0.21 * turn, 0.011 * support];
  const arms = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1,
      f = (phase + i * 0.5) % 1;
    const [z, clear, pitch] = runningFoot(f, stride);
    const x = s * (0.074 + 0.024 * pulse(clear / 0.31)) + 0.45 * weave;
    const height = bootHeight(pitch) + clear + (slope ? slope(x, z) : 0);
    const foot = F.feet[i],
      oldPitch = foot[3];
    const gap = blend < 1 ? foot[1] - bootHeight(oldPitch) - (slope ? slope(foot[0], foot[2]) : 0) : 0;
    follow(foot, [x, height, z, pitch, s * (0.046 + 0.058 * clear), -0.05 * s * clear], blend);
    if (blend < 1)
      foot[1] =
        bootHeight(foot[3]) + mix(max(0, gap), clear, blend) + (slope ? slope(foot[0], foot[2]) : 0);
    follow(F.knees[i], [s * (0.052 + 0.08 * clear), 0.035, 1], blend);
    const dz = z - hip[2] + s * 0.112 * sin(pelvis[1]);
    const dx = x - hip[0] - s * 0.112;
    hip[1] = min(
      hip[1],
      height + sqrt(max(0.05, 0.863 ** 2 - dz * dz - dx * dx)) - s * 0.112 * sin(pelvis[2])
    );
    // Forearm and upper arm swing about their joints. Wrist paths follow
    // the measured arm lengths, with a small natural inward sweep.
    const drive = -s * cos(a + 0.31);
    const upper = -0.299 + 0.68 * drive + 0.046 * sin(2 * a + 0.28);
    const bend = 1.57 + 0.238 * (-s * cos(a - 0.12)) + 0.036 * sin(2 * a + 0.88);
    const fore = upper + bend;
    const side = s * (0.018 - 0.053 * drive);
    const dzArm = 0.25 * sin(upper) + 0.255 * sin(fore);
    const dyArm = -0.25 * cos(upper) - 0.255 * cos(fore);
    const wrist = [side, dyArm, dzArm];
    const hand = F.hands[i];
    arms.push(wrist);
    follow(
      hand,
      [
        weave + s * 0.207 + side,
        hip[1] + 0.46 + dyArm,
        0.084 - s * 0.2 * sin(chest[1]) + dzArm,
        0.66 + 0.048 * drive,
        0.036 * sin(a) * s,
        0.055 * s,
        -0.055 * s
      ],
      blend
    );
    const mid = (upper + fore) * 0.5;
    follow(F.elbows[i], [s * (0.3 + 0.046 * drive), -sin(mid), -cos(mid)], blend);
  }
  follow(F.hip, hip, blend);
  follow(F.pelvis, pelvis, blend);
  follow(F.chest, chest, blend);
  follow(F.head, head, blend);
  F.run = { blend, arms };
  return F;
}

// Integrate body inertia separately from the gait clock. Camera yaw and
// collision response stay responsive, but the upper body decelerates and
// banks into a corner over several frames.
export function createBalance() {
  let lastSpeed = 0,
    push = 0,
    bank = 0;
  const pins = [{}, {}];
  function reset() {
    lastSpeed = push = bank = 0;
    for (const pin of pins) {
      pin.active = false;
      pin.x = pin.z = 0;
    }
  }
  reset();
  function pose(F, dt, phase, pace, root, yaw, turn, ground, travel, first) {
    const c = cos(yaw),
      s = sin(yaw),
      v = Math.hypot(travel.x, travel.z) / dt;
    const acceleration = clamp((v - lastSpeed) / dt, -22, 17);
    lastSpeed = v;
    const effort = clamp(max(pace, v) / 2.45, 0, 1);
    push += (acceleration * effort * 0.007 - push) * (1 - Math.exp(-dt * 11));
    bank += (clamp(turn * pace * 0.19, -0.23, 0.23) - bank) * (1 - Math.exp(-dt * 8));
    F.chest[0] += push;
    F.pelvis[0] += 0.35 * push;
    F.head[0] -= 0.23 * push;
    F.hip[1] -= Math.abs(push) * 0.26;
    F.hip[0] += 0.115 * bank;
    F.pelvis[2] -= bank * 0.47;
    F.chest[2] -= bank;
    F.head[2] -= bank * 0.42;
    F.head[1] += bank * 0.54;
    if (!F.run && (!first || v <= 0.08)) {
      pins[0].active = pins[1].active = false;
      return;
    }
    const forward = first && v > 0.08 ? (travel.x * s + travel.z * c) / (v * dt) : 1;
    const side = first && v > 0.08 ? (travel.x * c - travel.z * s) / (v * dt) : 0;
    for (let i = 0; i < 2; i++) {
      const f = F.feet[i],
        pin = pins[i],
        cycle = (phase + 0.5 * i) % 1;
      const h = bootHeight(f[3]);
      const air = max(0, f[1] - ground(f[0], f[2]) - h);
      if (first && v > 0.08) {
        f[0] += clamp(f[2] * side, -0.113, 0.113);
        f[2] *= forward;
        f[3] *= forward;
      }
      const roll = rollDistance(f[3]);
      const xb = f[0],
        zb = f[2] - roll;
      const plant = !!F.run && cycle < contact;
      if (plant && !pin.active) {
        pin.wx = root.x + c * xb + s * zb;
        pin.wz = root.z + c * zb - s * xb;
        pin.x = pin.z = 0;
      }
      if (plant) {
        const dx = pin.wx - root.x,
          dz = pin.wz - root.z;
        pin.x = clamp(c * dx - s * dz - xb, -0.07, 0.07);
        pin.z = clamp(s * dx + c * dz - zb, -0.082, 0.082);
      } else {
        pin.x *= Math.exp(-dt * 21);
        pin.z *= Math.exp(-dt * 21);
      }
      pin.active = plant;
      const weight = F.run?.blend ?? 0;
      f[0] += pin.x * weight;
      f[2] += pin.z * weight;
      f[1] = air + bootHeight(f[3]) + ground(f[0], f[2]);
      if (F.run) {
        const side = i ? -1 : 1;
        const dz = f[2] - F.hip[2] + side * 0.112 * sin(F.pelvis[1]);
        const dx = f[0] - F.hip[0] - side * 0.112;
        const cap =
          f[1] + sqrt(max(0.04, 0.868 ** 2 - dz ** 2 - dx ** 2)) - side * 0.112 * sin(F.pelvis[2]);
        F.hip[1] = min(F.hip[1], cap);
      }
    }
  }
  return { reset, pose };
}
