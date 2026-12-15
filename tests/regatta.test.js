import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { courses } from '../src/flight/gates.js';
import { pads } from '../src/flight/quad.js';
import { regatta } from '../src/world/regatta.js';
import { height, waterY } from '../src/world/height.js';

const { points, spawn } = courses[0];

test('Floating regatta stations preserve the entire lake course and free-flight approach', () => {
  const scene = new T.Scene();
  const { solid } = regatta(scene, points);
  const path = [spawn, ...points].map(([x, , z]) => new T.Vector3(x, 0, z));
  const [, padX, padZ] = pads[1],
    pad = new T.Vector3(padX, 0, padZ);
  const segments = path.slice(1).map((q, i) => new T.Line3(path[i], q));
  scene.updateMatrixWorld();
  const p = new T.Vector3(),
    q = new T.Vector3(),
    transform = new T.Matrix4();
  scene.traverse((node) => {
    if (!node.isMesh) return;
    const position = node.geometry.attributes.position;
    for (let n = 0; n < (node.count ?? 1); n++) {
      transform.identity();
      if (node.isInstancedMesh) node.getMatrixAt(n, transform);
      transform.premultiply(node.matrixWorld);
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(transform);
        p.y = 0;
        assert.ok(height(p.x, p.z) < waterY - 16);
        assert.ok(p.distanceTo(pad) > 14);
        for (const line of segments) assert.ok(p.distanceTo(line.closestPointToPoint(p, true, q)) > 14);
      }
    }
  });
  for (const line of segments) {
    const side = line
      .delta(q)
      .cross(new T.Vector3(0, 1, 0))
      .normalize();
    for (let j = 0; j <= 50; j++)
      for (const dx of [-14, -10, 0, 10, 14]) {
        line.at(j / 50, p).addScaledVector(side, dx);
        for (let y = 0; y <= 10; y += 0.5) assert.ok(!solid(p.x, waterY + y, p.z));
      }
  }
  assert.ok(solid(-813, waterY + 2, -519));
  assert.ok(solid(-767, waterY + 0.76, -529));
  assert.ok(!solid(-813, waterY + 11, -514));
});

test('Regatta generation repeats exactly, hides fine hardware, and drops distant draws', () => {
  const scene = new T.Scene(),
    copy = new T.Scene();
  const district = regatta(scene, points);
  regatta(copy, points);
  const buffers = (s) => {
    const data = [];
    s.traverse((node) => {
      if (node.isInstancedMesh) data.push(node.instanceMatrix.array, node.instanceColor.array);
      else if (node.isMesh)
        data.push(node.geometry.attributes.position.array, node.geometry.attributes.color.array);
    });
    return data;
  };
  assert.deepEqual(buffers(scene), buffers(copy));
  const count = (position) => {
    district.update(new T.Vector3(...position));
    let calls = 0,
      triangles = 0;
    scene.traverseVisible((node) => {
      if (!node.isMesh) return;
      calls++;
      triangles +=
        ((node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3) *
        (node.count ?? 1);
    });
    return { calls, triangles };
  };
  const near = count(spawn),
    far = count([-1150, -152, -715]);
  assert.ok(near.calls < 6 && near.triangles < 20000);
  assert.ok(near.calls > far.calls && far.calls > 0 && near.triangles > far.triangles);
  assert.deepEqual(count([844, 169, 128]), { calls: 0, triangles: 0 });
});
