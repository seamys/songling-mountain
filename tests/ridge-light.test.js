import assert from 'node:assert/strict';
import test from 'node:test';
import { sunlight, tileNoise } from '../src/world/land.js';
import { ridgeLight } from '../src/world/rock.js';

test('Open level terrain has full sunlight and neutral drainage at every texel', () => {
  const map = ridgeLight(() => -151, sunlight, 51, 4);
  assert.equal(map.length, 2 * 51 * 51);
  for (let k = 0; k < map.length; k += 2) {
    assert.equal(map[k], 255);
    assert.equal(map[k + 1], 128);
  }
});

test('A crest casts a finite shadow down the solar azimuth and shelters the adjoining ravine', () => {
  const hill = (x, z) => (z === 0 && Math.abs(x) <= 3 ? 12 : 0);
  const n = 65,
    at = (x, z) => ((z + 32) * n + x + 32) * 2;
  const map = ridgeLight(hill, sunlight, n, 1);
  assert.deepEqual(map, ridgeLight(hill, sunlight, n, 1));
  assert.equal(map[at(0, -1)], 255);
  assert.equal(map[at(0, 0)], 255);
  assert.ok(map[at(-5, 8)] < 20);
  assert.equal(map[at(5, 8)], 255);
  assert.equal(map[at(-11, 20)], 255);
  assert.ok(map[at(0, 0) + 1] < 128);
  assert.ok(map[at(0, 1) + 1] > 128);
});

test('Gravel and terrain texture octaves repeat smoothly at horizontal and vertical seams', () => {
  for (const n of [8, 16, 32, 64, 256]) {
    const a = tileNoise(0, 1.5, n);
    assert.equal(a, tileNoise(n, 1.5, n));
    assert.equal(a, tileNoise(0, 1.5 + n, n));
    assert.ok(Math.abs(a - tileNoise(n - 0.0001, 1.5, n)) < 1e-6);
    assert.ok(Math.abs(a - tileNoise(0.0001, 1.5, n)) < 1e-6);
    assert.ok(Math.abs(tileNoise(0.25, 0, n) - tileNoise(0.25, n - 0.0001, n)) < 1e-6);
  }
});
