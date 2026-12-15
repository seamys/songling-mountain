import assert from 'node:assert/strict';
import test from 'node:test';
import { TuneNav } from '../src/flight/tune-nav.js';

const center = { ready: true, pitch: 0, roll: 0, yaw: 0, throttle: 0.6 };
const right = { ...center, roll: 1 };
const back = { ...center, pitch: -1 };
const save = { ...center, yaw: 1 };
const cancel = { ...center, yaw: -1 };

test('tuning ignores held axes on entry and requires neutral again after input loss', () => {
  const nav = new TuneNav();
  assert.equal(nav.step(right, 0), undefined);
  assert.equal(nav.step(save, 100), undefined);
  assert.equal(nav.step(save, 700), undefined);
  for (const lost of [null, { ...center, ready: false }, { ...center, roll: NaN }]) {
    nav.step(center, 800);
    assert.equal(nav.step(right, 810), 'more');
    nav.step(lost, 825);
    assert.equal(nav.step(back, 900), undefined);
    assert.equal(nav.centered, false);
  }
});

test('pitch selects rows and roll edits values with hysteresis and timed repeat', () => {
  const nav = new TuneNav();
  nav.step(center, 0);
  assert.equal(nav.step(back, 1), 'next');
  assert.equal(nav.step(back, 450), undefined);
  assert.equal(nav.step(back, 451), 'next');
  assert.equal(nav.step(back, 650), undefined);
  assert.equal(nav.step(back, 651), 'next');
  assert.equal(nav.step({ ...center, pitch: 1 }, 800), 'previous');
  assert.equal(nav.step({ ...center, roll: -1 }, 900), 'less');
  assert.equal(nav.step(right, 1000), 'more');
  assert.equal(nav.step({ ...center, roll: 0.55 }, 1010), undefined);
  assert.equal(nav.step(right, 1050), undefined);
  assert.equal(nav.repeating, false);
  assert.equal(nav.step(right, 1450), 'more');
  assert.equal(nav.repeating, true);
  assert.equal(nav.step(right, 1545), 'more');
  nav.step(center, 1550);
  assert.equal(nav.step(right, 1570), 'more');
  assert.equal(nav.repeating, false);
});

test('only a continuous, isolated full yaw for half a second saves or cancels', () => {
  for (const [direction, command] of [
    [save, 'save'],
    [cancel, 'cancel']
  ]) {
    const nav = new TuneNav();
    nav.step(center, 0);
    assert.equal(nav.step(direction, 1), undefined);
    assert.equal(nav.step(direction, 251), undefined);
    assert.equal(nav.hold, command);
    assert.equal(nav.percent, 50);
    assert.equal(nav.step({ ...direction, roll: 0.5 }, 300), undefined);
    assert.equal(nav.hold, '');
    assert.equal(nav.step({ ...direction, yaw: direction.yaw * 0.7 }, 650), undefined);
    assert.equal(nav.step(direction, 700), undefined);
    assert.equal(nav.step(direction, 1199), undefined);
    assert.equal(nav.step(direction, 1200), command);
    assert.equal(nav.step(direction, 1800), undefined);
  }
});
