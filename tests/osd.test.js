import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readouts } from '../src/flight/osd.js';
const data = { elapsed: 73.14, speed: 127.1, height: 46.3, dist: 1480 };
const state = {
  run: true,
  mode: 'ANGLE',
  signal: 99,
  mah: 104.2,
  voltage: 24.6,
  throttle: 0.35,
  course: { distance: 123, total: 12, passed: 7 },
  minimal: 0
};
test('The PAL display shows per-cell voltage, adds navigation data and hides telemetry on request', () => {
  const lines = readouts(data, state);
  assert.deepEqual(
    lines.map((l) => l[2]),
    ['|2:100', '-43dBm', 'ANGL', '#4.10V', '104mAh', '@01:13', '*35%', '08/12']
  );
  const nav = readouts(data, { ...state, minimal: 1 });
  assert.ok(nav.some((line) => line[2] === '24.6V'));
  assert.ok(nav.some((line) => line[2] === '123m'));
  assert.equal(readouts(data, { ...state, minimal: 2 }).length, 0);
  for (const [x, y, s] of nav) assert.ok(x >= 0 && x + s.length <= 30 && y >= 0 && y < 16);
});
test('Countdown, low-throttle and finish messages remain visible when telemetry is hidden', () => {
  const s = { ...state, minimal: 2 };
  assert.deepEqual(readouts(data, { ...s, count: 2.1 })[0][2], '3');
  assert.deepEqual(readouts(data, { ...s, ready: true })[0][2], 'THROTTLE LOW');
  assert.equal(readouts(data, { ...s, run: false, finish: true })[0][2], 'FINISH');
});
