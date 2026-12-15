import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { harbor, harborCourse, harborPad } from '../src/world/harbor.js';
import { height, waterY } from '../src/world/height.js';

test('Harbor keeps deterministic instance buffers with a separate culling range for hardware', () => {
  const scene = new T.Scene(),
    replica = new T.Scene();
  const district = harbor(scene, height);
  harbor(replica, height);
  const totals = (position) => {
    district.update(new T.Vector3(...position));
    let triangles = 0,
      calls = 0;
    scene.traverseVisible((node) => {
      if (!node.isMesh) return;
      calls++;
      assert.ok(node.isInstancedMesh);
      const other = replica.getObjectByName(node.name);
      assert.deepEqual(node.instanceMatrix.array, other.instanceMatrix.array);
      assert.deepEqual(node.instanceColor.array, other.instanceColor.array);
      assert.ok(node.instanceMatrix.array.every(Number.isFinite));
      assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));
      triangles += (node.geometry.index.count / 3) * node.count;
    });
    return { triangles, calls };
  };
  const near = totals([-444, -145, -614]);
  const mid = totals([-851, -136, -582]);
  assert.ok(near.calls <= 9 && near.triangles > mid.triangles && near.triangles < 100000);
  assert.ok(mid.calls <= 4 && mid.triangles > 5000 && mid.triangles < 24000);
  assert.deepEqual(totals([1410, 180, -250]), { triangles: 0, calls: 0 });
});

test('Two timber sheds block their supports, roofs and deck edges but leave navigable water', () => {
  const { solid } = harbor(new T.Scene(), height);
  const at = (x, y, z) => solid(x - 400, waterY + y, z - 626);
  for (const [x, y, z] of [
    [-57, 4, 7.6],
    [-57, 4, 7.18],
    [-57, 1.3, 6.24],
    [-57, 8.7, 0],
    [-57, 11.855, 0],
    [82 - 7.6, 4, 2],
    [82, 8.7, 2],
    [82, 11.855, 2],
    [-78, 4, 11.4],
    [-49, 3, 21],
    [-63, 0.35, -15.36],
    [-98, 0.19, -9],
    [47, 2, 10]
  ])
    assert.ok(at(x, y, z), JSON.stringify([x, y, z]));
  assert.ok(!at(-57, 4, 7.12));
  assert.ok(!at(-57, 4, 0));
  assert.ok(!at(82, 4, 2));
  assert.ok(!at(-78, 18.2, 11.4));
  assert.ok(!solid(-790, -142, -514));
});

test('The 16-gate harbor run has usable clearance through both slips and a deep-water approach', () => {
  const { solid } = harbor(new T.Scene(), height);
  const { points, spawn, width, height: opening } = harborCourse;
  assert.equal(points.length, 16);
  const [, x, z, , heightAGL] = harborPad;
  assert.ok(waterY - height(x, z) > 6);
  assert.ok(!solid(x, waterY + heightAGL, z));
  const path = [spawn, ...points].map((p) => new T.Vector3(...p));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      right = new T.Vector3()
        .subVectors(b, a)
        .cross(new T.Vector3(0, 1, 0))
        .normalize();
    const p = new T.Vector3();
    for (let j = 0; j <= 100; j++)
      for (const offset of [-width / 2, -1.9, 0, 1.9, width / 2]) {
        p.lerpVectors(a, b, j / 100).addScaledVector(right, offset);
        assert.ok(waterY - height(p.x, p.z) > 6);
        assert.ok(p.y - opening / 2 > waterY + 0.4);
        for (let k = -4; k <= 4; k++)
          assert.ok(!solid(p.x, p.y + (k * opening) / 8, p.z), 'Clearance at gate ' + i);
      }
  }
});
