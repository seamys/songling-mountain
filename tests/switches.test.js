import assert from 'node:assert/strict';
import test from 'node:test';
import { identity, resolveProfile } from '../src/flight/calibration.js';
import {
  availableInputs,
  detectMovement,
  isPocket,
  pocketBindings,
  readSwitches,
  SwitchReader,
  validBindings
} from '../src/flight/switches.js';

function pocket() {
  const pad = {
    id: 'Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)',
    axes: [0.00537, 0.00049, -0.959, 0.00147, -1, 0, 0, -1],
    buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 }))
  };
  const calibration = resolveProfile(identity(pad), pad.axes.length);
  const inputs = availableInputs(pad, calibration);
  return { pad, calibration, inputs, map: pocketBindings(inputs) };
}

function sample(reader, map, values, menu = false) {
  const events = [];
  reader.step(map, values, menu, (action, position) => events.push([action, position]));
  return events;
}

test('The measured Pocket exposes SA through SE, four auxiliary axes and all 24 buttons', () => {
  const { pad, inputs, map } = pocket();
  assert.equal(isPocket(pad), true);
  assert.equal(isPocket({ ...pad, id: pad.id.replace('4f54', '1234') }), false);
  assert.equal(isPocket({ ...pad, axes: pad.axes.slice(1) }), false);
  assert.equal(inputs.length, 28);
  assert.deepEqual(
    inputs.slice(0, 5).map(({ id, label }) => [id, label.slice(0, 2)]),
    [
      ['a4', 'SA'],
      ['a5', 'SB'],
      ['a6', 'SC'],
      ['a7', 'SD'],
      ['b0', 'SE']
    ]
  );
  assert.equal(inputs.at(-1).id, 'b23');
  for (const [action, source] of [
    ['arm', 'a4'],
    ['osd', 'a5'],
    ['video', 'a6'],
    ['mode', 'a7']
  ]) {
    assert.deepEqual(map[action], { source, follow: true, reverse: false });
  }
  assert.deepEqual(map.settings, { source: 'b0', follow: false, reverse: false });
});

test('Recalibration excludes newly assigned flight axes even from saved mappings', () => {
  const { pad, calibration, map } = pocket();
  assert.deepEqual(availableInputs(pad, null), []);
  assert.deepEqual(availableInputs(null, calibration), []);
  calibration.axes[0].index = 4;
  const inputs = availableInputs(pad, calibration);
  assert.deepEqual(
    inputs.slice(0, 4).map(({ id }) => id),
    ['a0', 'a5', 'a6', 'a7']
  );
  assert.equal(validBindings(map, inputs).arm, undefined);
  assert.equal(pocketBindings(inputs).arm, undefined);
});

test('Stored assignments reject unknown sources, malformed flags and conflicting commands', () => {
  const { inputs } = pocket();
  assert.deepEqual(validBindings(null, inputs), {});
  const restored = validBindings(
    {
      arm: { source: 'a0' },
      mode: { source: 'a7', follow: true },
      settings: { source: 'b0', follow: true, reverse: 'false' },
      reset: { source: 'b0', reverse: true },
      course: { source: 'a7', reverse: true },
      osd: { source: 'b24' },
      video: { source: 'a6', follow: 1 },
      aspect: { source: 'a6' },
      up: { source: 'a6', reverse: true },
      down: null,
      save: { source: 'b0' },
      invalid: { source: 'b5' }
    },
    inputs
  );
  assert.deepEqual(restored, {
    mode: { source: 'a7', follow: true, reverse: false },
    settings: { source: 'b0', follow: false, reverse: false },
    video: { source: 'a6', follow: false, reverse: false },
    up: { source: 'a6', follow: false, reverse: true },
    save: { source: 'b0', follow: false, reverse: false }
  });
});

test('Learning detects a single button or AUX direction and ignores stick motion, noise and ambiguity', () => {
  const { pad, inputs } = pocket();
  const base = readSwitches(pad, inputs);
  const learn = () => detectMovement(base, readSwitches(pad, inputs));
  pad.axes[0] = -1;
  pad.axes[5] = 0.04;
  assert.ok(!learn());
  pad.buttons[0].pressed = true;
  assert.deepEqual(learn(), { source: 'b0', reverse: false });
  pad.axes[5] = -1;
  assert.ok(!learn());
  pad.buttons[0].pressed = false;
  assert.deepEqual(learn(), { source: 'a5', reverse: true });
  pad.axes[5] = 1.1;
  assert.deepEqual(learn(), { source: 'a5', reverse: false });
  pad.axes[5] = 0;
  pad.buttons[23].value = 0.8;
  assert.deepEqual(learn(), { source: 'b23', reverse: false });
});

test('Holding a switch on connect, refocus or input recovery cannot arm or invoke a trigger', () => {
  const reader = new SwitchReader();
  const map = { arm: { source: 'a4', follow: true }, reset: { source: 'b1' } };
  const held = { a4: 1, b1: 1 };
  const step = (values) => sample(reader, map, values);
  assert.deepEqual(step(held), []);
  assert.deepEqual(step(held), []);
  assert.deepEqual(step({ a4: -1, b1: -1 }), [['arm', -1]]);
  assert.deepEqual(step(held), [
    ['arm', 1],
    ['reset', null]
  ]);
  assert.deepEqual(step(held), []);
  step({ a4: -1, b1: -1 });
  reader.reset();
  assert.deepEqual(step(held), []);
  step({ a4: -1, b1: -1 });
  assert.deepEqual(step({ a4: NaN }), []);
  assert.deepEqual(step(held), []);
});

test('Reversed position following reports three stable positions without jitter near thresholds', () => {
  const reader = new SwitchReader();
  const map = { osd: { source: 'a5', follow: true, reverse: true } };
  const moves = [-1, -0.5, -0.4, -0.3, -0.5, 0, 0.5, 0.6, 0.4, 0.3, 0.5, 0];
  assert.deepEqual(
    moves.flatMap((a5) => sample(reader, map, { a5 })),
    [
      ['osd', 1],
      ['osd', 0],
      ['osd', -1],
      ['osd', 0]
    ]
  );
});

test('SE opens settings and saves only after release, while SB and SC reuse both directions', () => {
  const { pad, inputs, map } = pocket();
  const reader = new SwitchReader();
  const step = (menu = false) => sample(reader, map, readSwitches(pad, inputs), menu);
  const initial = step();
  assert.equal(initial.length, 3);
  assert.deepEqual(Object.fromEntries(initial), { mode: -1, osd: 0, video: 0 });
  pad.buttons[0].pressed = true;
  assert.deepEqual(step(), [['settings', null]]);
  assert.deepEqual(step(true), []);
  pad.buttons[0].pressed = false;
  assert.deepEqual(step(true), []);
  for (const [axis, negative, positive] of [
    [5, 'previous', 'next'],
    [6, 'less', 'more']
  ]) {
    for (const [position, command] of [
      [-1, negative],
      [1, positive]
    ]) {
      pad.axes[axis] = position;
      assert.deepEqual(step(true), [[command, null]]);
      assert.deepEqual(step(true), []);
      pad.axes[axis] = 0;
      assert.deepEqual(step(true), []);
    }
  }
  pad.axes[4] = 1;
  pad.buttons[0].pressed = true;
  assert.deepEqual(step(true), [['save', null]]);
  assert.deepEqual(step(), initial);
  assert.deepEqual(step(), []);
});
