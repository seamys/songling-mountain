import { seats } from '../villa/house.js';
import { clamp } from '../world/land.js';
import { pathTo, seatRoute } from './route.js';
import { hit } from './collision.js';

const { abs, hypot, max, PI } = Math;
const transitions = {
  approach: '正在走近',
  settle: '正在落座',
  rise: '正在起身',
  boarding: '正在上车',
  alight: '正在下车'
};
export const busy = (mode) => Object.hasOwn(transitions, mode);
export function interactionLabel(mode, restSeat, choice) {
  if (choice) return choice.title;
  if (mode === 'settle' && restSeat?.[0] === '床') return '正在躺下';
  return transitions[mode] || '靠近物品互动';
}

const exit = { title: '下车', type: 'exit' },
  rise = { title: '起身', type: 'rise' },
  ride = { title: '上车驾驶', type: 'car' };
const sitting = seats.map((seat) => ({
  type: 'seat',
  seat,
  title: seat[0] === '床' ? '躺下休息' : '坐下 · ' + seat[0]
}));

export function stepDoors(doors, dt) {
  let moved = false;
  for (const door of doors) {
    const t = clamp(door.t + (door.open ? 1 : -1) * dt * 1.64);
    if (t !== door.t) {
      door.set(t);
      moved = true;
    }
  }
  return moved;
}

export function canToggleDoor(door, player, park) {
  if (!door.open) return true;
  if (hit(door.bounds, player.x, player.z, 0.204)) return false;
  return door.mode !== 'lift' || abs(park.x - door.x) >= 2.93 || abs(park.z - door.z) >= 2.46;
}

// Rank by fraction of interaction reach. Prebuild both door captions, so
// looking at a moving door never allocates a fresh action or rebuilds strings.
export function createTargeting(doors, blockedAt, onCar) {
  const portals = doors.map((door) => ({
    door,
    open: { type: 'door', door, title: '打开' + door.name },
    close: { type: 'door', door, title: '关闭' + door.name }
  }));
  function clearToSeat(x, z, seat, d) {
    for (let s = 0.018; s < d - 0.025; s += 0.052) {
      const u = x + ((seat[1] - x) * s) / d,
        v = z + ((seat[2] - z) * s) / d;
      if (blockedAt(u, v, 0.027, 0.027, 0.865)) return false;
    }
    return true;
  }
  return function targetAction(mode, player, restSeat) {
    if (busy(mode)) return null;
    if (mode === 'drive') return exit;
    if (restSeat) return rise;
    const { x, z } = player;
    let best = null,
      score = 1;
    for (const action of portals) {
      const door = action.door;
      const dx = x - door.x,
        dz = z - door.z;
      if (dx * dx + dz * dz >= door.reach * door.reach) continue;
      const ratio = hypot(dx, dz) / door.reach;
      if (ratio < score) {
        best = door.open ? action.close : action.open;
        score = ratio;
      }
    }
    for (const action of sitting) {
      const { seat } = action;
      const dx = x - seat[1],
        dz = z - seat[2];
      if (dx * dx + dz * dz >= seat[5] * seat[5] || abs(player.y - seat[3]) >= 1.07) continue;
      const d = hypot(dx, dz),
        ratio = d / seat[5];
      if (ratio < score && clearToSeat(x, z, seat, d)) {
        best = action;
        score = ratio;
      }
    }
    return score > 0.22 && onCar(x, z, 1.768) ? ride : best;
  };
}

export function seatView([name, , , , yaw]) {
  switch (name) {
    case '床':
      return -2.04;
    case '炉边沙发':
      return -1.01;
    case '餐椅':
      return yaw < 1 ? 2.59 : 0.58;
    case '窗边扶手椅':
      return 1.21;
    case '书桌椅':
      return -1.747;
    case '工作台木椅':
      return PI + 0.39;
    case '旋转扶手椅':
      return 2.605;
    case '山景长椅':
    case '露台椅':
      return 1.213;
    case '阅读椅':
      return PI - 0.634;
    default:
      return yaw + 2.41;
  }
}

export function planApproach(seat, player, walkable, carSpot) {
  const { x, z } = player;
  const mark = seat ? seatRoute(seat, x, z, walkable) : carSpot();
  if (!seat && mark) mark.path = pathTo(x, z, ...mark.stand, walkable);
  if (!mark?.path) return null;
  const { path } = mark;
  const at = new Float64Array(path.length);
  for (let i = 1; i < path.length; i++) {
    at[i] = at[i - 1] + hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  }
  const total = at[path.length - 1];
  // Each frame samples the desired heading ahead of the actual position.
  // Write both probes into caller-owned vectors without changing their height.
  function sampleAt(s, out) {
    if (s <= 0) {
      out.x = path[0][0];
      out.z = path[0][1];
      return;
    }
    if (s >= total) {
      out.x = mark.stand[0];
      out.z = mark.stand[1];
      return;
    }
    let j = 1;
    while (at[j] < s) j++;
    const t = clamp((s - at[j - 1]) / max(0.00001, at[j] - at[j - 1]));
    const a = path[j - 1],
      b = path[j];
    out.x = a[0] + (b[0] - a[0]) * t;
    out.z = a[1] + (b[1] - a[1]) * t;
  }
  return { seat, sampleAt, total, run: 0, speed: 0, pivot: 0, mark };
}
