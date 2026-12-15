import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildRows, layout, terrainAxis } from '../src/world/terrain-data.js';
import { terrainTiles } from '../src/world/tiles.js';

function testGrid(cells) {
  const reference = new T.PlaneGeometry(cells, cells, cells, cells);
  const n = cells + 1;
  const positions = reference.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = i % n,
      z = Math.floor(i / n);
    positions.setXYZ(i, x, Math.sin(x / 9) * 4 + Math.cos(z / 11), z);
  }
  reference.computeVertexNormals();
  reference.setAttribute('color', new T.BufferAttribute(new Float32Array(n * n * 3), 3));
  const grid = new T.BufferGeometry();
  for (const [key, attr] of Object.entries(reference.attributes)) grid.setAttribute(key, attr);
  const mat = new T.MeshLambertMaterial();
  return { grid, reference: new T.Mesh(reference, mat), ground: terrainTiles(grid, mat) };
}

test('Uneven tiles share vertices and draw each cell once with the original diagonal and winding', () => {
  const cells = 257;
  const { grid, reference, ground } = testGrid(cells);
  assert.equal(grid.index, null);
  const expected = reference.geometry.index.array;
  const seen = new Uint8Array(cells * cells);
  const types = new Set();
  const v = new T.Vector3();
  for (const tile of ground.children) {
    assert.equal(tile.material, reference.material);
    assert.ok(tile.receiveShadow);
    const geometry = tile.geometry;
    for (const key of Object.keys(layout)) assert.equal(geometry.attributes[key], grid.attributes[key]);
    const indices = geometry.index.array;
    types.add(indices.constructor);
    for (let k = 0; k < indices.length; k += 6) {
      const a = indices[k];
      const cell = a - Math.floor(a / (cells + 1));
      seen[cell]++;
      for (let i = 0; i < 6; i++) {
        assert.equal(indices[k + i], expected[6 * cell + i]);
        v.fromBufferAttribute(grid.attributes.position, indices[k + i]);
        assert.ok(geometry.boundingBox.containsPoint(v));
        assert.ok(geometry.boundingSphere.containsPoint(v));
      }
    }
  }
  assert.ok(seen.every((n) => n === 1));
  assert.deepEqual(types, new Set([Uint16Array, Uint32Array]));
});

test('Ray hits match the original surface at seams, outer edges and interior points', () => {
  const { reference, ground } = testGrid(129);
  const edge = ground.children[0].geometry.boundingBox.max.x;
  for (const obj of [reference, ground]) {
    obj.position.set(-11, 3, 7);
    obj.updateMatrixWorld();
  }
  for (const [x, z] of [
    [0, 0],
    [edge, edge],
    [edge - 0.001, 12.4],
    [edge + 0.001, 12.4],
    [129, 129],
    [128.95, 128.3],
    [86.3, 52.5]
  ]) {
    const ray = new T.Raycaster(new T.Vector3(x - 11, 30, z + 7), new T.Vector3(0, -1, 0));
    const expected = ray.intersectObject(reference)[0];
    const hit = ray.intersectObject(ground)[0];
    assert.ok(hit?.point.distanceTo(expected.point) < 1e-6);
    assert.ok(hit.uv.distanceTo(expected.uv) < 1e-6);
  }
});

test('Terrain submissions stay within budget for the studio, villa, FPV and overview cameras', (t) => {
  // Keep the full world extent and 10 × 10 partition, sampling alternate
  // vertices to keep the unit test cheaper than a full game startup.
  const axis = terrainAxis().filter((_, i) => i % 2 === 0);
  const rows = buildRows(axis, 0, axis.length);
  const grid = new T.BufferGeometry();
  for (const [name, size] of Object.entries(layout))
    grid.setAttribute(name, new T.BufferAttribute(rows[name], size));
  const ground = terrainTiles(grid, new T.MeshLambertMaterial());
  const full = 2 * (axis.length - 1) ** 2;
  const views = [
    ['Studio', [0, 1.623, 5], [0, 1.52, 0], 39.48, 0.36],
    ['Villa', [-31, 7, -26], [-10.8, 1.24, 2], 40, 0.27],
    ['FPV', [-7, 17, 13], [-7, 17, -5], 83, 0.45],
    ['Overview', [0, 24150, 650], [0, 0, 0], 51, 0.85]
  ];
  for (const [name, eye, target, fov, budget] of views) {
    const camera = new T.PerspectiveCamera(fov, 16 / 9, 0.046, 87000);
    camera.position.fromArray(eye);
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    const projection = new T.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    const frustum = new T.Frustum().setFromProjectionMatrix(projection);
    const visible = ground.children.filter((tile) => tile.intersectsFrustum(frustum));
    const faces = visible.reduce((sum, tile) => sum + tile.geometry.index.count / 3, 0);
    t.diagnostic(
      `${name} submitted ${((100 * faces) / full).toFixed(1)}% of terrain triangles in ${visible.length} draw calls`
    );
    assert.ok(visible.length <= Math.ceil(100 * budget));
    assert.ok(faces > 0 && faces <= full * budget);
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(), camera);
    const hit = ray.intersectObject(ground)[0];
    assert.ok(hit && visible.includes(hit.object));
  }
});
