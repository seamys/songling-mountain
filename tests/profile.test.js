import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D, PerspectiveCamera } from 'three';
import { aircraft as catalog } from '../src/flight/aircraft.js';
import { defaults, normalizeProfile, packVoltage } from '../src/flight/profile.js';
import { readouts } from '../src/flight/osd.js';
import { quad } from '../src/flight/quad.js';
import { Race } from '../src/flight/race.js';

const hover = { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 };
const close = (a, b, tolerance = 1e-8) =>
  assert.ok(Math.abs(a - b) < tolerance, a + ' differs from ' + b);

function aircraft(profile) {
  const model = quad(
    () => 0,
    () => [],
    new Object3D()
  );
  if (profile) model.configure(profile);
  model.reset(0, [500, 1000, 500, 0]);
  return model;
}

test('Settings sanitize malformed storage, parse controls, clamp bounds and quantize capacity', () => {
  for (const value of [
    undefined,
    null,
    {},
    'x',
    [],
    { size: 4, cells: 5, capacity: NaN, tilt: '', fov: false, rate: Infinity, expo: [] }
  ]) {
    assert.deepEqual(normalizeProfile(value), defaults);
  }
  const settings = normalizeProfile({
    size: '3.5',
    cells: '4',
    capacity: '873',
    tilt: -30,
    fov: 300,
    rate: 48,
    expo: 95,
    extra: true
  });
  assert.deepEqual(settings, {
    size: 3.5,
    cells: 4,
    capacity: 850,
    tilt: -20,
    fov: 115,
    rate: 200,
    expo: 80
  });
  assert.deepEqual(normalizeProfile(settings), settings);
  assert.deepEqual(
    normalizeProfile({ size: 10, cells: 8, capacity: 1e9, tilt: 60, fov: 2, rate: 1050, expo: -1 }),
    { size: 10, cells: 8, capacity: 6000, tilt: 55, fov: 65, rate: 1000, expo: 0 }
  );
  assert.equal(normalizeProfile({ capacity: -50 }).capacity, 450);
});

test('Camera preview changes the vertical lens and mounting angle without moving or restarting the aircraft', () => {
  const model = aircraft();
  const camera = new PerspectiveCamera(50, 4 / 3);
  model.step(0.2, { ...hover, pitch: 0.5 }, true);
  const position = model.position.clone(),
    rotation = model.rotation.clone();
  const before = model.render(camera);
  assert.equal(before.tilt, 6);
  assert.equal(camera.fov, 83);
  model.configure({ tilt: 25, fov: 108 });
  const after = model.render(camera);
  assert.equal(after.elapsed, before.elapsed);
  assert.ok(model.position.equals(position) && model.rotation.equals(rotation));
  close((camera.quaternion.angleTo(rotation) * 180) / Math.PI, 25);
  assert.equal(camera.fov, 108);
  close(camera.projectionMatrix.elements[5], 1 / Math.tan((Math.PI * 108) / 360));
  assert.equal(model.adjust(32), 55);
  assert.equal(model.adjust(-98), -20);
  model.reset();
  assert.equal(model.tilt, -20);
});

test('A smaller frame banks more quickly while a larger one carries more speed', () => {
  const small = aircraft({ size: 3 }),
    large = aircraft({ size: 10 });
  const camera = new PerspectiveCamera();
  const bank = (model) => Math.abs(model.render(camera).roll);
  const apply = (dt) => {
    for (const model of [small, large]) model.step(dt, { ...hover, roll: 1 }, true);
  };
  apply(0.08);
  assert.ok(bank(small) > bank(large));
  apply(3);
  assert.ok(small.render(camera).speed < large.render(camera).speed);
});

test('ACRO follows the requested peak rate and expo softens the middle of the stick', () => {
  function angularSpeed(profile, roll, radio = true) {
    const model = aircraft(profile);
    model.level();
    const control = { ...hover, roll };
    model.step(0.7, control, radio);
    const last = model.rotation.clone();
    model.step(0.01, control, radio);
    return (model.rotation.angleTo(last) * 180) / Math.PI / 0.01;
  }
  close(angularSpeed(undefined, 1), 534, 1e-5);
  close(angularSpeed(undefined, 1, false), 164, 1e-5);
  close(angularSpeed({ rate: 850, expo: 80 }, 1), 850, 1e-5);
  close(angularSpeed({ rate: 640, expo: 0 }, 0.5), 320, 1e-5);
  close(angularSpeed({ rate: 640, expo: 80 }, 0.5), 128, 1e-5);
});

test('Battery drain scales with frame and pack, respects capacity and resets on retry', () => {
  function flight(profile, dt = 10) {
    const model = aircraft(profile);
    const race = new Race({ model, course: { reset() {} } });
    if (profile) race.configure(profile);
    race.select(-1);
    race.start();
    race.step(dt, hover);
    return race;
  }
  const baseline = flight().mah;
  close(baseline, ((1.15 + 34 * 0.25) * 10) / 3.6);
  close(flight(defaults).mah, baseline);
  close(flight({ cells: 3 }).mah, 2 * baseline);
  assert.ok(flight({ size: 7 }).mah > baseline);
  assert.ok(flight({ capacity: 2800 }).mah / 2800 < baseline / 1400);
  const race = flight({ capacity: 450, size: 10, cells: 3 }, 60);
  assert.equal(race.mah, 450);
  race.reset();
  assert.equal(race.mah, 0);
});

test('OSD voltage, sag and low battery warning use the same series cell count', () => {
  assert.equal(packVoltage(defaults, 0, 0), 25.2);
  assert.equal(packVoltage(defaults, 1400, 1), 19.8);
  for (const cells of [3, 4, 6, 8]) {
    const profile = normalizeProfile({ cells, capacity: 2000 });
    const voltage = packVoltage(profile, 1000, 0);
    close(voltage / cells, 4.2 - 0.75 / 2);
    assert.ok(packVoltage(profile, 1000, 0.5) < voltage);
    const labels = (perCell) =>
      readouts(
        { elapsed: 0 },
        { cells, run: true, voltage: cells * perCell, signal: 100, throttle: 0, mah: 0 }
      ).map((row) => row[2]);
    assert.ok(labels(4.1).includes('#4.10V'));
    assert.ok(!labels(3.5).includes('LOW BATTERY'));
    assert.ok(labels(3.49).includes('LOW BATTERY'));
  }
});

test('Aircraft catalog preserves per-model settings and rejects mismatched hardware', () => {
  assert.equal(new Set(catalog.map((p) => p.id)).size, catalog.length);
  for (const p of catalog) {
    const settings = normalizeProfile({ aircraft: p.id });
    assert.equal(settings.aircraft, p.id);
    for (const key of Object.keys(defaults)) assert.equal(settings[key], p[key]);
    assert.deepEqual(normalizeProfile(settings), settings);
    assert.equal(normalizeProfile({ ...settings, tilt: 5 }).aircraft, p.id);
    assert.equal(normalizeProfile({ ...settings, size: p.size === 5 ? 3 : 5 }).aircraft, undefined);
    assert.equal(normalizeProfile({ ...settings, cells: p.cells === 6 ? 4 : 6 }).aircraft, undefined);
    close(packVoltage(settings, 0, 0), 4.2 * p.cells);
  }
  assert.deepEqual(normalizeProfile({ aircraft: 'missing' }), defaults);
});

test('Airframes of equal size have distinct response even with the same stick curve', () => {
  const camera = new PerspectiveCamera();
  function roll(id) {
    const model = aircraft({ aircraft: id, rate: 600, expo: 30 });
    model.step(0.08, { ...hover, roll: 1 }, true);
    return Math.abs(model.render(camera).roll);
  }
  assert.ok(roll('x-knight') > roll('evoque-f5'));
});
