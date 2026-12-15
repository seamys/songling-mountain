import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { undergrowth } from '../src/world/undergrowth.js';
import { height, roadMap } from '../src/world/height.js';

function build(sample) {
  const scene = new Scene();
  const update = undergrowth(scene, sample);
  return { meshes: scene.children, update };
}

test('undergrowth rebuilds identically, uses two static batches and disappears in distant views', () => {
  const slope = (x, z) => 0.07 * x + 0.23 * z;
  const { meshes, update } = build(slope);
  const repeat = build(slope).meshes;
  assert.equal(meshes.length, 2);
  let triangles = 0;
  for (const [i, mesh] of meshes.entries()) {
    const { geometry } = mesh;
    triangles += geometry.index.count / 3;
    assert.equal(mesh.castShadow, false);
    assert.equal(mesh.material, meshes[0].material);
    for (const key of ['position', 'color', 'normal']) {
      assert.deepEqual(geometry.attributes[key].array, repeat[i].geometry.attributes[key].array);
    }
    assert.deepEqual(geometry.index.array, repeat[i].geometry.index.array);
  }
  assert.ok(triangles > 0 && triangles < 40000);
  for (const p of [
    [10.85, 7.71, -27.4],
    [-17.6, 4.5, 24],
    [0, 120, 0],
    [-12, 0, 0]
  ]) {
    update(new Vector3(...p));
    assert.ok(meshes.every((mesh) => mesh.visible === p[1] < 100));
  }
});

test('fern roots reach terrain and all fallen leaves clear the drive and entrance paving', () => {
  const { meshes } = build(height);
  const road = roadMap.slice(0, 16);
  for (const mesh of meshes) {
    const p = mesh.geometry.attributes.position;
    let roots = 0,
      litter = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        above = p.getY(i) - height(x, z);
      assert.ok(above >= -0.014 && above < 0.65);
      if (above < 0) roots++;
      if (above > 0 && above < 0.018) litter++;
      if (z < 0) continue;
      assert.ok(x > -3.5 || x < -15);
      assert.ok(z > 14.3 || x < -18.5 || x > -3.5);
      for (let j = 1; j < road.length; j++) {
        const a = road[j - 1],
          b = road[j],
          u = b.x - a.x,
          v = b.z - a.z;
        const t = Math.min(1, Math.max(0, ((x - a.x) * u + (z - a.z) * v) / (u * u + v * v)));
        const dx = x - a.x - u * t,
          dz = z - a.z - v * t;
        assert.ok(dx * dx + dz * dz > 4 * 4);
      }
    }
    assert.ok(roots > 0 && litter > 1000);
  }
});
