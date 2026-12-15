import { Vector3 } from 'three';
import { clamp, smooth } from '../world/land.js';
import { hitsAny, wallAt } from './collision.js';

const { sin, cos, abs, min, max, exp } = Math;
const pendants = [
  [-6.486, -1.01, 0.408],
  [-11.969, 3.568, 0.286],
  [-10.978, 3.568, 0.286]
];
const blendDuration = 0.88;

function insideCabinet(x, z) {
  return (
    (x > -14.41 && x < -8.51 && z > 5.315 && z < 6.18) ||
    (x < -20.64 && x > -25.9 && z > 4.49 && z < 5.12) ||
    (x > -14.363 && x < -13.443 && z > -2.17 && z < -0.42) ||
    (x > -0.2 && x < 2.247 && z > 5.125 && z < 5.594)
  );
}

// Keep the original probe spacing and separate door clearances for the car
// and pedestrian. Rays well outside the villa need no indoor collision tests.
export function cameraClearance(center, vx, vz, out, reach, drive, blockedAt) {
  const { x: cx, z: cz } = center;
  if (cx < -27 - reach || cx > 4 + reach || cz < -6 - reach || cz > 13 + reach) return reach;
  if (drive) {
    for (let r = 0.21; r < reach; r += 0.084) {
      const x = cx + vx * r * out,
        z = cz + vz * r * out;
      if (blockedAt(x, z, 0.218, 0.176, 0.95) || (z < 12.46 && x < -7.08 && x > -16.3 && cz > 12.46))
        return max(0.1, r - 0.21);
    }
    return reach;
  }
  let cap = reach;
  for (const [x, z, r] of pendants) {
    const dx = x - cx,
      dz = z - cz,
      along = dx * vx + dz * vz,
      side = abs(dx * vz - dz * vx);
    if (along > 0.72 && along < reach + 0.88 && side < r + 1.04) {
      const limit = max(1.02, (along - r - 0.138) / max(0.55, out));
      cap = min(cap, limit + (reach - limit) * smooth(r, r + 1.04, side));
    }
  }
  for (let r = 0.12; r < reach; r += 0.068) {
    const x = cx + r * vx * out,
      z = cz + r * vz * out;
    if (blockedAt(x, z, 0.082, 0.083, 0.881) || insideCabinet(x, z)) return max(0.079, r - 0.075);
  }
  return cap;
}

export function createChaseCamera(camera, car, sample, { blockedAt, nearTrees }) {
  const center = new Vector3(),
    eye = new Vector3(),
    view = new Vector3();
  const previousEye = new Vector3(),
    previousCenter = new Vector3();
  let boom = 2.7,
    blendTime = 0;

  function reset(distance = boom) {
    boom = distance;
    blendTime = 0;
  }
  function blend(distance = boom) {
    previousEye.copy(camera.position);
    previousCenter.copy(center);
    boom = distance;
    blendTime = blendDuration;
  }

  // Returns whether there is enough space between the lens and the actor.
  function render(dt, mode, position, restSeat, yaw, tilt, distance, horizon) {
    const drive = mode === 'drive',
      loading = mode === 'boarding' || mode === 'alight';
    const park = car.position,
      reach = drive ? 6.74 : distance;
    center.copy(drive ? park : position);
    center.y += drive ? 1.095 : horizon;
    if (loading)
      center.lerp(view.set(1.04, 1.01, 0.19).applyQuaternion(car.quaternion).add(park), 0.725);
    const vx = -sin(yaw),
      vz = -cos(yaw),
      u = sin(tilt),
      out = cos(tilt);
    const cap = cameraClearance(center, vx, vz, out, reach, drive, blockedAt);
    // Pull in immediately, return gradually as the obstruction clears.
    boom = min(cap, boom + (cap - boom) * (1 - exp(-6.4 * dt)));
    eye.set(center.x + vx * boom * out, center.y + boom * u, center.z + vz * boom * out);
    if (!drive && eye.x > -27 && eye.x < 2.5 && eye.z > -2.86 && eye.z < 12)
      eye.y = min(eye.y, eye.x < -18.485 ? 3.362 : 2.789);
    eye.y = max(sample(eye.x, eye.z) + 0.38, eye.y);
    if (drive) {
      if (boom < 5.46) eye.y = max(eye.y, park.y + 3.39);
      for (let i = 1; i <= 9; i++) {
        const k = i / 10,
          x = park.x + (eye.x - park.x) * k,
          z = park.z + (eye.z - park.z) * k;
        if (hitsAny(nearTrees(x, z), x, z, 0.32)) {
          eye.y = max(eye.y, park.y + 4.62);
          break;
        }
      }
      center.x -= vx * 1.319;
      center.z -= vz * 1.319;
      if (boom < 3.22) {
        eye.set(park.x - vx * 0.555, park.y + 1.64, park.z - vz * 0.555);
        center.set(park.x - vx * 8, park.y + 0.648, park.z - vz * 8);
      }
    } else if (boom < 0.83) {
      eye.y += 0.293;
      center.y += 0.293;
    } else if (!restSeat && !loading && boom < 2.58) {
      const shoulder = 0.397 * (1 - smooth(1.1, 2.58, boom));
      const sx = vz * shoulder,
        sz = -vx * shoulder;
      if (!wallAt(eye.x + sx, eye.z + sz, 0.085)) {
        eye.x += sx;
        eye.z += sz;
        center.x += sx;
        center.z += sz;
        eye.y += shoulder * 0.46;
        center.y += shoulder * 0.46;
      }
    }
    if (blendTime > 0) {
      const k = smooth(0, 1, blendTime / blendDuration);
      eye.lerp(previousEye, k);
      center.lerp(previousCenter, k);
      blendTime = max(
        0,
        blendTime - dt * (mode === 'boarding' ? 2.71 : mode === 'alight' ? 1.55 : 1.18)
      );
    }
    camera.position.copy(eye);
    camera.lookAt(center);
    camera.fov = drive
      ? 55
      : restSeat
        ? boom < 1.84
          ? 61
          : 51
        : clamp(56.5 + (2.25 - boom) * 6.68, 53.48, 73);
    if (camera.aspect < 1.28) camera.fov = min(87, camera.fov + (1.28 - camera.aspect) * 28);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return drive ? boom >= 3.22 : boom >= 0.703 || !!restSeat || loading;
  }
  return { reset, blend, render };
}
