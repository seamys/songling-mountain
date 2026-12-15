import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { coaching, launchTip } from '../src/flight/briefing.js';
import { stickInput } from '../src/flight/touch-input.js';
import { courses, createCourse } from '../src/flight/gates.js';
import { quad } from '../src/flight/quad.js';
import { Race } from '../src/flight/race.js';
import { readouts } from '../src/flight/osd.js';

test('First launch describes the active control scheme and avoids promising altitude hold in Acro', () => {
  const lake = { level: 0, phase: 'ready' };
  assert.match(launchTip(lake, true, false, false), /按住 W/);
  assert.match(launchTip(lake, true, false, true), /右杆/);
  assert.match(launchTip(lake, true, true, false), /最低.*半杆/);
  assert.doesNotMatch(launchTip(lake, false, false, false), /保持高度/);
  assert.match(launchTip({ phase: 'paused' }, true, false, false), /清空/);
  assert.match(coaching({ notice: 'rail' }, { passed: 2 }, true, false, false, 0), /减速.*第 3 门/);
  assert.match(coaching({ notice: 'ground' }, null, true, false, false, 0), /Shift/);
  assert.match(coaching({ notice: 'ground' }, null, true, true, false, 0), /油门/);
});

test('Guidance responds to the actual missed-gate side, disables with the OSD, and distinguishes the radio wait', () => {
  const gate = { passed: 3, bearing: -0.4, behind: true };
  const race = { level: 0, notice: 'miss' };
  assert.match(coaching(race, gate, true, false, false, 0), /绕回第 4 门/);
  assert.equal(coaching(race, gate, true, false, false, 2), '');
  gate.behind = false;
  assert.match(coaching(race, gate, true, false, false, 0), /方向反了/);
  race.notice = '';
  assert.match(coaching(race, gate, true, false, false, 0), /Q.*左转/);
  gate.bearing = 0.4;
  assert.match(coaching(race, gate, true, false, false, 0), /E.*右转/);
  assert.equal(coaching({ ...race, best: 5 }, gate, true, false, false, 0), '');
  assert.match(coaching({ waiting: true }, null, true, true, false, 2), /半杆/);
  const [line] = readouts({ elapsed: 0 }, { voltage: 24, run: true, ready: true, rc: true, minimal: 2 });
  assert.equal(line[2], 'HALF THROTTLE');
});

test('Touch input has a neutral zone and limits diagonal commands to a unit circle', () => {
  assert.deepEqual(stickInput(0.03, 0.06), { x: 0, z: 0 });
  assert.deepEqual(stickInput(0, 2), { x: 0, z: 1 });
  const { x, z } = stickInput(4, -3);
  assert.equal(Math.hypot(x, z), 1);
  assert.ok(x > 0 && z < 0);
});

test('Course records survive a blocked radio restart and remain visible without persistent storage', () => {
  const model = quad(
    () => -200,
    () => [],
    new Object3D()
  );
  model.step = (_, input) => {
    model.position.fromArray(input.at);
    return '';
  };
  const race = new Race({
    model,
    course: createCourse(new Scene()),
    stored: (key) => (key === 'time.1.v1' ? '40' : 'invalid'),
    persist: () => false
  });
  race.select(0);
  race.start();
  race.step(3, {});
  for (const at of courses[0].points) race.step(1, { at, throttle: 0.5 });
  assert.ok(race.finish);
  assert.equal(race.start({ ready: true, throttle: 0.4 }), 'throttle');
  assert.ok(race.finish);
  assert.equal(race.bestFor(1), 40);
  assert.equal(race.bestFor(2), 0);
  assert.equal(race.bestFor(-1), 0);
  race.select(-1);
  assert.equal(race.bestFor(0), courses[0].points.length);
  race.select(0);
  assert.equal(race.best, courses[0].points.length);
});
