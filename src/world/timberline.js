import { clearedForWorks } from './yard-plan.js';
import { stream } from '../core/generation.js';
import * as T from 'three';
import { url } from '../core/resources.js';
import { noise } from './land.js';
export function loadAssets(onready) {
  const assets = {},
    loader = new T.TextureLoader(),
    nodes = ['bough', 'juniper', 'conifers', 'granite-sierra', 'granite', 'walnut'];
  let pending = nodes.length;
  const done = () => {
    if (!--pending) onready();
  };
  for (const name of nodes) {
    const tex = loader.load(url('world/' + name + '.webp'), done, undefined, done);
    tex.colorSpace = T.SRGBColorSpace;
    if (name === 'granite') tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
    tex.anisotropy = 4;
    assets[name] = tex;
  }
  return assets;
}
export function shelter(root, height, avoid, images) {
  const rand = stream('timberline'),
    R = (a, b) => a + (b - a) * rand(),
    C = new T.Color();
  // A secondary layer of sunlit needle sprays. Wide trunks are offset in the atlas.
  for (let species = 0; species < 4; species++) {
    const map = species === 3 ? images.juniper : images.conifers,
      [u0, u1, stem] = [
        [0.001, 0.338, 0.113],
        [0.339, 0.671, 0.51],
        [0.672, 0.999, 0.842],
        [0.009, 0.991, 0.407]
      ][species];
    const position = [],
      uv = [],
      color = [],
      index = [],
      offset = [];
    function plant(x, z, h, w, shade, mirror = 1, angle = 0, dy = 0) {
      const y = height(x, z) - 0.18 - h * 0.025 + dy,
        idx = position.length / 3;
      const lean = R(-0.063, 0.063),
        s = 0.85 + rand() * 0.35;
      if (clearedForWorks(x, z, w * 0.55)) return;
      for (let i = 0; i < 4; i++) {
        let u = i % 2 ? u1 : u0,
          t = i < 2 ? 0 : 1;
        position.push(x, y, z);
        uv.push(u, 0.004 + 0.99 * t);
        offset.push((((u - stem) / (u1 - u0)) * mirror + t * lean) * w, t * h, angle);
        C.setRGB(species === 3 ? 0.699 : 0.921, s * 1.084, 0.964 * s).multiplyScalar(
          shade * (t ? 1 : 0.228)
        );
        color.push(C.r, C.g, C.b);
      }
      index.push(idx, idx + 1, idx + 2, idx + 2, idx + 1, idx + 3);
    }
    if (species === 3) {
      plant(-6.31, -10.86, 10.1, 6.07, 0.745, 1, 0.21);
      plant(8.42, -8.34, 11.83, 6.75, 0.912, -1, -0.29);
    }
    if (species === 1) plant(-5.73, -22.24, 13.13, 6.64, 1.82, -1, 0.19);
    if (species === 2) plant(-6.48, -14.62, 13.84, 7.48, 0.73, 1, -0.14);
    if (species === 0) plant(-11.72, -13.87, 14.92, 6.47, 0.578, 1, 0.16);
    for (let i = 0; i < 144; i++) {
      const z = R(15.2, 67),
        x = R(-66, 43);
      if (avoid(x, z, 1.1) || Math.hypot(x + 17, z - 24) < 4.5 || (z < 24 && x > -20 && x < -6))
        continue;
      const h = R(6.8, species === 3 ? 12 : 22),
        w = h * R(0.293, 0.524);
      plant(x, z, h, w, R(0.31, 0.98), rand() < 0.37 ? 1 : -1, R(-0.28, 0.28));
    }
    for (let i = 0; i < 54; i++) {
      const z = R(-21, 15),
        x = rand() < 0.5 ? R(-56, -33) : R(14, 49);
      if (avoid(x, z, 1.2)) continue;
      let h = R(6, 21);
      plant(x, z, h, h * R(0.25, 0.49), R(0.31, 0.92), rand() < 0.5 ? 1 : -1, R(-0.44, 0.44));
    }
    for (let i = 0; i < 5000; i++) {
      let s = R(-1.12, 1.46),
        d = R(133, 2470),
        x = d * s,
        z = -d;
      if (avoid(x, z, 2) || noise(x * 0.0078, z * 0.016) + rand() < 0.34) continue;
      const h = R(4.3, 15.6) * (d > 1370 ? 0.68 : 1);
      if ((height(x, z) + h) / d > 0.186 && Math.abs(s - 0.061) < 0.066) continue;
      plant(x, z, h, h * R(0.348, 0.79), R(0.7, 1.22), rand() < 0.54 ? 1 : -1, R(-0.24, 0.24));
    }
    if (species !== 0)
      for (let k = 0; k < 93; k++) {
        const z = R(-103, -33),
          x = R(-0.49, 0.77) * (5 - z);
        if (avoid(x, z, 1.9) || noise(x * 0.072, z * 0.09) < -0.08) continue;
        const h = R(2.91, 11.71);
        if ((height(x, z) + h) / (5 - z) > 0.039) continue;
        plant(x, z, h, h * R(0.4, 0.568), R(0.34, 0.61), rand() < 0.57 ? 1 : -1, R(-0.28, 0.28));
      }
    let g = new T.BufferGeometry();
    for (const [key, arr, len] of [
      ['position', position, 3],
      ['uv', uv, 2],
      ['color', color, 3],
      ['offsetSpray', offset, 3]
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(arr, len));
    g.setIndex(index);
    const m = new T.MeshBasicMaterial({
      map,
      vertexColors: true,
      side: T.DoubleSide,
      alphaTest: 0.36,
      alphaToCoverage: true
    });
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'attribute vec3 offsetSpray;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
      vec3 transformed=position;
      vec3 dir=cameraPosition-position;
      vec2 ax=normalize(dir.xz+vec2(.001));
      float c=cos(offsetSpray.z),sn=sin(offsetSpray.z);
      ax=mat2(c,sn,-sn,c)*ax;
      transformed.xz+=offsetSpray.x*vec2(ax.y,-ax.x)-ax*offsetSpray.y*.48*smoothstep(.64,.99,abs(normalize(dir).y));
      transformed.y+=offsetSpray.y;
     `
        );
    };
    const o = new T.Mesh(g, m);
    o.name = '逆光林冠';
    root.add(o);
  }
}
