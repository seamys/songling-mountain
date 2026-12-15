import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { cullForest } from '../src/world/forest-culling.js';
import { grove } from '../src/world/grove.js';
import { height, avoid } from '../src/world/land.js';
import { summit } from '../src/world/summit.js';

function camera(position, target, fov) {
  const view = new T.PerspectiveCamera(fov, 16 / 9, 0.046, 47000);
  view.position.fromArray(position);
  view.lookAt(...target);
  view.updateMatrixWorld();
  return view;
}

test('opposite views keep colors, edge instances, offscreen casters and collision transforms', () => {
  const scene = new T.Scene(),
    forest = new T.Group();
  scene.add(forest);
  forest.position.x = 20;
  forest.updateMatrixWorld();
  const positions = [
    [0, 0, 5],
    [0, 0, -5],
    [0, 0, 7],
    [0, 0, -7],
    [0, 5.25, -5]
  ];
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), positions.length);
  forest.add(mesh);
  positions.forEach((p, i) => {
    mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(...p));
    mesh.setColorAt(i, new T.Color(i, 0, 0));
  });
  cullForest(scene, forest, [mesh]);
  const forward = camera([20, 0, 0], [20, 0, -1], 90);
  const reverse = camera([20, 0, 0], [20, 0, 1], 90);
  function instances() {
    const ids = [];
    for (let i = 0; i < mesh.count; i++) {
      const m = new T.Matrix4(),
        color = new T.Color();
      mesh.getMatrixAt(i, m);
      mesh.getColorAt(i, color);
      assert.deepEqual(m.elements.slice(12, 15), positions[color.r]);
      ids.push(color.r);
    }
    return ids.sort();
  }
  function draw(view, expected) {
    scene.onBeforeRender(null, scene, view, null);
    // Shadow passes precede the camera draw, with the complete instance set.
    assert.deepEqual(instances(), [0, 1, 2, 3, 4]);
    mesh.onBeforeRender();
    assert.deepEqual(instances(), expected);
    mesh.onAfterRender();
    assert.deepEqual(instances(), [0, 1, 2, 3, 4]);
  }
  draw(forward, [1, 3, 4]);
  const version = mesh.instanceMatrix.version;
  draw(forward, [1, 3, 4]);
  assert.equal(mesh.instanceMatrix.version, version);
  draw(reverse, [0, 2]);
  draw(forward, [1, 3, 4]);
});

// Trees are generated from a fixed seed. Only the paint operations on the
// procedural textures need stubbing for a headless geometry budget check.
function makeForest(scene) {
  const context = new Proxy(
    { createRadialGradient: () => ({ addColorStop() {} }) },
    {
      get: (target, key) => target[key] ?? (() => {})
    }
  );
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    const texture = new T.Texture();
    return grove(
      scene,
      height,
      avoid,
      { bough: texture, granite: texture, conifers: texture },
      summit(scene, height)
    );
  } finally {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  }
}

test('forest geometry budget covers indoor, outdoor and FPV cameras without extra draws', (t) => {
  const scene = new T.Scene(),
    forest = makeForest(scene);
  forest.updateMatrixWorld();
  const views = {
    studio: camera([0, 1.623, 5], [0, 1.52, 0], 39.48),
    entrance: camera([-17.6, 4.5, 24], [-8, 1.5, 7.7], 48),
    villa: camera([-31, 7, -26], [-10.8, 1.24, 2], 40),
    fpv: camera([-7, 17, 13], [-7, 17, -5], 83)
  };
  for (const [label, view] of Object.entries(views)) {
    const projection = new T.Matrix4().multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
    const frustum = new T.Frustum().setFromProjectionMatrix(projection);
    let full = 0,
      visible = 0,
      draws = 0;
    scene.onBeforeRender(null, scene, view, null);
    for (const mesh of forest.children) {
      if (!mesh.intersectsFrustum(frustum)) continue;
      const triangles = (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
      full += triangles * mesh.count;
      mesh.onBeforeRender();
      visible += triangles * mesh.count;
      if (mesh.count > 0) draws++;
      mesh.onAfterRender();
      assert.equal(mesh.count, mesh.instanceMatrix.count);
    }
    t.diagnostic(`${label}: ${full} → ${visible} triangles, ${draws} draws`);
    assert.ok(visible > 0 && visible < full * 0.7);
    assert.ok(draws <= 47);
  }
});
