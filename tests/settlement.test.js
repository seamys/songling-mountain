import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { summit } from '../src/world/summit.js';
import { height } from '../src/world/height.js';
import { settlement } from '../src/world/settlement.js';

test('Fixed seeds reproduce the village and observatory and camera distance controls both detail batches', () => {
  const scene = new T.Scene(),
    copy = new T.Scene();
  const plots = summit(scene, height);
  assert.equal(plots.length, 22);
  assert.deepEqual(plots, summit(copy, height));
  assert.ok(Math.abs(plots[0][0] + 1358.985435) < 0.00001);
  scene.updateMatrixWorld();
  const details = scene.children.filter((o) => o.isLOD);
  assert.equal(details.length, 2);
  for (const lod of details) {
    const mesh = lod.levels[0].object;
    assert.ok(mesh.isInstancedMesh && mesh.count > 0 && mesh.count < 3200);
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    assert.deepEqual(mesh.instanceMatrix.array, copy.getObjectByName(mesh.name).instanceMatrix.array);
  }
  for (const [eye, count] of [
    [[-1142, -28, -806], 1],
    [[239, 486, -2027], 1],
    [[0, 1.6, 5], 0]
  ]) {
    const camera = new T.PerspectiveCamera();
    camera.position.fromArray(eye);
    camera.updateMatrixWorld();
    for (const lod of details) lod.update(camera);
    assert.equal(details.filter((o) => o.levels[0].object.visible).length, count);
  }
  const village = scene.getObjectByName('谷地 · 松溪村');
  const mapped = village.children.filter((o) => o.material.map);
  assert.equal(mapped.length, 3);
  for (const mesh of mapped) {
    assert.ok(mesh.geometry.attributes.uv.array.every(Number.isFinite));
    assert.deepEqual(
      mesh.material.map.image.data,
      copy.getObjectByName(mesh.name).material.map.image.data
    );
  }
});

test('Porch posts and street-facing steps meet the terrain mesh at all 22 buildings', () => {
  const scene = new T.Scene();
  summit(scene, height);
  scene.updateMatrixWorld();
  const mesh = scene.getObjectByName('松溪村 · 屋脊与庭院');
  const { groundY } = settlement(scene, height);
  const m = new T.Matrix4(),
    scale = new T.Vector3(),
    p = new T.Vector3();
  let posts = 0,
    steps = 0;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.premultiply(mesh.matrixWorld);
    scale.setFromMatrixScale(m);
    const post = Math.abs(scale.x - 0.39) < 0.001 && Math.abs(scale.z - 0.4) < 0.001;
    const step = Math.abs(scale.x - 2.67) < 0.001;
    if (!post && !step) continue;
    p.setFromMatrixPosition(m);
    assert.ok(p.y - scale.y / 2 <= groundY(p.x, p.z));
    if (post) posts++;
    if (step) steps++;
  }
  assert.equal(posts, 22 * 4);
  assert.ok(steps >= 22 * 2);
});
