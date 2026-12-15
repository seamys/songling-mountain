import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import * as T from 'three';
import { height, avoid } from '../src/world/land.js';
import { undergrowth } from '../src/world/undergrowth.js';

test('Nearby shelter trees stand on a sloping surface with fixed branch geometry and bounded draws', async (t) => {
  const { outputFiles } = await build({
    write: false,
    bundle: true,
    format: 'esm',
    platform: 'node',
    entryPoints: ['src/world/timberline.js'],
    plugins: [
      {
        name: 'stub-images',
        setup(api) {
          api.onLoad({ filter: /resources\.js$/ }, () => ({ contents: 'export const url=key=>key;' }));
        }
      }
    ]
  });
  const { shelter } = await import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
  );
  const forest = new T.Group(),
    tex = new T.Texture();
  shelter(forest, height, avoid, { conifers: tex, juniper: tex, bough: tex });
  const trunks = forest.getObjectByName('林缘树干');
  const feet = trunks.userData.feet;
  const fixed = forest.children.filter((m) => !m.geometry.attributes.offsetSpray);
  const size = fixed.reduce((total, m) => total + m.geometry.index.count / 3, 0);
  t.diagnostic(`${feet.length} trees, ${size} triangles, ${fixed.length} draws`);
  assert.ok(feet.length > 200);
  assert.ok(size < 85000 && fixed.length <= 4);
  const distant = forest.children.filter((m) => m.geometry.attributes.offsetSpray);
  assert.equal(distant.length, 4);
  for (const mesh of distant) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 4) assert.ok(Math.hypot(p.getX(i) + 11, p.getZ(i) - 1) >= 48.999);
  }
  const incline = (x, z) => 0.38 * x - 0.52 * z;
  undergrowth(forest, incline);
  const shade = forest.getObjectByName('林缘根荫');
  const p = shade.geometry.attributes.position;
  assert.ok(p.count >= feet.length * 10);
  for (let i = 0; i < p.count; i++)
    assert.ok(Math.abs(p.getY(i) - incline(p.getX(i), p.getZ(i)) - 0.012) < 0.0001);
});
