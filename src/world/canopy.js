import * as T from 'three';
import { stream } from '../core/generation.js';
import { clearedForWorks } from './yard-plan.js';

// Rebuild two bounded instance buffers as the view moves. The positions come
// from the same planting records as the distant crowns, including their height.
const cell = 40;
const key = (x, z) => x * 65536 + z;
const index = (v) => Math.floor(v / cell);
const count = 2304;
function sprays() {
  const rand = stream('canopy'),
    xyz = [],
    uv = [],
    rgb = [],
    indices = [];
  function leaf(angle, h, reach, spread, rise, t) {
    const x = Math.cos(angle),
      z = Math.sin(angle),
      i = xyz.length / 3;
    for (const [s, d] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1]
    ]) {
      xyz.push(
        x * reach * d - z * s * spread,
        h + d * rise + s * spread * 0.29,
        z * reach * d + x * s * spread
      );
      rgb.push(t * 0.69, t * 0.85, t * 0.77);
      uv.push(0.5 + 0.495 * s, d * 0.99);
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  for (let i = 0; i < 53; i++) {
    const h = 0.16 + (0.817 * (i + rand())) / 53;
    const reach = (1 - h) ** 0.64 * (0.384 + rand() * 0.226);
    leaf(
      i * 2.399 + 0.36 * rand(),
      h,
      reach,
      reach * 0.48,
      reach * (rand() * 0.26 - 0.12),
      0.29 + h * 0.73 + rand() * 0.16
    );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
function crown() {
  const xyz = [],
    rgb = [],
    uv = [],
    indices = [];
  // Curved silhouettes wrap around the trunk, with independently angled
  // sprays extending past them to retain depth when flying along the slope.
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j <= 4; j++) {
      const f = j / 4,
        a = (Math.PI * k) / 3 + (f - 0.5) * 0.89;
      for (const y of [0, 1]) {
        const depth = f - 0.5;
        const edge = Math.abs(depth);
        const tint = (0.49 + 0.6 * y) * (0.84 + edge * 0.48);
        rgb.push(tint * 0.92, tint, tint * (1.1 - y * 0.13));
        xyz.push(
          Math.cos(a) * depth,
          y + edge * (0.074 * Math.sin(k * 3.4 + depth * 5)),
          Math.sin(a) * depth
        );
        uv.push(0.34 + 0.328 * (k === 1 ? 1 - f : f), 0.003 + 0.994 * y);
      }
      const i = xyz.length / 3 - 4;
      if (j) indices.push(i, i + 2, i + 3, i, i + 3, i + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  return geo;
}

export function canopy(scene, forest, sample, assets) {
  const buckets = new Map();
  for (const mesh of forest.children) {
    const packed = mesh.name === '高山群落';
    if (!packed && mesh.name !== '林缘松冠') continue;
    const m = mesh.instanceMatrix.array;
    for (let i = 0; i < m.length; i += 16) {
      const x = m[i + 12],
        z = m[i + 14];
      const id = key(index(x), index(z));
      if (!buckets.has(id)) buckets.set(id, []);
      buckets.get(id).push(x, m[i + 13], z, m[i + 5], m[i], packed);
    }
  }
  const stand = new T.Group();
  stand.name = '近景针叶林';
  scene.add(stand);
  // A flared foot, tapered shaft and textured bark keep the close stems
  // grounded where the drone descends into a previously distant stand.
  const trunk = new T.LatheGeometry(
    [
      [0.051, -0.05],
      [0.031, 0.09],
      [0.021, 0.39],
      [0.003, 0.95]
    ].map(([r, y]) => new T.Vector2(r, y)),
    6
  );
  const uv = trunk.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.092 + 0.041 * uv.getX(i), 0.055 + 0.16 * (Math.round(3 * uv.getY(i)) % 2));
  const batches = [
    [trunk, new T.MeshLambertMaterial({ color: 0xb9c6b8, map: assets.conifers })],
    [
      crown(),
      new T.MeshBasicMaterial({
        map: assets.conifers,
        vertexColors: true,
        side: T.DoubleSide,
        alphaTest: 0.37,
        alphaToCoverage: true
      })
    ],
    [
      sprays(),
      new T.MeshLambertMaterial({
        map: assets.bough,
        side: T.DoubleSide,
        vertexColors: true,
        alphaTest: 0.34,
        alphaToCoverage: true
      })
    ]
  ].map(([geo, mat], i) => {
    const o = new T.InstancedMesh(geo, mat, count);
    o.frustumCulled = false;
    o.receiveShadow = true;
    o.count = 0;
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
     float distanceM=length(cameraPosition-instanceMatrix[3].xyz);
     transformed.xz*=1.-smoothstep(${i === 2 ? '49.,82.' : '98.,126.'},distanceM);
   `
      );
    };
    mat.customProgramCacheKey = () => 'forest-detail-' + i;
    stand.add(o);
    return o;
  });
  const obj = new T.Object3D(),
    tint = new T.Color();
  const previous = new T.Vector3(Infinity, 0, 0);
  const near = new Map();
  let used = 0;
  function place(x, y, z, w, h, angle, d) {
    if (used === count || d > 141 ** 2) return;
    obj.position.set(x, y, z);
    obj.scale.set(w, h, w);
    obj.rotation.y = angle;
    obj.updateMatrix();
    tint.setRGB(0.62 + 0.24 * Math.cos(angle), 0.73 + 0.14 * Math.sin(angle), 0.64);
    for (let j = 0; j < 3; j++) {
      const o = batches[j];
      if (j === 2 && d > 95 ** 2) continue;
      o.setMatrixAt(o.count, obj.matrix);
      o.setColorAt(o.count++, tint);
    }
    used++;
    const id = key(index(x), index(z));
    if (!near.has(id)) near.set(id, []);
    near.get(id).push(x, y, z, w * 0.024 + 0.178, y + h * 0.89);
  }
  function update(p) {
    forest.userData.updateCrowns?.();
    if (p.distanceToSquared(previous) < 8 ** 2) return;
    previous.copy(p);
    for (const o of batches) o.count = 0;
    used = 0;
    near.clear();
    for (let a = index(p.x - 152); a <= index(p.x + 152); a++)
      for (let b = index(p.z - 152); b <= index(p.z + 152); b++) {
        const trees = buckets.get(key(a, b));
        if (!trees) continue;
        for (let i = 0; i < trees.length; i += 6) {
          const x = trees[i],
            z = trees[i + 2],
            h = trees[i + 3],
            w = trees[i + 4],
            cluster = trees[i + 5];
          const dist = (p.x - x) ** 2 + (p.z - z) ** 2 + (p.y - trees[i + 1]) ** 2;
          if (dist > 149 ** 2) continue;
          const phase = x * 0.64 + z * 3.7;
          const n = cluster ? 4 : 1;
          for (let j = 0; j < n; j++) {
            const a = phase + j * 2.39;
            const xx = x + (j ? 0.33 * w * Math.cos(a) : 0),
              zz = z + (j ? 0.34 * w * Math.sin(a) : 0);
            if (clearedForWorks(xx, zz, 3)) continue;
            const size = cluster ? h * (0.48 + 0.27 * (0.5 + 0.5 * Math.cos(a))) : h * 0.86;
            const y = sample(xx, zz) - 0.43;
            place(
              xx,
              y,
              zz,
              cluster ? size * 0.48 : w,
              size,
              a,
              (p.x - xx) ** 2 + (p.z - zz) ** 2 + (p.y - y) ** 2
            );
          }
        }
      }
    stand.visible = used > 0;
    for (const o of batches)
      if (o.count) {
        for (const attr of [o.instanceMatrix, o.instanceColor]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, o.count * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
  }
  function solid(x, y, z) {
    for (let i = index(x - 0.95); i <= index(x + 0.95); i++)
      for (let j = index(z - 0.95); j <= index(z + 0.95); j++) {
        const trees = near.get(key(i, j));
        if (trees)
          for (let k = 0; k < trees.length; k += 5) {
            if (y < trees[k + 1] || y > trees[k + 4]) continue;
            if ((x - trees[k]) ** 2 + (z - trees[k + 2]) ** 2 < trees[k + 3] ** 2) return true;
          }
      }
    return false;
  }
  return { update, solid };
}
