import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { rng, stream, seeds } from '../src/core/generation.js';
import { bankAt } from '../src/world/shore.js';
import { height, waterY } from '../src/world/height.js';
import { roadside } from '../src/world/roadside.js';
import { createCollision } from '../src/player/collision.js';

test('Fixed seeds preserve the original layout and isolate random streams across cells', () => {
  assert.equal(new Set(Object.values(seeds)).size, Object.keys(seeds).length);
  const a = stream('grove'),
    b = rng(9168203),
    c = stream('grove');
  const neighbor = stream('grove', 2, -3);
  for (let j = 0; j < 1000; j++) {
    const expected = a();
    assert.equal(expected, b());
    assert.notEqual(expected, neighbor());
    assert.equal(expected, c());
  }
  assert.throws(() => stream('unknown'));
  assert.throws(() => stream('details', 0.9));
});
test('Mirror Lake shoreline samples repeat and match the terrain elevation', () => {
  for (let j = 0; j < 96; j++) {
    const angle = (j * Math.PI) / 48;
    const point = bankAt(height, angle);
    assert.deepEqual(point, bankAt(height, angle));
    assert.ok(Math.abs(height(...point) - waterY) < 0.04);
  }
});
test('Guardrails retain shared ground and low-flight collision bounds after visual culling', () => {
  const barriers = [];
  const cull = roadside(new T.Scene(), height, barriers);
  const { nearTrees, obstacle } = createCollision({
    forest: new T.Group(),
    doors: [],
    sample: height,
    barriers
  });
  assert.ok(barriers.length > 600);
  cull(new T.Vector3(3000, 100, 3000));
  for (const b of barriers.filter((_, i) => i % 13 === 0)) {
    const x = (b[0] + b[1]) / 2,
      z = (b[2] + b[3]) / 2;
    assert.ok(obstacle(x, z, 0.19));
    assert.ok(nearTrees(x, z).includes(b));
    assert.ok(b[4] > height(x, z) - 0.15);
  }
});
