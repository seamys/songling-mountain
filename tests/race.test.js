import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene, Vector3 } from 'three';
import { height } from '../src/world/land.js';
import { quad } from '../src/flight/quad.js';
import { courses, createCourse } from '../src/flight/gates.js';
import { Race } from '../src/flight/race.js';

const hover = { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 };

function setup(level = 0, realPhysics = false) {
  const scene = new Scene();
  const records = new Map();
  const writes = [];
  const model = quad(height, () => [], new Object3D());
  // Keep the real spawn/reset and swept gate tests. Script exact positions
  // for repeatable timing and contacts independent of flight tuning.
  if (!realPhysics)
    model.step = (_, input) => {
      if (input.at) model.position.copy(input.at);
      return input.collision || '';
    };
  const race = new Race({
    model,
    course: createCourse(scene),
    stored: (key) => records.get(key),
    persist(key, value) {
      records.set(key, String(value));
      writes.push(key);
    }
  });
  race.select(level);
  return { scene, race, model, records, writes };
}

function launch(race) {
  assert.equal(race.start(), '');
  const cues = Array.from({ length: 6 }, () => race.step(0.5, hover));
  assert.deepEqual(cues, ['count', 'count', '', 'count', '', 'go']);
  assert.equal(race.phase, 'running');
  assert.equal(race.notice, 'go');
  assert.equal(race.elapsed, 0);
  assert.equal(race.mah, 0);
}

for (const [level, course] of courses.entries()) {
  test(`Course ${level + 1} registers every gate, saves the record and advances to the next course`, () => {
    const { race, model, scene, records } = setup(level);
    assert.deepEqual(model.position.toArray(), course.spawn.slice(0, 3));
    assert.ok(Math.abs(race.track.bearing) < 1e-6);
    assert.equal(race.track.total, course.points.length);
    assert.equal(race.next(), false);
    launch(race);
    for (const [index, point] of course.points.entries()) {
      const start = model.position.clone(),
        end = new Vector3(...point);
      const target = new Vector3();
      for (let frame = 1; frame <= 32; frame++) {
        target.lerpVectors(start, end, frame / 32);
        const cue = race.step(1 / 32, { ...hover, at: target });
        const last = index === course.points.length - 1;
        assert.equal(cue, frame < 32 ? '' : last ? 'finish' : 'gate');
      }
      assert.equal(race.track.passed, index + 1);
    }
    const time = course.points.length;
    assert.equal(race.phase, 'finished');
    assert.equal(race.flying, false);
    assert.equal(race.newBest, true);
    assert.equal(race.best, time);
    assert.equal(records.get('time.' + level + '.v1'), String(time));
    assert.equal(race.step(30, hover), '');
    assert.equal(race.elapsed, time);
    assert.equal(race.next(), true);
    assert.equal(race.level, (level + 1) % courses.length);
    assert.equal(race.phase, 'ready');
    assert.equal(race.track.passed, 0);
    assert.equal(race.elapsed, 0);
    assert.equal(race.best, 0);
    assert.equal(scene.children.length, 1);
    race.unload();
    assert.equal(scene.children.length, 0);
  });
}

test('Pausing freezes the timer and battery usage and preserves gate progress', () => {
  const { race } = setup();
  race.start();
  race.step(1.4, hover);
  race.pause();
  assert.equal(race.phase, 'paused');
  race.step(12, hover);
  assert.equal(race.count, 1.6);
  launch(race);
  race.step(0.25, { ...hover, at: new Vector3(...courses[0].points[0]) });
  assert.equal(race.notice, 'gate');
  const mah = race.mah;
  assert.ok(mah > 0);
  race.pause();
  race.step(12, hover);
  assert.equal(race.elapsed, 0.25);
  assert.equal(race.mah, mah);
  race.start();
  assert.equal(race.phase, 'running');
  race.step(0.75, hover);
  assert.equal(race.elapsed, 1);
  assert.equal(race.notice, '');
  assert.equal(race.track.passed, 1);
  race.reset();
  assert.equal(race.mah, 0);
  assert.equal(race.track.passed, 0);
  assert.equal(race.flying, false);
});

test('Radio starts require low throttle followed by a threshold crossing, including after a pause', () => {
  const { race } = setup();
  const low = { ready: true, throttle: 0.08 };
  assert.equal(race.start({ ready: false }), 'unavailable');
  assert.equal(race.start({ ready: false, lowRequired: true }), 'throttle');
  assert.equal(race.start({ ...low, throttle: 0.09 }), 'throttle');
  assert.equal(race.flying, false);
  race.start(low);
  assert.equal(race.waiting, true);
  assert.equal(race.step(10, { throttle: 0.47 }), '');
  assert.equal(race.count, 3);
  assert.equal(race.step(0.1, hover), 'count');
  assert.equal(race.phase, 'countdown');
  assert.equal(race.step(3, hover), 'go');
  race.step(0.25, hover);
  race.pause();
  assert.equal(race.start({ ...low, throttle: 0.5 }), 'throttle');
  race.start(low);
  assert.equal(race.waiting, true);
  race.step(1, low);
  assert.equal(race.elapsed, 0.25);
  race.step(0.25, hover);
  assert.equal(race.elapsed, 0.5);
});

test('Free flight keeps the selected pad without gates or countdown and racing restores the course spawn', () => {
  const { race, model, scene } = setup(-1);
  race.reset(2);
  race.start();
  assert.equal(race.track, null);
  assert.equal(race.phase, 'running');
  assert.equal(scene.children.length, 0);
  race.step(0.5, hover);
  assert.equal(race.elapsed, 0.5);
  race.select(-1);
  assert.equal(model.pad, 2);
  assert.equal(race.elapsed, 0);
  race.select(1);
  assert.equal(model.pad, 0);
  assert.equal(race.track.total, courses[1].points.length);
  race.select(-1);
  assert.equal(model.pad, 0);
  assert.equal(race.select(999), false);
  assert.equal(race.level, -1);
});

test('Retries update only faster times and each course loads its own record', () => {
  const { race, records, writes } = setup();
  function fly(seconds) {
    launch(race);
    for (const point of courses[0].points) race.step(seconds, { ...hover, at: new Vector3(...point) });
    assert.equal(race.finish, true);
  }
  fly(1);
  fly(1);
  assert.equal(race.newBest, false);
  fly(2);
  assert.equal(race.newBest, false);
  assert.equal(writes.length, 1);
  fly(0.5);
  assert.equal(race.newBest, true);
  assert.deepEqual(writes, ['time.0.v1', 'time.0.v1']);
  records.set('time.1.v1', 'invalid');
  race.select(1);
  assert.equal(race.best, 0);
  race.select(0);
  assert.equal(race.best, courses[0].points.length * 0.5);
});

const lake = courses[0],
  half = lake.width * 0.5;
const at = (x, y, z) => new Vector3(...lake.points[0]).add(new Vector3(x, y, z));

test('Gates reject misses and reverse crossings but accept a fast forward pass on retry', () => {
  const { race, model } = setup();
  launch(race);
  model.position.copy(at(half + 2, 0, 2));
  assert.equal(race.step(0.1, { ...hover, at: at(half + 2, 0, -2) }), 'miss');
  assert.equal(race.notice, 'miss');
  assert.equal(race.track.behind, true);
  assert.equal(race.track.passed, 0);
  race.step(0.1, { ...hover, at: at(0, 0, -2) });
  assert.equal(race.step(0.1, { ...hover, at: at(0, 0, 3) }), 'miss');
  assert.equal(race.track.behind, false);
  assert.equal(race.track.passed, 0);
  assert.equal(race.step(0.1, { ...hover, at: at(0, 0, -5) }), 'gate');
  assert.equal(race.track.passed, 1);
});

test('Rail contacts stop before either upright or crossbar, and the same gate can be retried', () => {
  const { race, model, writes } = setup();
  for (const [from, to] of [
    [at(-half, 0, 3), at(-half, 0, -3)],
    [at(half - 0.1, 0, 3), at(half - 0.1, 0, -3)],
    [at(0, lake.height * 0.5, 2), at(0, lake.height * 0.5, -2)],
    [at(half - 1, 0, 0.1), at(half + 1, 0, 0.1)]
  ]) {
    race.reset();
    launch(race);
    assert.deepEqual(model.position.toArray(), lake.spawn.slice(0, 3));
    model.position.copy(from);
    assert.equal(race.step(0.25, { ...hover, at: to }), 'hit');
    assert.equal(race.phase, 'running');
    assert.equal(race.notice, 'rail');
    assert.equal(race.track.passed, 0);
    assert.equal(race.flying, true);
    const endpoint = model.position.clone();
    assert.ok(endpoint.distanceTo(from) > 0 && endpoint.distanceTo(from) < to.distanceTo(from));
    assert.ok(to.clone().sub(endpoint).dot(endpoint.clone().sub(from)) > 0);
    assert.equal(race.step(0.1, { ...hover, at: from }), '');
    assert.equal(race.step(0.3, { ...hover, at: at(0, 0, 2) }), '');
    assert.equal(race.step(0.25, { ...hover, at: at(0, 0, -0.2) }), 'gate');
    assert.equal(race.track.passed, 1);
    assert.ok(Math.abs(race.elapsed - 0.9) < 1e-9);
  }
  assert.equal(writes.length, 0);
});

test('An obstacle collision takes priority over a gate crossing in the same frame', () => {
  const { race } = setup();
  launch(race);
  assert.equal(race.step(0.25, { ...hover, at: at(0, 0, -1), collision: '碰到障碍物' }), '');
  assert.equal(race.phase, 'running');
  assert.equal(race.elapsed, 0.25);
  assert.equal(race.track.passed, 0);
});

test('Angle mode physics allow a straight pass through the first Mirror Lake gate before landing on water', () => {
  const { race } = setup(0, true);
  launch(race);
  for (let i = 0; i < 600 && !race.track.passed; i++) race.step(1 / 60, { ...hover, pitch: 1 });
  assert.equal(race.track.passed, 1);
  for (let i = 0; i < 240 && race.flying; i++) race.step(1 / 60, { ...hover, throttle: 0 });
  assert.equal(race.phase, 'running');
  assert.equal(race.track.passed, 1);
  const time = race.elapsed,
    used = race.mah;
  const bottom = race.track.distance;
  for (let i = 0; i < 85; i++) race.step(1 / 60, { ...hover, throttle: 1 });
  assert.ok(race.track.distance < bottom);
  assert.ok(race.elapsed > time && race.mah > used);
  assert.equal(race.track.passed, 1);
  race.pause();
  race.start();
  assert.equal(race.count, 0);
  assert.equal(race.track.passed, 1);
  race.reset();
  assert.equal(race.track.passed, 0);
  assert.equal(race.elapsed, 0);
});

test('A real upright strike bounces towards the entry side and leaves the clock running', () => {
  const { model, race } = setup(0, true);
  launch(race);
  model.position.x += half;
  let hit = false;
  for (let i = 0; i < 240; i++) {
    if (race.step(1 / 60, { ...hover, pitch: 1 }) === 'hit') {
      hit = true;
      break;
    }
  }
  assert.ok(hit);
  assert.equal(race.notice, 'rail');
  assert.equal(race.track.passed, 0);
  const z = model.position.z,
    time = race.elapsed;
  assert.ok(z > lake.points[0][2] && z < lake.points[0][2] + 1);
  for (let i = 0; i < 10; i++) race.step(1 / 60, hover);
  assert.ok(model.position.z > z);
  assert.ok(race.flying && race.elapsed > time);
});

test('A grazing wall hit keeps tangential motion without allowing tunnelling', () => {
  const model = quad(
    () => 0,
    () => [],
    new Object3D(),
    (x) => x > 100
  );
  model.reset(0, [98, 12, 80, 0]);
  const controls = { ...hover, roll: 0.34, pitch: 0.8 };
  let hit = false;
  for (let i = 0; i < 300; i++) {
    if (model.step(1 / 60, controls, false)) {
      hit = true;
      break;
    }
  }
  assert.ok(hit);
  const z = model.position.z;
  for (let i = 0; i < 30; i++) {
    model.step(1 / 60, controls, false);
    assert.ok(model.position.x <= 100);
  }
  assert.ok(model.position.z < z - 1);
});

test('An inverted Acro landing levels the quad without resetting its mode, pad or radio', () => {
  const model = quad(
    () => 0,
    () => [],
    new Object3D()
  );
  const race = new Race({ model, course: createCourse(new Scene()) });
  race.select(-1);
  race.reset(2);
  model.position.set(200, 0.18, 200);
  model.level();
  model.rotation.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
  race.start({ ready: true, throttle: 0 });
  race.step(0.03, hover);
  assert.ok(race.flying);
  assert.equal(model.pad, 2);
  assert.equal(model.angle, false);
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(model.rotation).y > 0.99);
  race.step(0.4, { ...hover, throttle: 0.8 });
  assert.ok(model.position.y > 1);
  assert.equal(model.position.x, 200);
});
