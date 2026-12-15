import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { height, roadMap, waterY } from '../src/world/height.js';
import { viaduct, viaductCourse, viaductPad } from '../src/world/viaduct.js';

const build = () => {
  const scene = new T.Scene();
  return { ...viaduct(scene, height), root: scene.children[0] };
};
const path = [viaductCourse.spawn, ...viaductCourse.points].map((p) => new T.Vector3(...p));
test('West viaduct is deterministic and draws only structural members at a distance', () => {
  const { root, update } = build();
  const again = build().root;
  assert.equal(root.children.length, again.children.length);
  root.children.forEach((m, i) => {
    assert.ok(m.isInstancedMesh);
    assert.deepEqual(m.instanceMatrix.array, again.children[i].instanceMatrix.array);
    assert.deepEqual(m.instanceColor.array, again.children[i].instanceColor.array);
    assert.ok(m.instanceMatrix.array.every(Number.isFinite));
  });
  const budget = (p) => {
    update(p);
    const batches = root.children.filter((m) => m.visible);
    const triangles = batches.reduce(
      (total, m) =>
        total + (m.count * (m.geometry.index?.count ?? m.geometry.attributes.position.count)) / 3,
      0
    );
    return { calls: batches.length, triangles };
  };
  for (const p of path) {
    const b = budget(p);
    assert.ok(b.calls <= 16 && b.triangles <= 76000);
  }
  const near = budget(path[0]);
  const far = budget(new T.Vector3(0, 1, 0));
  assert.ok(near.triangles > far.triangles * 3);
  assert.ok(far.calls === 1 && far.triangles <= 6000);
  assert.deepEqual(budget(new T.Vector3(5000, 350, 5000)), { calls: 0, triangles: 0 });
  assert.deepEqual(budget(path[0]), near);
});

test('Both straight legs and banked turns clear the trusses, deck, piers, lake and banks', () => {
  const { solid } = build();
  const [, x, z, , lift] = viaductPad;
  assert.ok(height(x, z) < waterY);
  assert.equal(solid(x, waterY + lift, z), false);
  assert.equal(viaductCourse.points.length, 18);
  const linear = new T.CurvePath();
  for (let i = 1; i < path.length; i++) linear.add(new T.LineCurve3(path[i - 1], path[i]));
  const up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3(),
    right = new T.Vector3(),
    top = new T.Vector3(),
    p = new T.Vector3();
  for (const route of [linear, new T.CatmullRomCurve3(path)]) {
    const points = route.getSpacedPoints(1800);
    for (let k = 1; k < points.length; k++) {
      dir.subVectors(points[k], points[k - 1]).normalize();
      right.crossVectors(dir, up).normalize();
      top.crossVectors(right, dir).normalize();
      for (let i = -1; i < 8; i++) {
        const r = i === -1 ? 0 : 2.5;
        const a = (Math.PI * i) / 4;
        p.copy(points[k])
          .addScaledVector(right, r * Math.cos(a))
          .addScaledVector(top, r * Math.sin(a));
        assert.ok(p.y > Math.max(waterY, height(p.x, p.z)) + 0.178);
        assert.equal(solid(p.x, p.y, p.z), false);
      }
    }
  }
});

test('Deck, diagonal steel, upper portals, parapets and the central pier have distinct contact volumes', () => {
  const { solid } = build();
  const hit = (x, y, s) => solid(-1020 + x, waterY + 21.4 + y, -355 - s);
  assert.ok(hit(0, -0.62, 106));
  assert.ok(hit(6.47, 1.1, 100));
  assert.ok(hit(5.24, 5.825, 73 + 35 / 6));
  assert.ok(!hit(5.24, 5.825, 75));
  assert.ok(hit(0, 11.65, 73));
  assert.ok(!hit(0, 6, 73));
  assert.ok(hit(0, -12, 288));
  assert.ok(!hit(0, -12, 295));
  assert.ok(hit(0, -12, 288 + 2));
  assert.ok(!hit(8, -12, 288));
  for (const point of roadMap) assert.ok(!solid(point.x, height(point.x, point.z) + 1, point.z));
});

test('All gate frames and their side pennants fit the openings at the local turn angle', () => {
  const { solid } = build();
  const up = new T.Vector3(0, 1, 0);
  const tube = 0.054 * viaductCourse.height;
  const w = viaductCourse.width / 2 + tube;
  const h = viaductCourse.height / 2 + tube;
  for (let i = 1; i < path.length; i++) {
    const center = path[i];
    const forward = center
      .clone()
      .sub(path[i - 1])
      .normalize();
    if (i < path.length - 1) forward.add(path[i + 1].clone().sub(center).normalize()).normalize();
    const right = new T.Vector3().crossVectors(forward, up).normalize();
    const vertical = new T.Vector3().crossVectors(right, forward).normalize();
    function check(x, y) {
      const p = center.clone().addScaledVector(right, x).addScaledVector(vertical, y);
      assert.equal(solid(p.x, p.y, p.z), false, 'Gate ' + i);
    }
    for (const sign of [-1, 1]) {
      for (let j = -20; j <= 20; j++) {
        const u = j / 20;
        check(sign * w, h * u);
        check(w * u, sign * h);
        check(sign * (w + 3.9 * tube), 4 * tube * u);
      }
    }
  }
});
