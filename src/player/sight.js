import * as T from 'three';
import { clamp, smooth } from '../world/land.js';

const { sin, cos, max, exp, atan2, PI } = Math;
const follow = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k;

// Keep the horizon level. Follow the animated skeleton during contacts, but
// filter the vertical acceleration of the walk cycle and the driver's head.
export function sight(camera, actor, car) {
  const eye = new T.Vector3(),
    target = new T.Vector3(),
    gaze = new T.Vector3();
  let offset = 0,
    pitch = 0,
    base = 0,
    basePitch = 0.14,
    delay = 0,
    modeWas = '',
    lens = 0;
  const clear = () => {
    pitch = offset = delay = 0;
    modeWas = '';
    lens = 0;
  };
  function drag(dx, dy, walking) {
    if (!walking) offset = clamp(offset - dx * 0.0047, -1.712, 1.712);
    pitch = clamp(pitch + dy * 0.00448, -1.48, 1.38);
    delay = 1.73;
  }
  function render(
    dt,
    { mode, player, human, yaw, heading, seatYaw, carYaw, amount, pace, phase, sleeping, F }
  ) {
    const drive = mode === 'drive',
      door = mode === 'boarding' || mode === 'alight',
      walk = mode === 'walk',
      near = mode === 'approach';
    let a,
      d = 0.125;
    if (walk || near) {
      a = near ? heading : yaw;
      const motion = smooth(0.01, 1.52, pace),
        sway = motion * 0.014 * sin(phase * 2 * PI);
      eye
        .set(
          0.095 * sin(a) + sway * cos(a),
          1.631 - 0.012 * motion * cos(phase * 4 * PI) - 0.025 * smooth(1.6, 4, pace),
          0.095 * cos(a) - sway * sin(a)
        )
        .add(player);
      if (near) d = 0.237;
    } else {
      const head = actor.B.head;
      eye
        .set(0, 0.041, 0.101)
        .applyQuaternion(head.quaternion)
        .add(head.position)
        .applyQuaternion(human.quaternion)
        .add(human.position);
      if (door || drive) {
        const k = drive ? 1 : smooth(0.56, 0.824, amount);
        eye.lerp(target.set(0.433, 1.484, 0.317).applyQuaternion(car.quaternion).add(car.position), k);
        a = carYaw + (drive ? 0 : F.head[1] * (1 - k));
        d = (drive ? 0 : (0.136 + F.head[0] * 0.565) * (1 - k)) + (0.155 + car.rotation.x) * k;
      } else {
        a = seatYaw + (sleeping ? F.chest[1] : 0);
        d = sleeping ? 0.17 + 0.66 * F.head[0] : 0.187 + F.head[0] * 0.44;
      }
    }
    if (modeWas !== mode) {
      if (!modeWas || walk) {
        base = a;
        basePitch = d;
      }
      if (
        (modeWas === 'walk' && near) ||
        (modeWas === 'rest' && mode === 'rise') ||
        (modeWas === 'drive' && door) ||
        (walk && modeWas)
      ) {
        pitch = offset = 0;
        delay = 0;
      }
      modeWas = mode;
    }
    delay -= dt;
    if ((drive || door || near) && delay < 0) {
      offset *= exp(-3.9 * dt);
      pitch *= exp(-3.9 * dt);
    }
    base = walk || drive ? a : follow(base, a, 1 - exp(-12.5 * dt));
    basePitch += (d - basePitch) * (1 - exp(-10 * dt));
    const look = base + offset,
      down = clamp(basePitch + pitch, -1.485, 1.483);
    gaze.set(sin(look) * cos(down), -sin(down), cos(look) * cos(down));
    camera.position.copy(eye);
    camera.lookAt(target.copy(eye).add(gaze));
    camera.fov = clamp((drive ? 74 : 71) + max(0, 1.28 - camera.aspect) * 26 + lens, 42, 99);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return look;
  }
  return {
    clear,
    drag,
    render,
    zoom: (delta) => {
      lens = clamp(lens + delta * 0.031, -26, 14);
    }
  };
}
