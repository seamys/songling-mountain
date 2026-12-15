// Quaternion rate mode and a self-levelling alternative, in metres and seconds.
// Local forward is -Z. Simulation substeps keep rate control stable at low fps.
import * as T from 'three';
import { clamp, basin, waterY } from '../world/land.js';
import { harborPad } from '../world/harbor.js';
import { viaductPad } from '../world/viaduct.js';
import { millPad } from '../world/yard-plan.js';
import { findAircraft } from './aircraft.js';
import { defaults, normalizeProfile } from './profile.js';
const { PI, abs, atan2, max, hypot, exp } = Math;
const rad = PI / 180,
  V = () => new T.Vector3(),
  up = new T.Vector3(0, 1, 0);
export const pads = [
  ['山居', -6.2, 20.8, 0.269, 1.74],
  ['镜湖', -762, -495, -0.221, 5.2],
  ['山巅', 88, -2082, -0.33, 22],
  harborPad,
  viaductPad,
  millPad
];
export function quad(sample, nearTrees, car, solidAt) {
  const p = V(),
    v = V(),
    q = new T.Quaternion(),
    dq = q.clone(),
    dir = V(),
    axis = V(),
    rate = V(),
    lift = V(),
    next = V(),
    normal = V(),
    euler = new T.Euler(0, 0, 0, 'YXZ');
  const home = V(),
    carLocal = V(),
    back = q.clone();
  let angle = true,
    yaw = 0,
    roll = 0,
    pitch = 0,
    pad = 0,
    elapsed = 0,
    thrust = 0,
    impact = 0,
    reason = '';
  let tilt, fov, response, dragScale, linear, cubic, radioRate, keyboardRate;
  function configure(value) {
    const profile = normalizeProfile(value);
    tilt = profile.tilt;
    fov = profile.fov;
    linear = (100 - profile.expo) / 100;
    cubic = profile.expo / 100;
    radioRate = profile.rate * rad;
    // The binary keyboard input retains the original reduced full-stick rate.
    keyboardRate = 164 * (profile.rate / defaults.rate) * rad;
    // Larger frames take longer to change attitude and carry momentum
    // further. Keep the hover point and maximum commanded rate independent.
    const ratio = defaults.size / profile.size;
    const preset = findAircraft(profile.aircraft);
    response = ratio ** 0.72 * (preset?.response ?? 1);
    dragScale = ratio ** 0.42 * (preset?.drag ?? 1);
  }
  configure(defaults);
  // Coarse exterior volumes include roof slopes. Use the same trunk grid as the pedestrian.
  function solid(x, y, z) {
    if (solidAt?.(x, y, z)) return true;
    if (abs(x - 132) < 26 && abs(z + 2150) < 26 && hypot(x - 132, z + 2150, max(0, y - 434.2)) < 25.35)
      return true;
    if (x > -26.95 && x < 2.86 && z > -3.61 && z < 12.61 && y < 7.4) {
      if (x < -17.96 && y < 5.86) return true;
      if (x < -14.48 && z < 5.5 && y < 4.25) return true;
      if (x >= -14.98 && x < -3.88 && z < 6.76 && y < 6.91 - 0.42 * abs(x + 9.43)) return true;
      if (x >= -3.88 && z < 6.45 && z > -1.6 && y < 4.27) return true;
      if (z > 5.75 && x > -16.53 && x < -6.8 && y < 4.66) return true;
      if (z > 5.75 && z < 11.63 && x >= -6.8 && y < 4.12) return true;
    }
    if (x > -26.6 && x < 3.78 && z > -6 && z < 5.95 && y < 1.37) return true;
    if (abs(x - car.position.x) < 3 && abs(z - car.position.z) < 3) {
      carLocal.set(x, y, z).sub(car.position).applyQuaternion(back);
      if (abs(carLocal.x) < 1.087 && abs(carLocal.z) < 2.38 && carLocal.y < 2.22) return true;
    }
    for (const b of nearTrees(x, z)) {
      if (y < b[4] && x > b[0] - 0.115 && x < b[1] + 0.115 && z > b[2] - 0.115 && z < b[3] + 0.115)
        return true;
    }
    return false;
  }
  const ground = (x, z) => {
    const h = sample(x, z);
    return h < waterY && basin(x, z) < 1.07 ? waterY : h;
  };
  function reset(index = pad, spawn = null) {
    pad = index;
    const [, x, z, a, h] = pads[pad];
    if (spawn) p.set(spawn[0], spawn[1], spawn[2]);
    else p.set(x, ground(x, z) + h, z);
    home.copy(p);
    v.setScalar(0);
    rate.setScalar(0);
    roll = pitch = elapsed = thrust = impact = 0;
    yaw = spawn ? spawn[3] : a;
    reason = '';
    q.setFromAxisAngle(up, yaw);
    back.copy(car.quaternion).invert();
  }
  function level() {
    angle = !angle;
    if (angle) {
      euler.setFromQuaternion(q, 'YXZ');
      yaw = euler.y;
      roll = euler.z;
      pitch = euler.x;
    }
    rate.setScalar(0);
  }
  // Resolve just the incoming component. Glancing contact keeps the pilot's
  // lateral momentum. A hard stop levels the frame without changing modes.
  function deflect(n, grounded = false) {
    const approach = max(0, -v.dot(n));
    impact = max(impact, approach);
    const unstable = grounded && lift.y < 0.55;
    const hard = approach > 5.4 || unstable;
    const rebound = approach < 0.9 ? 0 : Math.min(4.8, approach * (grounded ? 0.16 : 0.32));
    v.addScaledVector(n, approach);
    if (hard) v.multiplyScalar(grounded ? 0.38 : 0.65);
    v.addScaledVector(n, rebound);
    if (hard) {
      if (!angle) yaw = euler.setFromQuaternion(q, 'YXZ').y;
      roll = pitch = 0;
      q.setFromAxisAngle(up, yaw);
      rate.setScalar(0);
    }
  }
  // Only the current gate is solid. Back off along the tested segment so a
  // frame strike cannot move the quad through a wall or across the gate.
  function strikeGate(before, hit) {
    p.lerpVectors(before, p, hit.fraction);
    deflect(hit.normal);
  }
  const curve = (u) => linear * u + cubic * u * u * u;
  function step(dt, s, rc) {
    const n = Math.ceil(dt * 160),
      h = dt / n;
    reason = '';
    impact = 0;
    for (let i = 0; i < n; i++) {
      elapsed += h;
      if (angle) {
        yaw -= curve(s.yaw) * (rc ? 3.44 : 1.64) * h;
        const k = 1 - exp(-h * 8.9 * response),
          bank = rc ? 0.859 : 0.641;
        roll += (-bank * curve(s.roll) - roll) * k;
        pitch += (-bank * curve(s.pitch) - pitch) * k;
        q.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ'));
      } else {
        axis
          .set(-curve(s.pitch), -curve(s.yaw) * 0.667, -curve(s.roll))
          .multiplyScalar(rc ? radioRate : keyboardRate);
        rate.lerp(axis, 1 - exp(-35 * h * response));
        const omega = rate.length();
        if (omega > 1e-5)
          q.multiply(dq.setFromAxisAngle(axis.copy(rate).normalize(), omega * h)).normalize();
      }
      lift.copy(up).applyQuaternion(q);
      const command = clamp(s.throttle);
      // Keyboard centre holds altitude in level mode. A transmitter always
      // has a continuous throttle range, including zero and inverted flight.
      const accel =
        angle && !rc
          ? clamp((9.81 + ((command - 0.5) * 19 - v.y) * 2.48) / max(0.51, lift.y), 0, 36)
          : angle
            ? (command * command * 39.24) / max(0.66, lift.y)
            : command * command * 39.24;
      thrust = command;
      v.addScaledVector(lift, accel * h);
      v.y -= 9.81 * h;
      const drag = exp(-h * dragScale * ((angle && !rc ? 0.43 : 0.109) + v.length() * 0.012));
      v.x *= drag;
      v.z *= drag;
      v.y *= exp(-h * dragScale * (0.077 + abs(v.y) * 0.01));
      if (angle && !rc && s.pitch === 0 && s.roll === 0) {
        v.x *= exp(-h * 1.1);
        v.z *= exp(-h * 1.1);
      }
      v.clampLength(0, 49);
      next.copy(p).addScaledVector(v, h);
      if (hypot(next.x, next.z) > 9950 || next.y > 3600) {
        normal.set(-next.x, 0, -next.z).normalize();
        if (next.y > 3600) normal.set(0, -1, 0);
        deflect(normal);
        reason = '到达山谷边界';
        break;
      }
      const floor = ground(next.x, next.z) + 0.178;
      if (next.y < floor) {
        if (v.y < -2.2 || lift.y < 0.55 || hypot(v.x, v.z) > 7) reason = '触地';
        if (floor > p.y + 0.025) {
          // A rising slope should shed speed rather than catapulting the quad.
          normal
            .set(
              ground(p.x - 0.17, p.z) - ground(p.x + 0.17, p.z),
              0.34,
              ground(p.x, p.z - 0.17) - ground(p.x, p.z + 0.17)
            )
            .normalize();
          deflect(normal, true);
          next.copy(p).addScaledVector(v, h);
          next.y = max(next.y, ground(next.x, next.z) + 0.178);
        } else {
          deflect(up, true);
          next.y = floor;
        }
        v.x *= exp(-9 * h);
        v.z *= exp(-9 * h);
      }
      if (solid(next.x, next.y, next.z)) {
        // Probe the three face directions only on contact. Slide along the
        // clear axes, or fall back to the last safe point at a corner.
        normal.set(0, 0, 0);
        if (!solid(p.x, next.y, next.z)) normal.x = Math.sign(p.x - next.x);
        if (!solid(next.x, p.y, next.z)) normal.y = Math.sign(p.y - next.y);
        if (!solid(next.x, next.y, p.z)) normal.z = Math.sign(p.z - next.z);
        if (normal.lengthSq() === 0) normal.subVectors(p, next);
        deflect(normal.normalize());
        reason = '碰到障碍物';
        next.copy(p).addScaledVector(v, h);
        if (solid(next.x, next.y, next.z) || next.y < ground(next.x, next.z) + 0.178) break;
      }
      p.copy(next);
    }

    return reason;
  }
  function render(camera) {
    camera.position.copy(p);
    camera.quaternion.copy(q);
    camera.rotateX(tilt * rad);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    dir.set(0, 0, -1).applyQuaternion(q);
    const bearing = atan2(dir.x, -dir.z);
    euler.setFromQuaternion(q, 'YXZ');
    return {
      angle,
      pad,
      tilt,
      elapsed,
      thrust,
      roll: euler.z,
      pitch: euler.x,
      speed: hypot(v.x, v.z) * 3.6,
      height: max(0, p.y - ground(p.x, p.z)),
      dist: p.distanceTo(home),
      heading: (bearing / rad + 360) % 360,
      homeDir: atan2(home.x - p.x, p.z - home.z) - bearing
    };
  }
  return {
    position: p,
    rotation: q,
    configure,
    reset,
    step,
    strikeGate,
    get impact() {
      return impact;
    },
    level,
    render,
    get angle() {
      return angle;
    },
    get pad() {
      return pad;
    },
    get tilt() {
      return tilt;
    },
    adjust: (n) => {
      if (Number.isFinite(n)) tilt = clamp(tilt + n, -20, 55);
      return tilt;
    }
  };
}
