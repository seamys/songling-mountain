import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { villa } from '../src/villa/villa.js';
import { fabricTile, floorMap, floorUV } from '../src/villa/finishes.js';

test('Floor contacts stay registered to the villa when a rug covers the planks', () => {
  const { texture, foot } = floorMap();
  const plane = new T.BufferGeometry();
  const points = [
    [-9, 0, 2],
    [-9, 0.03, 2],
    [-8.92, 0, 2],
    [-8.76, 0, 2],
    [-14.44, 0, 0],
    [-14.44, 0, 2]
  ];
  plane.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
  floorUV(plane);
  const { data, width, height } = texture.image;
  const uv = plane.attributes.uv1;
  const at = (i) => data[Math.floor(uv.getX(i) * width) + width * Math.floor(uv.getY(i) * height)];
  assert.equal(at(0), 255);
  assert.ok(at(4) < at(0));
  assert.equal(at(5), 255); // The west passage remains open.
  foot(-9, 2, 0.04, 0.04);
  assert.ok(at(0) < at(2) && at(2) < at(3));
  assert.equal(at(3), 255);
  assert.equal(at(1), at(0));
  assert.equal(texture.channel, 1);
});

test('The timber, textile and floor batches retain aligned UVs and reuse filtered textures', () => {
  const root = villa(new T.Scene());
  let triangles = 0,
    batches = 0;
  const floorMaterials = [],
    fabric = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    batches++;
    triangles += o.geometry.index.count / 3;
    const { position, uv, uv1 } = o.geometry.attributes;
    const m = o.material;
    if (m.userData.substrate === 'wood' || m.map) {
      assert.equal(uv.count, position.count);
      assert.ok(uv.array.every(Number.isFinite));
    }
    if (m.map?.format === T.RGFormat) fabric.add(m.map);
    if (m.aoMap) {
      assert.equal(uv1.count, position.count);
      assert.ok(uv1.array.every((n) => n >= 0 && n <= 1));
      floorMaterials.push(o);
    }
  });
  assert.equal(fabric.size, 1);
  const [tile] = fabric;
  assert.equal(tile.generateMipmaps, true);
  assert.deepEqual(tile.image.data, fabricTile().image.data);
  assert.ok(floorMaterials.length >= 3);
  assert.equal(new Set(floorMaterials.map((o) => o.material.aoMap)).size, 1);
  const planks = floorMaterials.find((o) => o.material.userData.substrate === 'wood');
  // A run of full-length planks faces down the Z axis. The V coordinate
  // must be constant along the cut, even at different world positions.
  const { position, uv, normal } = planks.geometry.attributes;
  let lengths = 0;
  const indices = planks.geometry.index.array;
  for (let j = 0; j < indices.length; j += 3) {
    for (let k = 0; k < 3; k++) {
      const i = indices[j + k],
        h = indices[j + ((k + 1) % 3)];
      if (
        normal.getY(i) < 0.99 ||
        position.getX(i) !== position.getX(h) ||
        Math.abs(position.getZ(i) - position.getZ(h)) < 1
      )
        continue;
      lengths++;
      assert.equal(uv.getY(i), uv.getY(h));
      assert.notEqual(uv.getX(i), uv.getX(h));
    }
  }
  assert.ok(lengths > 100);
  assert.ok(triangles < 447378 && batches <= 38);
});
