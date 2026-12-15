import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sceneScale } from '../src/render/quality.js';
test('模拟图传仅限制三维视图像素量，清晰档保留原分辨率', () => {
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
