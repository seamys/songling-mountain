import test from 'node:test';
import assert from 'node:assert/strict';
import { createJourney, steps } from '../src/player/journey.js';
import { defaults, normalizeSettings, preferences } from '../src/player/preferences.js';

function fixture(value) {
  const events = [];
  const options = {
    read: () => value,
    write: (s) => {
      value = s;
    },
    onChange: (detail) => events.push(detail)
  };
  return { events, load: () => createJourney(options) };
}
test('The tour needs actual completed actions and forward travel before a first gate counts', () => {
  const { load, events } = fixture();
  const j = load();
  assert.equal(j.start(), 'fire');
  j.seated('床');
  j.event('gate');
  j.event('rise');
  assert.equal(j.step, 0);
  j.seated('炉边沙发');
  j.event('rise');
  assert.equal(j.goal, 'porch');
  j.event('inside');
  assert.equal(j.step, 2);
  j.event('door');
  j.event('inside');
  assert.equal(j.goal, 'car');
  j.board();
  j.drive(1.99);
  j.drive(-9);
  j.drive(Infinity);
  j.event('exit');
  assert.equal(j.step, 5);
  j.drive(0.08);
  j.event('exit');
  assert.equal(j.step, 7);
  j.event('gate');
  j.event('gate');
  j.event('finish');
  assert.equal(events.filter((x) => x.completed).length, 1);
  assert.ok(j.done && !j.active);
  assert.equal(j.journal.size, 6);
  const later = load();
  assert.ok(later.done);
  assert.equal(later.start(), 'fire');
  assert.equal(later.step, 0);
  assert.deepEqual(later.journal, j.journal);
});
test('A suspended tour keeps its checkpoint while the journal accepts independent discoveries', () => {
  const { load } = fixture();
  const j = load();
  j.start();
  j.seated('炉边沙发');
  j.stop();
  j.event('rise');
  j.seated('工作台木椅');
  j.event('photo');
  const next = load();
  assert.equal(next.step, 1);
  assert.deepEqual([...next.journal].sort(), ['fire', 'photo', 'studio']);
  assert.equal(next.start(), 'fire');
  next.seated('炉边沙发');
  next.event('rise');
  assert.equal(next.step, 2);
});
test('Damaged or blocked browser storage cannot prevent progress', () => {
  const j = fixture(
    JSON.stringify({ step: steps.length + 1, journal: ['door', 'door', 'corrupt'] })
  ).load();
  assert.equal(j.step, 0);
  assert.deepEqual([...j.journal], ['door']);
  const denied = () => {
    throw Error('blocked');
  };
  const temp = createJourney({ read: denied, write: denied });
  temp.start();
  temp.seated('炉边沙发');
  assert.ok(!temp.persistent);
  assert.equal(temp.step, 1);
});
test('Preferences reject invalid modes and non-boolean toggles and clamp both sliders', () => {
  assert.deepEqual(normalizeSettings(null), defaults);
  const supplied = normalizeSettings({
    volume: -2,
    sensitivity: 301.2,
    quality: 'toString',
    first: 1,
    invert: true,
    tips: false
  });
  assert.deepEqual(supplied, { ...defaults, volume: 0, sensitivity: 200, invert: true, tips: false });
  const settings = preferences();
  assert.equal(settings.save({ quality: 'smooth' }), false);
  assert.equal(settings.value.quality, 'smooth');
});
