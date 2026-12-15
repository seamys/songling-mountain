import { roadMap } from '../world/land.js';
import { floorPlan } from '../ui/plan.js';
import { driveway } from './driving.js';
import { busy, interactionLabel } from './interaction.js';

const { PI, min, max, hypot, abs } = Math;
const $ = (id) => document.getElementById(id);
export const stops = {
  porch: [-5.218, 11.854, PI],
  hall: [-4.75, 9.08, PI + 0.199],
  fire: [-11.1, 1.727, PI + 0.568],
  food: [-6.82, 0.72, PI],
  cook: [-9.73, 3.54, -0.86],
  office: [-0.437, 1.311, PI - 0.141],
  books: [-22.762, 0.146, PI + 0.32],
  bed: [-21.5, 9.35, -PI / 2],
  bath: [-22.23, 6.753, -PI / 2],
  deck: [-7.92, -4.967, -0.13],
  car: [-7.86, 15.04, -1.1]
};
export function placeName(mode, x, z) {
  if (mode === 'drive') return '山路驾驶';
  if (x < -28 || x > 4 || z > 21 || z < -6) return hypot(x, z) > 140 ? '山谷' : '松林';
  if (z < -3.01 || (x > 2.36 && z < 6)) return '观景露台';
  if (x < -18.36) return z < 5.17 ? '藏书室' : z > 7.8 ? '主卧' : x < -23.54 ? '卫浴' : '衣帽间';
  if (x < -14.45 && z < 5.25) return '玻璃连廊';
  if (z >= 6.28) {
    if (x < -16.05) return '西侧廊';
    if (x < -7.19) return z > 12.053 ? '车道' : '车库';
    if (z > 10.51) return '门廊';
    if (z > 8.06 && x > -3.37) return x < -1 ? '洗衣房' : '客卫';
    return '玄关';
  }
  if (x > -2.36 && z < 5.82) return '工作室';
  if (z > 2.77) return x < -8.12 ? '厨房' : '门厅';
  return x < -8.41 ? '壁炉客厅' : '窗边餐桌';
}

const buildings = [
  [-26.24, -3.1, 7.91, 15.22],
  [-18.33, -1.09, 3.94, 6.17],
  [-14.45, -3.07, 10.14, 9.45],
  [-16, 6.11, 9, 6],
  [-7, 6, 9.4, 4.55],
  [-2.32, -1.08, 4.7, 7.08]
];

export function createPlayerHud(go) {
  const plan = $('plan'),
    place = $('place'),
    hint = $('hint'),
    call = $('act'),
    speedo = $('speed'),
    notice = $('note');
  const updateMap = floorPlan(plan, go);
  const mileage = $('mileage'),
    verb = $('verb'),
    key = call.querySelector('b'),
    brake = $('brake');
  let tipTime = 0,
    lastLabel,
    lastName,
    lastMode,
    lastSpeed,
    lastMileage;
  function toast(t) {
    notice.innerText = t;
    notice.hidden = false;
    tipTime = 1.86;
  }
  function tick(dt) {
    if (tipTime > 0) {
      tipTime -= dt;
      if (tipTime <= 0) notice.hidden = true;
    }
  }
  const route = $('roadHud'),
    road = $('roadMap').getContext('2d');
  let mapTick = -1,
    lastX,
    lastZ,
    lastYaw,
    lastVelocity;
  function drawRoute(clock, { park, speed: vel, yaw: carYaw }) {
    if (clock - mapTick < 0.072) return;
    if (park.x === lastX && park.z === lastZ && carYaw === lastYaw && vel === lastVelocity) return;
    lastX = park.x;
    lastZ = park.z;
    lastYaw = carYaw;
    lastVelocity = vel;
    mapTick = clock;
    const atHome = hypot(park.x - driveway.x, park.z - driveway.z);
    const distance =
      atHome < 7
        ? '别墅车道'
        : '距家 ' + (atHome < 1000 ? Math.round(atHome) + ' m' : (atHome / 1000).toFixed(1) + ' km');
    if (distance !== lastMileage) {
      mileage.textContent = distance;
      lastMileage = distance;
    }
    const g = road,
      S = 3.25 - min(1.65, abs(vel) * 0.092);
    g.resetTransform();
    g.clearRect(0, 0, 340, 340);
    g.fillStyle = '#122921db';
    g.fillRect(0, 0, 340, 340);
    g.save();
    g.translate(170, 194);
    g.scale(S, S);
    g.rotate(carYaw + PI);
    g.translate(-park.x, -park.z);
    const R = 260 / S,
      xx = park.x,
      zz = park.z;
    g.beginPath();
    g.strokeStyle = '#9db6a22b';
    g.lineWidth = 0.42;
    for (let x = Math.floor((xx - R) / 20) * 20; x < xx + R; x += 20) {
      g.moveTo(x, zz - R);
      g.lineTo(x, zz + R);
    }
    for (let z = Math.floor((zz - R) / 20) * 20; z < zz + R; z += 20) {
      g.moveTo(xx - R, z);
      g.lineTo(xx + R, z);
    }
    g.stroke();
    g.fillStyle = '#afae8c69';
    for (const q of buildings) g.fillRect(...q);
    g.beginPath();
    let drawing = false;
    for (const p of roadMap) {
      if (abs(p.x - xx) > R || abs(p.z - zz) > R) {
        drawing = false;
        continue;
      }
      if (!drawing) {
        drawing = true;
        g.moveTo(p.x, p.z);
      } else g.lineTo(p.x, p.z);
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = 7.3;
    g.strokeStyle = '#d9c29250';
    g.stroke();
    g.lineWidth = 3.09;
    g.strokeStyle = '#f6dfae';
    g.stroke();
    g.restore();
    g.save();
    g.translate(170, 194);
    g.rotate(carYaw + PI);
    let dx = -11 - xx,
      dz = 3.55 - zz,
      r = min(S, 116 / max(1, hypot(dx, dz)));
    g.translate(dx * r, dz * r);
    g.rotate(-carYaw - PI);
    g.fillStyle = '#f8edcc';
    g.beginPath();
    g.moveTo(-13, 0);
    g.lineTo(0, -13);
    g.lineTo(13, 0);
    g.lineTo(9, 0);
    g.lineTo(9, 10);
    g.lineTo(-9, 10);
    g.lineTo(-9, 0);
    g.fill();
    g.fillStyle = '#3a4b3c';
    g.fillRect(-3, 1, 6, 9);
    g.restore();
    g.beginPath();
    g.moveTo(170, 170);
    g.lineTo(186, 209);
    g.lineTo(170, 202);
    g.lineTo(154, 209);
    g.closePath();
    g.lineWidth = 4;
    g.strokeStyle = '#fff2d6';
    g.stroke();
    g.fillStyle = '#e47140';
    g.fill();
  }
  function update(clock, mode, player, driving, direction, choice, restSeat) {
    const drive = mode === 'drive',
      waiting = busy(mode),
      park = driving.park;
    const { x, z } = drive ? park : player;
    const name = placeName(mode, x, z);
    const moving = drive && abs(driving.speed) > 0.56;
    const title = moving ? '按住刹车' : interactionLabel(mode, restSeat, choice);
    if (title !== lastLabel || name !== lastName || mode !== lastMode) {
      lastLabel = title;
      lastName = name;
      lastMode = mode;
      place.innerText = name;
      verb.innerText = title;
      call.classList.toggle('ready', !!choice);
      call.hidden = !choice && !waiting;
      call.disabled = waiting;
      key.hidden = waiting;
      key.textContent = moving ? '空格' : 'E';
      call.classList.toggle('moving', moving);
      speedo.hidden = brake.hidden = route.hidden = !drive;
      const help = waiting
        ? '拖动环顾　R 复位'
        : drive
          ? 'W 前进　S 倒车　A / D 转向　R 复位'
          : restSeat
            ? '拖动环顾　E 起身'
            : 'WASD 移动　Shift 奔跑　鼠标拖动环顾';
      hint.innerText = help + '　F1 操作指南';
    }
    if (drive) {
      const speed = driving.speed;
      // Negative values include reverse at a rounded speed of zero.
      const kph = Math.round(abs(speed) * 3.6);
      const value = speed < -0.01 ? -1 - kph : kph;
      if (lastSpeed !== value) {
        speedo.innerText = (value < 0 ? 'R  ' : '') + kph + ' km/h';
        lastSpeed = value;
      }
      drawRoute(clock, driving);
    }
    if (!plan.hidden) updateMap(x, z, direction, park.x, park.z, name);
  }
  return { plan, call, notice, toast, tick, update };
}
