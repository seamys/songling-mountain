import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, BoxGeometry, CylinderGeometry, Euler, Vector3 } from 'three';
import { stream } from '../src/core/generation.js';
import { addDetails, detailLayout } from '../src/villa/details.js';

test('the library journal is repeatable and independent of other generation streams', () => {
  const first = detailLayout();
  const other = stream('villa');
  for (let i = 0; i < 300; i++) other();
  const next = detailLayout();
  assert.deepEqual(next, first);
  assert.notDeepEqual(first.prints[0].skyline, first.prints[1].skyline);
  assert.notDeepEqual(first.lines[0], first.lines[1]);
  // Mutating one scene's descriptors must not contaminate a later build.
  first.prints[0].skyline[0] = 100;
  assert.deepEqual(detailLayout(), next);
  assert.deepEqual(
    [next.notebook, next.camera, next.pen, ...next.prints].map(({ x, z }) => [
      Math.round(1000 * x),
      Math.round(1000 * z)
    ]),
    [
      [-23308, -1874],
      [-22938, -2095],
      [-23048, -1790],
      [-23397, -1906],
      [-22787, -1749]
    ]
  );
});

// Inspect the same scaled and rotated vertices that the villa merges, without
// needing to load the rest of the house, the DOM or WebGL.
function build() {
  const wood = {},
    zinc = {};
  const cube = new BoxGeometry(),
    drum = new CylinderGeometry(1, 1, 1, 12);
  const bounds = new Box3(),
    vertex = new Vector3();
  const batches = [];
  let triangles = 0;
  function add(geo, x, y, z, w, h, d, color, material, rotation) {
    assert.ok(material === wood || material === zinc);
    const vertices = geo.attributes.position;
    const angle = new Euler(...rotation);
    const scale = new Vector3(w, h, d),
      origin = new Vector3(x, y, z);
    triangles += (geo.index?.count ?? vertices.count) / 3;
    batches.push([x, y, z, w, h, d, color, rotation, material === wood]);
    for (let i = 0; i < vertices.count; i++) {
      vertex.fromBufferAttribute(vertices, i).multiply(scale).applyEuler(angle).add(origin);
      bounds.expandByPoint(vertex);
    }
  }
  function rod(a, b, r, color, material, width) {
    assert.equal(material, wood);
    bounds.expandByPoint(new Vector3(...a));
    bounds.expandByPoint(new Vector3(...b));
    triangles += 12;
    batches.push([a, b, r, color, width]);
  }
  addDetails({ wood, zinc, drum, add, rod, B: (...params) => add(cube, ...params) });
  return { bounds, batches, triangles };
}

test('details fit between the existing book stacks and stay behind the chair-side table edge', () => {
  const { bounds, batches, triangles } = build();
  assert.deepEqual(build().batches, batches);
  assert.ok(triangles > 0 && triangles < 1500);
  // Tabletop at 1.3335 m. Leave generous room for the chair at z=-.866,
  // and the existing book piles at x=-24.011 and -22.089.
  assert.ok(Math.abs(bounds.min.y - 1.3335) < 1e-6);
  assert.ok(bounds.max.y < 1.44);
  assert.ok(bounds.min.x > -23.72 && bounds.max.x < -22.42);
  assert.ok(bounds.min.z > -2.31 && bounds.max.z < -1.59);
});
