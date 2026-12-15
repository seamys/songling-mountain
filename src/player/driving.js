import { Vector3 } from 'three';
import { clamp } from '../world/land.js';
import { driverMark } from './moves.js';
import { DRIVE_RADIUS } from './collision.js';

const { sin, cos, atan2, abs, max, sign, exp, tan, ceil } = Math;
const doorClearance = [driverMark, [1.342, 0.229], [1.629, 0.412], [1.25, 0.562], [1.647, 0.086]];
export const driveway = { x: -11.27, z: 18.28, yaw: -0.548 };

// Orientation is in radians, speed in m/s. The caller handles audio and prompts.
export function createDriving(vehicle, tires, sample, { obstacle, ground }) {
  const car = vehicle.root,
    park = new Vector3(),
    driver = new Vector3();
  let yaw = 0,
    speed = 0,
    steering = 0,
    dx = 0,
    dz = 1;
  function align() {
    dx = sin(yaw);
    dz = cos(yaw);
    const x = park.x,
      z = park.z;
    const f = sample(x + dx * 1.41, z + dz * 1.41),
      b = sample(x - dx * 1.41, z - dz * 1.41);
    const l = sample(x + dz * 0.81, z - dx * 0.81),
      r = sample(x - dz * 0.81, z + dx * 0.81);
    park.y = (f + b + l + r) * 0.25 + 0.012;
    car.position.copy(park);
    car.rotation.set(-atan2(f - b, 2.82), yaw, atan2(l - r, 1.62), 'YXZ');
    tires.position.copy(park);
    tires.position.y += 0.03;
    tires.rotation.copy(car.rotation);
    for (const wheel of vehicle.steer) wheel.rotation.y = steering;
  }
  function reset() {
    park.set(driveway.x, 0, driveway.z);
    yaw = driveway.yaw;
    speed = steering = 0;
    align();
  }
  function stop() {
    speed = steering = 0;
    vehicle.stop.emissiveIntensity = 0.109;
    align();
  }
  function onCar(x, z, margin = 0.2) {
    const u = x - park.x,
      v = z - park.z;
    return abs(u * dz - v * dx) < 0.987 + margin && abs(u * dx + v * dz) < 2.216 + margin;
  }
  function carSpot() {
    for (const mark of doorClearance) {
      const x = park.x + mark[0] * dz + mark[1] * dx,
        z = park.z + mark[1] * dz - mark[0] * dx;
      if (onCar(x, z, 0.202) || obstacle(x, z, 0.202) || abs(sample(x, z) - park.y) > 0.506) return null;
    }
    const [x, z, a] = driverMark;
    const u = park.x + x * dz + z * dx,
      v = park.z + z * dz - x * dx;
    driver.set(x, 0, z).applyQuaternion(car.quaternion).add(park);
    return { stand: [u, v], yaw: yaw + a, parkLevel: ground(u, v) - driver.y };
  }
  function canDrive(x, z, s, c) {
    for (let i = -1; i <= 1; i++) {
      const u = x + 1.413 * i * s,
        v = z + 1.413 * i * c;
      if (obstacle(u, v, DRIVE_RADIUS) || abs(sample(u, v) - park.y) > 1.515) return false;
    }
    return true;
  }
  // Advance in short steps so the bumper cannot cross a wall between frames.
  // Only successful steps contribute to wheel rotation.
  function step(dt, forward, turn, brake) {
    const accel = forward * speed < 0 ? 13 : forward < 0 ? 4.1 : 6.25;
    speed += forward * accel * dt;
    vehicle.stop.emissiveIntensity = brake || forward * speed < 0 ? 2.84 : 0.211;
    const loss = (brake ? 21 : !forward ? 2.72 : 0.205) + abs(speed) * 0.137;
    speed = clamp(sign(speed) * max(0, abs(speed) - loss * dt), -6, 19.4);
    steering += (turn * 0.558 - steering) * (1 - exp(-7.43 * dt));
    const travel = speed * dt;
    if (!travel) {
      for (const wheel of vehicle.steer) wheel.rotation.y = steering;
      return false;
    }
    const count = max(1, ceil(abs(travel) / 0.157)),
      ds = travel / count;
    const delta = (ds * tan(steering)) / (2.855 + abs(speed) * 0.151);
    let completed = 0,
      impact = false;
    for (; completed < count; completed++) {
      const angle = yaw + delta,
        s = sin(angle),
        c = cos(angle);
      const x = park.x + s * ds,
        z = park.z + c * ds;
      if (!canDrive(x, z, s, c)) {
        impact = abs(speed) > 0.84;
        speed = 0;
        break;
      }
      park.x = x;
      park.z = z;
      yaw = angle;
    }
    for (const wheel of vehicle.wheels) wheel.rotation.x += (completed * ds) / 0.402;
    align();
    return impact;
  }
  reset();
  return {
    park,
    step,
    reset,
    stop,
    onCar,
    carSpot,
    get yaw() {
      return yaw;
    },
    get speed() {
      return speed;
    },
    get steering() {
      return steering;
    }
  };
}
