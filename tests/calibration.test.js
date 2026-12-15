import test from 'node:test';
import assert from 'node:assert/strict';
import {
  axis,
  preset,
  copy,
  valid,
  normalizeAxes,
  identity,
  resolveProfile,
  chooseDevice,
  read,
  sampleControls,
  calibrationIssue,
  beginLearning,
  learn
} from '../src/flight/calibration.js';
import { createRadio } from '../src/flight/radio.js';

const pocket = () => ({
  id: 'RadioMaster Pocket Joystick (Vendor: 1209 Product: 4f54)',
  axes: [0.00537, 0.00049, -0.959, 0.00147, 0, 0, 0, 0],
  index: 0,
  mapping: '',
  connected: true
});
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-10, actual + ' != ' + expected);

test('Channel order and polarity match the AETR, TAER and dual-stick gamepad presets', () => {
  assert.deepEqual(axis(-3), { index: 2, sign: -1, min: -1, max: 1, mid: 0 });
  assert.deepEqual(read([0.5, -0.5, 0.5, 1], preset('AETR', 0)), [0.5, -0.5, 1, 0.75]);
  assert.deepEqual(read([0.5, -0.5, 0.5, 1], preset('TAER', 0)), [-0.5, 0.5, 1, 0.75]);
  assert.deepEqual(read([0.5, -0.5, 0.5, 1], preset('pad', 0)), [0.5, -1, 0.5, 0.75]);
});

test('Calibration scales each side of center independently, keeps throttle linear and clamps overflow', () => {
  const profile = preset('AETR', 0.1);
  Object.assign(profile.axes[0], { min: -0.6, mid: 0.2, max: 0.8 });
  Object.assign(profile.axes[3], { min: -0.8, max: 0.8, sign: -1 });
  assert.deepEqual(read([0.18, -0.08, 0.8, 0], profile), [0, 0, 0, 0]);
  near(read([-0.24, 0, 0, 0], profile)[0], -0.5);
  near(read([0.53, 0, 0, 0], profile)[0], 0.5);
  near(read([0.2, 0, 0.72, 0], profile)[3], 0.05);
  assert.deepEqual(read([2, -2, -2, 2], profile), [1, -1, 1, 1]);
  assert.deepEqual(normalizeAxes([-5, 3, NaN, undefined]), [-1, 1, NaN, NaN]);
});

test('Validation rejects duplicate, missing, out-of-range and malformed mappings', () => {
  const profile = preset('AETR');
  assert.equal(valid(profile, 4), true);
  assert.equal(valid(profile, 3), false);
  assert.equal(valid({ dead: 0.02, axes: new Array(4) }, 4), false);
  assert.equal(valid({ ...profile, dead: 0.13 }, 4), false);
  for (const corrupt of [
    { index: 1 },
    { index: -1 },
    { index: 4 },
    { index: 1.5 },
    { sign: 0 },
    { mid: 0.97 },
    { max: NaN },
    { min: -2 }
  ]) {
    const invalid = copy(profile);
    Object.assign(invalid.axes[0], corrupt);
    assert.equal(valid(invalid, 4), false);
    assert.equal(calibrationIssue(invalid, [0, 0, -1, 0]), 'conflict');
  }
  assert.equal(calibrationIssue(profile, [NaN, 0, -1, 0]), 'missing');
  assert.equal(calibrationIssue(profile, [0, 0, -0.84, 0]), 'throttle');
  assert.equal(calibrationIssue(profile, [0, 0, -0.86, 0]), '');
});

test('The measured Pocket profile requires eight axes and matching device, vendor and product IDs', () => {
  const pad = pocket(),
    key = identity(pad);
  const profile = resolveProfile(key, 8);
  assert.equal(profile.dead, 0.02);
  assert.deepEqual(
    profile.axes.map((a) => a.index),
    [0, 1, 3, 2]
  );
  assert.deepEqual(
    profile.axes.map((a) => a.mid),
    [0.00537, 0.00049, 0.00147, 0]
  );
  assert.equal(profile.axes[3].min, -0.959);
  assert.equal(profile.axes[3].max, 0.98828);
  assert.deepEqual(read(pad.axes, profile), [0, 0, 0, 0]);
  pad.axes[2] = 0.98828;
  assert.deepEqual(read(pad.axes, profile), [0, 0, 0, 1]);
  assert.equal(resolveProfile(key, 4), null);
  assert.equal(resolveProfile(key.replace('Pocket', 'Other'), 8), null);
  assert.equal(resolveProfile(key.replace('4f54', 'ffff'), 8), null);
  const personal = preset('TAER', 0.06);
  assert.deepEqual(resolveProfile(key, 8, personal), personal);
  assert.deepEqual(resolveProfile(key, 8, { ...personal, dead: 1 }), profile);
  profile.axes[0].mid = 0;
  assert.equal(resolveProfile(key, 8).axes[0].mid, 0.00537);
});

test('Losing a mapped axis zeros every control while unused axes do not affect flight', () => {
  const pad = pocket(),
    profile = resolveProfile(identity(pad), 8);
  pad.axes[6] = NaN;
  assert.equal(sampleControls(pad, profile, false).ready, true);
  for (const { index } of profile.axes) {
    const raw = pad.axes.slice();
    raw[index] = NaN;
    const result = sampleControls({ ...pad, axes: raw }, profile, true);
    assert.equal(result.ready, false);
    assert.deepEqual([result.roll, result.pitch, result.yaw, result.throttle], [0, 0, 0, 0]);
  }
  assert.equal(sampleControls(null, profile, true).connected, false);
});

test('Selection prefers the previous device and slot and allows substitutes only in calibration preview', () => {
  const pad = pocket(),
    key = identity(pad),
    second = { ...pad, index: 3 };
  const other = { ...pad, id: 'EdgeTX Joystick', index: 4 };
  assert.equal(chooseDevice([other, second, pad], key, 0, false), pad);
  assert.equal(chooseDevice([other, second], key, 0, false), second);
  assert.equal(chooseDevice([other], key, 0, false), null);
  assert.equal(chooseDevice([other], key, 0, true), other);
  assert.equal(chooseDevice([{ ...pad, axes: pad.axes.slice(1) }], key, 0, false), null);
});

// Node's navigator and localStorage may be read-only getters. Restore the
// original descriptors after each test, without reading any host devices.
function receiver(t, devices, values = new Map()) {
  for (const [name, value] of Object.entries({
    navigator: { getGamepads: () => devices },
    localStorage: { getItem: (key) => values.get(key) ?? null }
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() =>
      old ? Object.defineProperty(globalThis, name, old) : Reflect.deleteProperty(globalThis, name)
    );
  }
  return createRadio();
}

test('Polling requires low throttle again after axis loss, disconnection or a slot change', (t) => {
  const pad = pocket(),
    devices = [pad],
    radio = receiver(t, devices);
  assert.equal(radio.poll().ready, true);
  pad.axes[2] = 0.98828;
  assert.equal(radio.poll().throttle, 1);
  pad.axes[1] = NaN;
  assert.equal(radio.poll().ready, false);
  pad.axes[1] = 0;
  assert.equal(radio.poll().lowRequired, true);
  pad.axes[2] = -1;
  assert.equal(radio.poll().ready, true);
  devices[0] = { ...pad, id: 'Other Joystick' };
  assert.equal(radio.poll().connected, false);
  devices[0] = pad;
  pad.axes[2] = 1;
  assert.equal(radio.poll().lowRequired, true);
  pad.axes[2] = -1;
  assert.equal(radio.poll().ready, true);
  pad.index = 2;
  pad.axes[2] = 1;
  assert.equal(radio.poll().lowRequired, true);
  pad.connected = false;
  assert.equal(radio.poll().connected, false);
});

test('Polling preserves the saved axis order and throttle polarity', (t) => {
  const pad = pocket(),
    profile = preset('TAER', 0.05),
    key = identity(pad);
  profile.axes[3].sign = -1;
  const prefix = 'songling.fpv.joystick.1.';
  const radio = receiver(
    t,
    [pad],
    new Map([
      [prefix + 'selected', key],
      [prefix + key, JSON.stringify(profile)]
    ])
  );
  assert.equal(radio.poll().lowRequired, true);
  pad.axes[0] = 1;
  assert.equal(radio.poll().ready, true);
  pad.axes[0] = -1;
  assert.equal(radio.poll().throttle, 1);
});

test('Auto-calibration requires a stable baseline, rejects coupled or duplicate axes and learns asymmetric travel and polarity', () => {
  const original = preset('AETR', 0.01);
  const base = [0.02, 0, 0.91, 0, -0.01, 0, 0, 0.03];
  let now = 0,
    state = { guide: beginLearning(original), profile: original };
  function feed(change = {}, dt = 100) {
    const raw = Object.assign([...base], change);
    now += dt;
    state = learn(state.guide, raw, state.profile, now);
    return state.prompt;
  }
  function hold(change) {
    feed(change);
    return feed(change, 220);
  }
  assert.equal(feed({ 1: NaN }), 'unstable');
  feed();
  feed({ 1: 0.2 });
  assert.equal(state.guide.baseline.length, 1);
  for (const v of [0, 0.025, -0.015, 0.01, 0]) feed({ 4: v });
  assert.equal(state.prompt, 'positive');
  assert.equal(hold({ 4: -0.9, 1: 0.8 }), 'conflict');
  assert.equal(hold({ 4: -0.9 }), 'negative');
  assert.equal(hold({ 4: 0.81 }), 'release');
  assert.equal(hold({}), 'positive');
  assert.equal(hold({ 4: -0.9 }), 'duplicate');
  assert.equal(hold({ 7: 0.89 }), 'negative');
  hold({ 7: -0.7 });
  hold({});
  assert.equal(hold({ 0: 0.86 }), 'negative');
  hold({ 0: -0.91 });
  hold({});
  assert.equal(hold({ 2: 0.3 }), 'positive');
  assert.equal(hold({ 2: -0.94 }), 'release');
  assert.equal(hold({}), '');
  assert.equal(state.guide.k, 4);
  assert.deepEqual(
    state.profile.axes.map((a) => [a.index, a.sign]),
    [
      [4, -1],
      [7, 1],
      [0, 1],
      [2, -1]
    ]
  );
  assert.ok(state.profile.dead > 0.01);
  assert.equal(valid(state.profile, 8), true);
  assert.deepEqual(read(base, state.profile), [0, 0, 0, 0]);
  near(read(Object.assign([...base], { 2: -0.94 }), state.profile)[3], 1);
  assert.deepEqual(state.guide.before, original);
  assert.deepEqual(original, preset('AETR', 0.01));
});
