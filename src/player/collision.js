import { Matrix4 } from 'three';
import { walls, furniture, floorLevel } from '../villa/house.js';
import { clamp, basin, waterY } from '../world/land.js';

const { abs, floor } = Math;
const EMPTY = Object.freeze([]);
export const WALK_RADIUS = 0.192;
export const DRIVE_RADIUS = 0.949;

export function hit(box, x, z, r = 0) {
  return x >= box[0] - r && x <= box[1] + r && z >= box[2] - r && z <= box[3] + r;
}
export function hitsAny(boxes, x, z, r) {
  for (let i = 0; i < boxes.length; i++) if (hit(boxes[i], x, z, r)) return true;
  return false;
}

// Expand once on insertion so a moving point only needs its own cell.
// 10 km in either direction fits well inside the 10,000-cell stride.
function spatialIndex(width) {
  const cells = new Map();
  function add(item, x0, x1, z0, z1) {
    for (let i = floor(x0 / width); i <= floor(x1 / width); i++) {
      for (let j = floor(z0 / width); j <= floor(z1 / width); j++) {
        const key = i * 10000 + j;
        const cell = cells.get(key);
        if (cell) cell.push(item);
        else cells.set(key, [item]);
      }
    }
  }
  function at(x, z) {
    return cells.get(floor(x / width) * 10000 + floor(z / width)) ?? EMPTY;
  }
  return { add, at };
}

function indexHouse(items, doors = false) {
  const index = spatialIndex(2);
  for (const item of items) {
    const [x0, x1, z0, z1] = doors ? item.bounds : item;
    index.add(item, x0 - DRIVE_RADIUS, x1 + DRIVE_RADIUS, z0 - DRIVE_RADIUS, z1 + DRIVE_RADIUS);
  }
  return index.at;
}
const wallsAt = indexHouse(walls);
const furnitureAt = indexHouse(furniture);

function indexTrees(forest, barriers) {
  const index = spatialIndex(8);
  for (const b of barriers) index.add(b, b[0] - 2, b[1] + 2, b[2] - 2, b[3] + 2);
  const m = new Matrix4();
  for (const mesh of forest.children) {
    if (mesh.name !== '老松与枝杈' || !mesh.isInstancedMesh) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      const a = m.elements,
        x = a[12],
        z = a[14],
        r = clamp(a[5] * 0.013, 0.086, 0.278);
      // The drone also checks the top of each trunk.
      const box = [x - r, x + r, z - r, z + r, a[13] + abs(a[5])];
      index.add(box, x - 4, x + 4, z - 4, z + 4);
    }
  }
  return index.at;
}

export function wallAt(x, z, r) {
  return hitsAny(wallsAt(x, z), x, z, r);
}

export function createCollision({ sample, forest, doors, solidAt, barriers = [] }) {
  const nearTrees = indexTrees(forest, barriers);
  const doorsAt = indexHouse(doors, true);
  const ground = (x, z) => floorLevel(x, z, sample);

  // Door bounds never move. Read their opening fraction at query time.
  function blockedAt(x, z, wallRadius, doorRadius, threshold) {
    if (wallAt(x, z, wallRadius)) return true;
    const list = doorsAt(x, z);
    for (let i = 0; i < list.length; i++) {
      const door = list[i];
      if (door.t < threshold && hit(door.bounds, x, z, doorRadius)) return true;
    }
    return false;
  }
  function obstacle(x, z, r) {
    if (x * x + z * z > 9900 * 9900 || (basin(x, z) < 1.041 && sample(x, z) < waterY + 0.03))
      return true;
    if (x > -33 && x < 8 && z > -10 && z < 17) {
      if (blockedAt(x, z, r, r, 0.94) || hitsAny(furnitureAt(x, z), x, z, r)) return true;
    }
    if (solidAt && x * x + z * z > 115 * 115) {
      // Landmark colliders already include a drone-sized margin. Probe the
      // footprint for larger vehicles as well as the center of the body.
      const y = sample(x, z) + 0.75;
      if (solidAt(x, y, z)) return true;
      if (
        r > 0.25 &&
        (solidAt(x + r, y, z) || solidAt(x - r, y, z) || solidAt(x, y, z + r) || solidAt(x, y, z - r))
      )
        return true;
    }
    return hitsAny(nearTrees(x, z), x, z, r);
  }
  return { ground, obstacle, nearTrees, blockedAt };
}

// Resolve axes separately to slide alongside furniture and door frames.
// Re-evaluate the step height after moving on X, including on the suite ramp.
export function walkStep(player, dx, dz, ground, walkable) {
  const { x, z } = player;
  if (dx && walkable(x + dx, z) && abs(ground(x + dx, z) - ground(x, z)) < 0.356) player.x += dx;
  if (dz && walkable(player.x, z + dz) && abs(ground(player.x, z + dz) - ground(player.x, z)) < 0.356)
    player.z += dz;
}
