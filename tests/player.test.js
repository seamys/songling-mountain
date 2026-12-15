import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene, Vector3, PerspectiveCamera } from 'three';
import { portals, walls, furniture } from '../src/villa/house.js';
import { createCollision, walkStep, WALK_RADIUS, DRIVE_RADIUS, hit } from '../src/player/collision.js';
import {
  createTargeting,
  canToggleDoor,
  stepDoors,
  seatView,
  planApproach,
  interactionLabel
} from '../src/player/interaction.js';
import { createDriving, driveway } from '../src/player/driving.js';
import { cameraClearance, createChaseCamera } from '../src/player/chase-camera.js';
import { stops, placeName } from '../src/player/hud.js';

const flat = () => -0.46;
function setup() {
  const doors = portals(new Scene());
  const collision = createCollision({ sample: flat, forest: { children: [] }, doors });
  const car = mockCar();
  const driving = createDriving(car, new Object3D(), flat, collision);
  const target = createTargeting(doors, collision.blockedAt, driving.onCar);
  const walkable = (x, z) => !driving.onCar(x, z, WALK_RADIUS) && !collision.obstacle(x, z, WALK_RADIUS);
  return { doors, collision, driving, target, walkable };
}
function mockCar() {
  const wheels = Array.from({ length: 4 }, () => new Object3D());
  return { root: new Object3D(), stop: {}, wheels, steer: wheels.slice(0, 2) };
}
function close(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);
}

test('house collision index matches the wall, door and furniture bounds at cell edges', () => {
  const { doors, collision } = setup();
  for (const r of [WALK_RADIUS, DRIVE_RADIUS]) {
    for (let i = -108; i <= 16; i++)
      for (let j = -24; j <= 52; j++) {
        const x = i / 4,
          z = j / 4;
        const blocked =
          walls.some((box) => hit(box, x, z, r)) ||
          furniture.some((box) => hit(box, x, z, r)) ||
          doors.some((d) => d.t < 0.94 && hit(d.bounds, x, z, r));
        assert.equal(collision.obstacle(x, z, r), blocked);
      }
  }
});

test('pedestrian, chase camera and FPV share trunk bounds across negative coordinates', () => {
  const trunk = {
    name: '老松与枝杈',
    isInstancedMesh: true,
    count: 1,
    getMatrixAt(index, out) {
      out.makeScale(1, 10, 1).setPosition(-40.01, 3, 8.01);
    }
  };
  const { nearTrees, obstacle } = createCollision({
    sample: flat,
    forest: { children: [trunk] },
    doors: []
  });
  const tree = nearTrees(-39.99, 7.99)[0];
  assert.equal(tree, nearTrees(-40.01, 8.01)[0]);
  assert.equal(tree[4], 13);
  assert.equal(obstacle(-39.99, 7.99, WALK_RADIUS), true);
  assert.equal(obstacle(-39.5, 7.99, WALK_RADIUS), false);
  assert.equal(obstacle(-39.5, 7.99, DRIVE_RADIUS), true);
  assert.equal(obstacle(9901, 0, WALK_RADIUS), true);
});

test('a walking step slides against a wall and cannot step up a ledge', () => {
  const p = { x: 0, z: 0 };
  walkStep(p, 0.04, 0.03, flat, (x) => x === 0);
  assert.deepEqual(p, { x: 0, z: 0.03 });
  walkStep(
    p,
    0.04,
    0.03,
    (x, z) => (x > 0.02 ? 0.4 : 0),
    () => true
  );
  assert.deepEqual(p, { x: 0, z: 0.06 });
});

test('door progress affects line of sight and walking independently, closing checks occupancy', () => {
  const { doors, collision, target, driving } = setup();
  const [x, z] = stops.porch,
    player = { x, z, y: collision.ground(x, z) };
  const first = target('walk', player, null);
  assert.equal(first.title, '打开入户门');
  assert.equal(first, target('walk', player, null));
  const { door } = first;
  assert.ok(collision.obstacle(door.x, door.z, WALK_RADIUS));
  door.open = true;
  assert.equal(target('walk', player, null).title, '关闭入户门');
  assert.ok(stepDoors(doors, 0.9 / 1.64));
  assert.equal(collision.blockedAt(door.x, door.z, 0.082, 0.083, 0.881), false);
  assert.ok(collision.obstacle(door.x, door.z, WALK_RADIUS));
  assert.ok(stepDoors(doors, 0.1));
  assert.equal(stepDoors(doors, 0.1), false);
  assert.equal(collision.obstacle(door.x, door.z, WALK_RADIUS), false);
  assert.equal(canToggleDoor(door, door, driving.park), false);
  assert.equal(canToggleDoor(door, player, driving.park), true);
  const garage = doors.find((d) => d.mode === 'lift');
  garage.open = true;
  assert.equal(canToggleDoor(garage, player, garage), false);
});

test('walk from each furnished stop to a reachable seated or lying pose without cutting through furniture', () => {
  const { target, collision, driving, walkable } = setup();
  const probe = new Vector3(0, 7, 0);
  for (const key of ['fire', 'office', 'bed', 'food', 'books', 'hall', 'deck']) {
    const [x, z] = stops[key];
    const player = { x, z, y: collision.ground(x, z) };
    const choice = target('walk', player, null);
    assert.equal(choice?.type, 'seat', key);
    const journey = planApproach(choice.seat, player, walkable, driving.carSpot);
    assert.ok(journey, key);
    assert.ok(Number.isFinite(seatView(choice.seat)));
    for (let s = 0; s < journey.total; s += 0.012) {
      journey.sampleAt(s, probe);
      assert.ok(walkable(probe.x, probe.z), key);
    }
    journey.sampleAt(journey.total, probe);
    assert.deepEqual([probe.x, probe.z], journey.mark.stand);
    assert.equal(probe.y, 7);
    assert.equal(target('approach', player, null), null);
    assert.equal(target('rest', player, choice.seat).type, 'rise');
    if (key === 'fire') {
      assert.equal(choice.seat[0], '炉边沙发');
      assert.ok(journey.total > 4); // must go around the sofa back
    }
    if (key === 'bed') {
      assert.equal(placeName('walk', x, z), '主卧');
      assert.equal(interactionLabel('settle', choice.seat, null), '正在躺下');
      assert.deepEqual(journey.mark.stand, [-22.355, 9.06]);
    }
  }
});

test('driver can board from the driveway, but a blocked door disallows boarding', () => {
  const { driving, target, walkable } = setup();
  const p = {
    x: driving.park.x + 2.07 * Math.cos(driving.yaw),
    y: flat(),
    z: driving.park.z - 2.07 * Math.sin(driving.yaw)
  };
  assert.equal(target('walk', p, null).type, 'car');
  assert.equal(target('drive', p, null).type, 'exit');
  const route = planApproach(null, p, walkable, driving.carSpot);
  assert.ok(route);
  close(route.mark.parkLevel, -0.012);
  assert.equal(driving.onCar(...route.mark.stand), false);
  const blocked = createDriving(mockCar(), new Object3D(), flat, { ground: flat, obstacle: () => true });
  assert.equal(blocked.carSpot(), null);
  assert.equal(planApproach(null, p, walkable, blocked.carSpot), null);
});

test('driving speed limits, brake lights, reverse and reset work independently of the renderer', () => {
  const car = mockCar();
  const drive = createDriving(car, new Object3D(), flat, { ground: flat, obstacle: () => false });
  for (let i = 0; i < 300; i++) drive.step(0.02, 1, 0, false);
  close(drive.speed, 19.4);
  for (let i = 0; i < 70; i++) drive.step(0.02, 0, 0, true);
  close(drive.speed, 0);
  assert.ok(car.stop.emissiveIntensity > 1);
  for (let i = 0; i < 150; i++) drive.step(0.02, -1, 0.5, false);
  close(drive.speed, -6);
  assert.notEqual(drive.yaw, driveway.yaw);
  drive.reset();
  close(drive.yaw, driveway.yaw);
  close(drive.park.x, driveway.x);
  close(drive.park.z, driveway.z);
  close(drive.speed, 0);
  close(drive.steering, 0);
  assert.deepEqual(car.root.position, drive.park);
});

test('vehicle substeps stop at a thin obstacle and rotate wheels only for travelled distance', () => {
  const car = mockCar();
  const along = (x, z) =>
    (x - driveway.x) * Math.sin(driveway.yaw) + (z - driveway.z) * Math.cos(driveway.yaw);
  const obstacle = (x, z) => Math.abs(along(x, z) - 41) < 0.09;
  const drive = createDriving(car, new Object3D(), flat, { ground: flat, obstacle });
  let impact = false;
  for (let i = 0; i < 100 && !impact; i++) impact = drive.step(0.083, 1, 0, false);
  assert.ok(impact);
  assert.equal(drive.speed, 0);
  const distance = along(drive.park.x, drive.park.z);
  assert.ok(distance > 39 && distance < 40);
  for (const wheel of car.wheels) close(wheel.rotation.x * 0.402, distance);
});

test('chase camera retracts for a closed doorway, returns gradually, and skips villa checks in the valley', () => {
  const { collision, doors } = setup();
  const door = doors.find((d) => d.name === '入户门');
  const p = new Vector3(door.x, 0, door.z - 0.45);
  const camera = new PerspectiveCamera(55, 1.6, 0.04, 100);
  const chase = createChaseCamera(camera, new Object3D(), flat, collision);
  const look = () => chase.render(0.016, 'walk', p, null, Math.PI, 0, 3, 1.21);
  assert.equal(look(), false);
  const closed = camera.position.z - p.z;
  assert.ok(closed < 0.45);
  door.set(1);
  look();
  const opening = camera.position.z - p.z;
  assert.ok(opening > closed && opening < 2);
  for (let i = 0; i < 80; i++) look();
  assert.ok(camera.position.z - p.z > 2.9);
  assert.equal(
    cameraClearance({ x: 100, z: 200 }, 0, 1, 1, 6.74, true, () => assert.fail('unneeded probe')),
    6.74
  );
});
