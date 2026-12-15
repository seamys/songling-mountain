import * as T from 'three';
import { stream } from '../core/generation.js';
import { waterY, noise } from './height.js';

const { sin, cos, min, max } = Math;
const tau = Math.PI * 2;
// Find the water line on the runtime terrain, including the road cut, so
// dangling boulders and floating reed beds are avoided after terrain edits.
export function bankAt(sample, angle) {
  const dx = 539 * cos(angle),
    dz = 320 * sin(angle);
  let low = 0.46,
    high = 1.48;
  for (let j = 0; j < 15; j++) {
    const m = (low + high) / 2;
    if (sample(-742 + m * dx, -675 + m * dz) < waterY) low = m;
    else high = m;
  }
  return [-742 + low * dx, -675 + low * dz];
}

export function shoreline(scene, sample, assets) {
  const r = stream('shoreline');
  const root = new T.Group();
  root.name = '浅滩与落叶松码头';
  scene.add(root);
  const stone = new T.IcosahedronGeometry(1, 0);
  const stonePos = stone.attributes.position;
  for (let i = 0; i < stonePos.count; i++) {
    const x = stonePos.getX(i),
      z = stonePos.getZ(i);
    stonePos.setY(i, stonePos.getY(i) * (0.91 + 0.24 * noise(x * 2, z * 3)) + 0.2 * z);
  }
  stone.computeVertexNormals();
  const reed = new T.ConeGeometry(0.049, 1, 4);
  reed.translate(0, 0.5, 0);
  const plank = new T.BoxGeometry();
  const boards = new T.MeshLambertMaterial({ map: assets.walnut, color: 0xffffff });
  const uv = plank.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.26, uv.getY(i) * 0.14 + 0.4);
  boards.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying float boardBand;\n' +
      s.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\nboardBand=fract(float(gl_InstanceID)*.618);'
      );
    s.fragmentShader =
      'varying float boardBand;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        'vec3 grain=texture2D(map,vMapUv+vec2(boardBand*.21,boardBand)).rgb;diffuseColor.rgb*=clamp(.48+grain*2.3,.5,1.2);'
      );
  };
  const timber = new T.CylinderGeometry(0.087, 0.105, 1, 10);
  const layers = new Map();
  const mat = new T.MeshLambertMaterial();
  const obj = new T.Object3D();
  function add(geometry, x, y, z, sx, sy, sz, angle, color, light = 1, lean = 0) {
    obj.position.set(x, y, z);
    obj.rotation.set(0, angle, lean, 'YXZ');
    obj.scale.set(sx, sy, sz);
    obj.updateMatrix();
    if (!layers.has(geometry)) layers.set(geometry, []);
    layers.get(geometry).push([obj.matrix.clone(), new T.Color(color).multiplyScalar(light)]);
  }
  for (let index = 0; index < 520; index++) {
    const angle = (tau * (index + r())) / 520;
    const [cx, cz] = bankAt(sample, angle);
    if (Math.abs(sample(cx, cz) - waterY) > 0.2) continue;
    const stonePatch = noise(cx / 31, cz / 29) > 0.015;
    const n = stonePatch ? 12 : 6;
    for (let j = 0; j < n; j++) {
      const x = cx + (r() - 0.5) * 16,
        z = cz + (r() - 0.5) * 12;
      const y = sample(x, z);
      if (y < waterY - 1.8 || y > waterY + 2.7) continue;
      if (stonePatch) {
        const scale = 0.11 + 1.45 * r() ** 3;
        if (y < waterY - scale * 0.62) continue;
        add(
          stone,
          x,
          y - scale * 0.08,
          z,
          scale * (1.1 + r()),
          scale * (0.43 + r() * 0.52),
          scale,
          r() * tau,
          r() > 0.48 ? 0x776e59 : 0x5a5850,
          (y < waterY + 0.26 ? 0.52 : 0.86) + r() * 0.31
        );
      } else if (y > waterY - 0.47 && y < waterY + 0.68) {
        const span = 0.43 + r() * 0.94;
        for (let k = 0; k < 9; k++) {
          const u = x + (r() - 0.5) * 0.8,
            v = z + (r() - 0.5) * 0.8;
          add(
            reed,
            u,
            sample(u, v) - 0.09,
            v,
            1,
            span * (0.64 + r() * 0.51),
            1,
            r() * tau,
            r() < 0.35 ? 0xada065 : 0x6d7635,
            0.6 + r() * 0.46,
            (r() - 0.5) * 0.82
          );
        }
      }
    }
  }

  // A working timber landing on the north shore. All uprights extend to the
  // lake bed. Two beams and individually weathered boards support the deck.
  const [east, north] = bankAt(sample, 4.32);
  const ox = east,
    oz = north - 1.5;
  const surface = max(waterY + 0.76, sample(ox, oz) + 0.13);
  const timberColor = 0x816445;
  for (let i = 0; i < 61; i++) {
    const z = oz + i * 0.25;
    add(
      plank,
      ox,
      surface,
      z,
      2.27 + (r() - 0.5) * 0.05,
      0.105,
      0.239,
      0,
      i % 8 === 0 ? 0x76644e : 0xa1815b,
      0.76 + r() * 0.31
    );
  }
  for (const side of [-1, 1]) {
    const x = ox + side * 0.91;
    add(plank, x, surface - 0.15, oz + 7.5, 0.19, 0.24, 15.19, 0, timberColor);
    for (let i = 0; i <= 6; i++) {
      const z = oz + i * 2.5;
      const base = min(sample(x, z) - 0.56, waterY - 0.25),
        top = surface + 0.41 + r() * 0.33;
      add(timber, x, (base + top) * 0.5, z, 1, top - base, 1, 0, 0x65482e);
      add(timber, x, top - 0.14, z, 1.12, 0.07, 1.12, 0, 0x40443d);
    }
  }
  for (const [geometry, items] of layers) {
    const mesh = new T.InstancedMesh(geometry, geometry === plank ? boards : mat, items.length);
    items.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
  return {
    view: [ox + 5, surface + 2.75, oz + 2.6],
    aim: [ox, surface, oz + 9.7],
    update(p) {
      root.visible = p.y < 940 && Math.hypot(p.x + 742, p.z + 675) < 1490;
    }
  };
}
