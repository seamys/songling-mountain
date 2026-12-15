import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { road, height } from '../src/world/height.js';
import { roadside } from '../src/world/roadside.js';

function build() {
  const scene = new T.Scene();
  const update = roadside(scene, height);
  return { update, batches: scene.children[0].children };
}

test('roadside reuses local batches and culls small props away from the car', () => {
  const { update, batches } = build();
  assert.ok(batches.every((m) => m.isInstancedMesh));
  assert.ok(new Set(batches.map((m) => m.geometry)).size <= 5);
  const visible = () => batches.filter((m) => m.visible);
  assert.ok(visible().some((m) => m.name === '路肩碎石'));
  assert.ok(visible().length < batches.length * 0.1);
  assert.ok(!visible().some((m) => m.name === '路牌刻字'));
  const village = road.getPointAt(2250 / road.getLength());
  village.y = height(village.x, village.z);
  update(village);
  assert.ok(visible().some((m) => m.name === '路牌刻字'));
  assert.ok(visible().some((m) => m.name === '苔石'));
  update(new T.Vector3(-762, -142, -495));
  assert.equal(visible().length, 0);
  update(new T.Vector3(0, 2, 0));
  assert.ok(visible().some((m) => m.name === '旧杉木'));
});

test('roadside positions and tints are deterministic, including on retry', () => {
  const a = build().batches,
    b = build().batches;
  assert.equal(a.length, b.length);
  a.forEach((mesh, i) => {
    assert.deepEqual(mesh.instanceMatrix.array, b[i].instanceMatrix.array);
    assert.deepEqual(mesh.instanceColor.array, b[i].instanceColor.array);
  });
});

test('both road shoulders keep driving clearance and posts are embedded in the terrain', () => {
  const { batches } = build();
  const cells = new Map(),
    key = (i, j) => i * 10000 + j;
  // Include neighbouring cells to catch the other leg of a hairpin as well.
  for (const p of road.getSpacedPoints(7400)) {
    const i = Math.floor(p.x / 8),
      j = Math.floor(p.z / 8);
    for (let u = i - 1; u <= i + 1; u++)
      for (let v = j - 1; v <= j + 1; v++) {
        const k = key(u, v);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(p);
      }
  }
  const transform = new T.Matrix4();
  let posts = 0;
  for (const mesh of batches) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, transform);
      const e = transform.elements;
      const [x, y, z] = e.slice(12, 15);
      assert.ok(e.every(Number.isFinite));
      const near = cells.get(key(Math.floor(x / 8), Math.floor(z / 8))) || [];
      for (const p of near) assert.ok((x - p.x) ** 2 + (z - p.z) ** 2 > 3.26 ** 2, mesh.name);
      if (mesh.name === '旧杉木' && Math.abs(e[4]) + Math.abs(e[6]) < 0.001) {
        const ground = height(x, z);
        assert.ok(y - 0.5 * e[5] < ground && y + 0.5 * e[5] > ground);
        posts++;
      }
    }
  }
  assert.ok(posts > 10);
});
