import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { height, avoid, waterY } from '../src/world/height.js';
import { outcrops } from '../src/world/outcrops.js';
import { courses } from '../src/flight/gates.js';

function landscape() {
  const scene = new T.Scene();
  const rocks = outcrops(scene, height, {});
  return { ...rocks, meshes: scene.children[0].children };
}

const { meshes, solid, update } = landscape();

test('Rock seams are deterministic, rest below the surface and avoid the road and settlements', () => {
  const again = landscape().meshes;
  assert.equal(again.length, meshes.length);
  const matrix = new T.Matrix4();
  let count = 0,
    outer = 0,
    belowDome = 0;
  for (const [i, mesh] of meshes.entries()) {
    assert.equal(mesh.geometry, meshes[0].geometry);
    assert.equal(mesh.material, meshes[0].material);
    assert.deepEqual(mesh.instanceMatrix.array, again[i].instanceMatrix.array);
    assert.deepEqual(mesh.instanceColor.array, again[i].instanceColor.array);
    for (let j = 0; j < mesh.instanceMatrix.count; j++) {
      mesh.getMatrixAt(j, matrix);
      const e = matrix.elements,
        x = e[12],
        y = e[13],
        z = e[14];
      assert.ok(!avoid(x, z, 2));
      assert.ok(!(x > 400 && x < 1050 && z > -400 && z < 250));
      const h = height(x, z);
      assert.ok(y < h && h > waterY);
      if (Math.hypot(x - 204, z + 1915) < 35) belowDome++;
      if (Math.hypot(x, z) > 8500) outer++;
      count++;
    }
  }
  assert.ok(count > 8000 && belowDome > 15 && outer > 100);
});

test('Culling limits the number of rock draws and hides detail outside the valley', () => {
  for (const [x, y, z] of [
    [0, 3, 0],
    [204, 373, -1915],
    [132, 450, -2150],
    [-1267, -105, -970],
    [-741, -142, -600],
    [3453, 545, -5613]
  ]) {
    update(new T.Vector3(x, y, z));
    const visible = meshes.filter((m) => m.visible);
    const triangles = visible.reduce(
      (sum, m) => sum + (m.geometry.attributes.position.count * m.count) / 3,
      0
    );
    assert.ok(visible.length > 0 && visible.length <= 24);
    assert.ok(triangles < 90000);
  }
  update(new T.Vector3(0, 23000, 0));
  assert.ok(meshes.every((m) => !m.visible));
});

test('The collision hull survives visual culling and allows prop clearance at tilted rock faces', () => {
  update(new T.Vector3(0, 23000, 0));
  const mat = new T.Matrix4(),
    point = new T.Vector3(),
    normal = new T.Vector3();
  const transform = new T.Matrix3();
  for (const mesh of meshes.filter((_, i) => i % 17 === 0)) {
    const { position, normal: faceNormals } = mesh.geometry.attributes;
    mesh.getMatrixAt(0, mat);
    point.setFromMatrixPosition(mat);
    assert.ok(solid(point.x, point.y, point.z));
    transform.getNormalMatrix(mat);
    for (let i = 0; i < position.count; i += 3) {
      point.fromBufferAttribute(position, i).applyMatrix4(mat);
      normal.fromBufferAttribute(faceNormals, i).applyNormalMatrix(transform);
      point.addScaledVector(normal, 0.17);
      assert.ok(solid(point.x, point.y, point.z));
    }
  }
});

test('Race approaches and the full gate centerlines remain clear of outcrops', () => {
  const point = new T.Vector3();
  for (const course of courses) {
    const from = new T.Vector3().fromArray(course.spawn);
    for (const gate of course.points) {
      const to = new T.Vector3(...gate);
      const steps = Math.ceil(from.distanceTo(to) * 2);
      for (let i = 0; i <= steps; i++) {
        point.lerpVectors(from, to, i / steps);
        assert.equal(solid(point.x, point.y, point.z), false);
      }
      from.copy(to);
    }
  }
});
