import test from 'node:test';
import assert from 'node:assert/strict';
import { destinations, locationOnPlan } from '../src/ui/plan.js';
import { stops, placeName } from '../src/player/hud.js';
import { driveway } from '../src/player/driving.js';

test('Every walkable stop has a unique map destination and matches its displayed room', () => {
  const ids = destinations.map(([id]) => id);
  assert.deepEqual(ids.sort(), Object.keys(stops).sort());
  for (const [id, title, activity] of destinations) {
    assert.ok(title && activity);
    if (id === 'car') continue;
    const [x, z] = stops[id];
    const name = placeName('walk', x, z);
    const state = locationOnPlan(x, z, driveway.x, driveway.z, name);
    assert.ok(state.here && state.parked && state.inDriveway, id);
    assert.equal(state.id, id);
    assert.equal(state.name, name);
  }
});

test('Map tracks a relocated vehicle and never marks an empty driveway as the car stop', () => {
  const { x, z } = driveway;
  const empty = locationOnPlan(x, z, x + 1800, z, '车道');
  assert.equal(empty.inDriveway, false);
  assert.equal(empty.parked, false);
  assert.equal(empty.distance, '1.8 km');
  assert.equal(empty.id, undefined);
  const nearby = locationOnPlan(x + 5, z, x + 6, z);
  assert.equal(nearby.inDriveway, false);
  assert.equal(nearby.parked, true);
  assert.equal(nearby.id, 'car');
  const travelling = locationOnPlan(x + 1798, z, x + 1800, z);
  assert.equal(travelling.here, false);
  assert.equal(travelling.id, 'car');
  assert.equal(travelling.distance, '2 m');
});
