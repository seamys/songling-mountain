import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { walk, cadence } from '../src/player/moves.js';
import { bootHeight, contact, createBalance, rollDistance, runningFoot } from '../src/player/run.js';

const speed = 3.989,
  rate = cadence(speed),
  stride = speed / rate;
const flat = () => 0;
test('A running boot rolls without sliding during stance and retracts before landing', () => {
  assert.ok(rate * 120 > 175 && rate * 120 < 185);
  const end = runningFoot(1, stride),
    start = runningFoot(0, stride);
  end.forEach((value, i) => assert.ok(Math.abs(start[i] - value) < 1e-7));
  const delta = 0.00001;
  for (const t of [0, contact]) {
    const before = runningFoot(t ? t - delta : 1 - delta, stride);
    const center = runningFoot(t, stride);
    const after = runningFoot(t + delta, stride);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(after[i] + before[i] - 2 * center[i]) / delta < 0.04);
  }
  for (let n = 0; n < 180; n++) {
    const f = (contact * n) / 180;
    const [z, h, p] = runningFoot(f, stride);
    assert.equal(h, 0);
    assert.ok(Math.abs(f * stride + z - rollDistance(p) - 0.289) < 1e-6);
  }
});

test('The resident rig extends behind the pelvis and stays within limb reach throughout a full stride', async () => {
  // Load the same rig as the browser. The geometry test never requests image files.
  const { outputFiles } = await build({
    write: false,
    bundle: true,
    format: 'esm',
    platform: 'node',
    stdin: {
      resolveDir: process.cwd(),
      contents: `export {createPerson} from './src/player/person.js';
     export {Vector3,TextureLoader,Texture} from 'three';`
    },
    plugins: [
      {
        name: 'no-textures',
        setup(api) {
          api.onLoad({ filter: /resources\.js$/ }, () => ({ contents: 'export const url=key=>key;' }));
        }
      }
    ]
  });
  const { createPerson, Vector3, Texture, TextureLoader } = await import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
  );
  TextureLoader.prototype.load = () => new Texture();
  const actor = createPerson();
  const p = (name) => actor.B[name + '.L'].position;
  const hip = [],
    head = [],
    thigh = [];
  for (let n = 0; n < 240; n++) {
    const f = n / 240,
      F = walk(n / (240 * rate), speed, f, 0, flat);
    actor.pose(F);
    const ankle = p('foot'),
      wrist = p('wrist');
    assert.ok(ankle.distanceTo(new Vector3(...F.feet[0])) < 0.0001);
    assert.ok(wrist.distanceTo(new Vector3(...F.run.arms[0]).add(p('upperarm01'))) < 0.0001);
    const knee = p('lowerleg01');
    const leg = knee.clone().sub(p('upperleg01'));
    thigh.push(Math.atan2(leg.z, -leg.y));
    const flexion = leg.angleTo(ankle.clone().sub(knee));
    assert.ok(flexion < 2.28 && flexion > 0.17);
    hip.push(F.hip[1]);
    head.push(actor.B.head.position.y);
  }
  const range = (a) => Math.max(...a) - Math.min(...a);
  assert.ok(range(hip) > 0.045 && range(head) < 0.085);
  assert.ok(Math.min(...thigh) < -0.25 && Math.max(...thigh) > 0.94);
});

test('First-person lateral and backwards running retarget ankle height to the new sole angle', () => {
  for (const [x, z] of [
    [1, 0],
    [0, -1],
    [-1, 0]
  ]) {
    const balance = createBalance(),
      dt = 1 / 120,
      root = { x: 0, z: 0 };
    const delta = { x: x * speed * dt, z: z * speed * dt };
    for (let n = 0; n < 130; n++) {
      root.x += delta.x;
      root.z += delta.z;
      const phase = (n * dt * rate) % 1;
      const F = walk(n * dt, speed, phase, 0, flat);
      balance.pose(F, dt, phase, speed, root, 0, 0, flat, delta, true);
      for (let i = 0; i < 2; i++) {
        const foot = F.feet[i],
          gap = foot[1] - bootHeight(foot[3]);
        assert.ok(gap >= -1e-6);
        if ((phase + i * 0.5) % 1 < contact) assert.ok(gap < 1e-5);
      }
    }
  }
});
