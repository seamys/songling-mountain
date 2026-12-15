import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terrainAxis, buildRows, layout } from '../src/world/terrain-data.js';

test('Independent terrain strips match bit for bit in height, normals, UVs and colors across seams', () => {
  const samples = terrainAxis().filter((_, i) => i % 25 === 0);
  const n = samples.length;
  const all = buildRows(samples, 0, n);
  const limits = [0, 1, Math.floor(n / 2), n - 2, n];
  for (let i = 1; i < limits.length; i++) {
    const first = limits[i - 1],
      last = limits[i];
    const part = buildRows(samples, first, last);
    for (const [attr, count] of Object.entries(layout)) {
      assert.equal(part[attr].length, count * n * (last - first));
      assert.ok(part[attr].every(Number.isFinite));
      assert.deepEqual(part[attr], all[attr].subarray(first * n * count, last * n * count));
    }
  }
});
