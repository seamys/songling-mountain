import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolution } from '../src/player/preferences.js';
import { weatherMap } from '../src/render/atmosphere.js';
import { sceneScale, pixelRatio } from '../src/render/quality.js';
test('Analog video caps the 3D scene resolution while clear video keeps the full resolution', () => {
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
    [1080, 1920],
    [3840, 2160],
    [400, 300]
  ]) {
    assert.equal(sceneScale(w, h, 0), 1);
    for (const mode of [1, 2]) {
      const scale = sceneScale(w, h, mode);
      assert.ok(scale > 0 && scale <= 1);
      assert.ok(Math.floor(w * scale) * Math.floor(h * scale) <= 520000);
      if (w * h <= 520000) assert.equal(scale, 1);
    }
  }
});

test('Full screen budgets limit render pixels without stretching the image', () => {
  for (const [w, h] of [
    [3840, 2160],
    [3440, 1440],
    [1440, 2560],
    [360, 640]
  ]) {
    for (const limit of Object.values(resolution)) {
      const ratio = pixelRatio(w, h, 3, limit);
      assert.ok(ratio > 0 && ratio <= 2);
      assert.ok(Math.floor(w * ratio) * Math.floor(h * ratio) <= limit);
    }
  }
  assert.equal(pixelRatio(2560, 1440, 1, resolution.high), 1);
  assert.equal(pixelRatio(3840, 2160, 1, resolution.high), 2 / 3);
});

test('Sky and mountain shade can reuse a stable, mipmapped weather tile', () => {
  const a = weatherMap(),
    b = weatherMap();
  assert.deepEqual(a.image.data, b.image.data);
  assert.ok(a.generateMipmaps);
  assert.equal(a.image.data.length, 256 * 256 * 2);
  a.dispose();
  b.dispose();
});
