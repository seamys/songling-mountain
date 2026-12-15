import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { surfaceSampler } from '../src/world/surface.js';
import { millCourse, millPad, millX, millY, millZ } from '../src/world/yard-plan.js';
import { sawmill } from '../src/world/sawmill.js';
import { canopy } from '../src/world/canopy.js';
import { height } from '../src/world/height.js';
import { createCollision } from '../src/player/collision.js';
import { quad } from '../src/flight/quad.js';
import { createCourse, courses } from '../src/flight/gates.js';

test('Ground sampler follows jittered triangle edges and the diagonal used by terrain tiles', () => {
  const points = new T.Float32BufferAttribute(
    [0, -1, 0, 1, 8, 0, 2, -4, 0, 0, 1, 1, 0.86, 12, 1.14, 2, 0, 1, 0, 4, 2, 1, -2, 2, 2, 7, 2],
    3
  );
  const sample = surfaceSampler(points, [0, 1, 2]);
  for (const i of [0, 1, 3, 4])
    for (const abc of [
      [i, i + 1, i + 3],
      [i + 4, i + 1, i + 3]
    ]) {
      const [a, b, c] = abc.map((k) => new T.Vector3().fromBufferAttribute(points, k));
      for (let u = 0; u <= 10; u++)
        for (let v = 0; v <= 10 - u; v++) {
          const p = a
            .clone()
            .multiplyScalar(u * 0.1)
            .addScaledVector(b, v * 0.1)
            .addScaledVector(c, (10 - u - v) * 0.1);
          assert.ok(Math.abs(sample(p.x, p.z) - p.y) < 1e-5);
        }
    }
});

test('Sawmill leaves an uninterrupted banked route through sheds, cranes and chimneys', () => {
  const scene = new T.Scene(),
    mill = sawmill(scene, height);
  const route = new T.CatmullRomCurve3(
    [millCourse.spawn, ...millCourse.points].map((p) => new T.Vector3(...p))
  );
  const flight = new T.Vector3(),
    side = new T.Vector3();
  for (let i = 0; i <= 1300; i++) {
    route.getPoint(i / 1300, flight);
    route.getTangent(i / 1300, side);
    side.set(side.z, 0, -side.x).normalize();
    for (const d of [-2.42, 0, 2.42]) {
      const x = flight.x + d * side.x,
        z = flight.z + d * side.z;
      assert.ok(height(x, z) < flight.y - 2.5);
      for (const h of [-2.15, 0, 2.15])
        assert.ok(!mill.solid(x, flight.y + h, z), 'Blocked at ' + [i, x, flight.y + h, z]);
    }
  }
  const [, x, z, , h] = millPad;
  assert.equal(mill.solid(x, height(x, z) + h, z), false);
  const course = createCourse(scene);
  course.reset(courses.indexOf(millCourse));
  for (const gate of scene.getObjectByName('山谷穿门赛').children) {
    for (const p of gate.children.slice(0, 2)) {
      const points = p.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        const v = new T.Vector3()
          .fromBufferAttribute(points, i)
          .applyQuaternion(gate.quaternion)
          .add(gate.position);
        assert.ok(!mill.solid(v.x, v.y, v.z), 'Frame conflict at ' + gate.name);
      }
    }
  }
  course.dispose();
});
test('Yard detail culls independently of collisions and a drone can hit the boiler stack', () => {
  const scene = new T.Scene();
  const mill = sawmill(scene, height);
  function stats(x) {
    mill.update(new T.Vector3(x, millY, millZ));
    let draws = 0,
      triangles = 0;
    scene.traverseVisible((m) => {
      if (m.isMesh) {
        draws++;
        triangles +=
          ((m.geometry.index?.count ?? m.geometry.attributes.position.count) * (m.count ?? 1)) / 3;
      }
    });
    return { draws, triangles };
  }
  const near = stats(millX),
    far = stats(millX + 500);
  assert.ok(near.draws <= 8 && near.triangles < 185000);
  assert.ok(far.draws < near.draws && far.triangles < near.triangles * 0.6);
  assert.equal(stats(millX + 2800).draws, 0);
  assert.equal(mill.solid(millX + 35, millY + 30, millZ + 23), true);
  for (const dx of [-59.13, -2.87]) {
    assert.ok(mill.solid(millX + dx, millY + 12.6, millZ - 22));
    assert.ok(!mill.solid(millX + dx, millY + 5, millZ - 22));
  }
  assert.ok(mill.solid(millX - 31, millY + 10.74, millZ - 11.21));
  const { obstacle } = createCollision({
    sample: height,
    forest: new T.Group(),
    doors: [],
    solidAt: mill.solid
  });
  assert.ok(obstacle(millX + 44, millZ + 36, 0.192));
  assert.ok(!obstacle(millX - 31, millZ - 22, 0.192));
  const drone = quad(height, () => [], new T.Object3D(), mill.solid);
  drone.reset(0, [millX + 35, millY + 30, millZ + 23, 0]);
  assert.equal(drone.step(0.01, { roll: 0, pitch: 0, yaw: 0, throttle: 0.5 }, true), '碰到障碍物');
});

test('Near canopy uses a bounded pool and follows the same trunk after revisiting a tile', () => {
  const scene = new T.Scene(),
    forest = new T.Group(),
    tex = new T.Texture();
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial(), 1);
  mesh.name = '林缘松冠';
  mesh.setMatrixAt(0, new T.Matrix4().makeScale(6, 12, 6).setPosition(42, 0, -16));
  forest.add(mesh);
  const layer = canopy(scene, forest, () => 0, { bough: tex, conifers: tex });
  const near = new T.Vector3(40, 2, -5);
  layer.update(near);
  const trees = scene.getObjectByName('近景针叶林');
  const data = () =>
    trees.children.map((c) => Array.from(c.instanceMatrix.array.slice(0, 16 * c.count)));
  const initial = data();
  assert.deepEqual(
    initial.map((d) => d.length),
    [16, 16, 16]
  );
  assert.ok(layer.solid(42, 2, -16));
  assert.ok(!layer.solid(42, 30, -16));
  layer.update(new T.Vector3(2234, 50, 0));
  assert.equal(trees.visible, false);
  layer.update(near);
  assert.deepEqual(data(), initial);
});
