import test from 'node:test';
import assert from 'node:assert/strict';
import { stickResponse } from '../src/flight/settings.js';
import { aircraft } from '../src/flight/aircraft.js';
import { defaults } from '../src/flight/profile.js';

test('ACRO preview follows the same linear and cubic blend at every stick position', () => {
  for (const tune of [defaults, ...aircraft, { expo: 0, rate: 1000 }, { expo: 80, rate: 200 }]) {
    const { path, y, mid } = stickResponse(tune);
    const [x0, y0, x1, y1, x2, y2, x3, y3] = path.slice(1).split(/[ C]/).map(Number);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const bezier = (a, b, c, d) =>
        (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
      const value = ((100 - tune.expo) * t + tune.expo * t ** 3) / 100;
      assert.ok(Math.abs((bezier(x0, x1, x2, x3) - 8) / 132 - t) < 1e-8);
      const graphY = bezier(y0, y1, y2, y3);
      assert.ok(Math.abs((75 - graphY) / 68 - value) < 1e-8);
      if (t === 0.5) {
        assert.ok(Math.abs(graphY - y) < 1e-8);
        assert.equal(mid, Math.round(tune.rate * value));
      }
    }
  }
});
