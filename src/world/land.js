import { skyDome, weatherMap } from '../render/atmosphere.js';
import { surfaceSampler } from './surface.js';
import { stream } from '../core/generation.js';
import * as T from 'three';
import { stratum, surfaceRelief } from './rock.js';
import { road, clamp, smooth, noise, waterY } from './height.js';
import { terrainTiles } from './tiles.js';
export * from './height.js';
const { cos, sin, max, min, abs, floor } = Math;
// Blend only the last lattice cell back to the start. Sampling the same
// lattice on both sides keeps the texture periodic, including in its mipmaps.
export function tileNoise(x, z, period) {
  x -= floor(x / period) * period;
  z -= floor(z / period) * period;
  if (x < period - 1 && z < period - 1) return noise(x, z);
  const i = floor(x),
    j = floor(z),
    a = (i + 1) % period,
    b = (j + 1) % period,
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j);
  return (
    (1 - v) * ((1 - u) * noise(i, j) + u * noise(a, j)) + v * ((1 - u) * noise(i, b) + u * noise(a, b))
  );
}
function surfaceNoise() {
  const n = 256,
    a = new Uint8Array(n * n * 4),
    rand = stream('rock'),
    fleck = stream('rock', 23);
  for (let i = 0; i < n * n; i++) {
    const u = i % 256,
      v = floor(i / 256);
    a[4 * i] =
      128 + tileNoise(u / 8, v / 8, 32) * 59 + tileNoise(v / 4, u / 4, 64) * 33 + (rand() - 0.5) * 72;
    a[4 * i + 1] = 128 + tileNoise(u / 32, v / 32, 8) * 72 + tileNoise(v / 8, u / 8, 32) * 45;
    a[4 * i + 2] = 128 + 103 * tileNoise(u / 16, v / 16, 16);
    // A finer, independent clump pattern in the otherwise unused alpha channel.
    a[4 * i + 3] = 128 + 82 * tileNoise(u / 2, v / 2, 128) + 87 * (fleck() - 0.5);
  }
  const tex = new T.DataTexture(a, n, n);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
export function terrain(scene, assets, geo) {
  const detail = surfaceNoise(),
    mat = new T.MeshLambertMaterial({ vertexColors: true });
  stratum(mat, detail, assets, geo.attributes.position, sunlight);
  const ground = terrainTiles(geo, mat);
  ground.name = '高山峡谷';
  scene.add(ground);
  return ground;
}

function gravelRoad() {
  const random = stream('gravel'),
    pixels = new Uint8Array(512 * 512 * 4);
  for (let j = 0; j < 512; j++)
    for (let i = 0; i < 512; i++) {
      const k = 4 * (j * 512 + i);
      pixels[k] = 128 + (random() - 0.5) * 153 + (random() - 0.5) * 56;
      pixels[k + 1] = 128 + tileNoise(i / 64, j / 64, 8) * 74 + tileNoise(j / 16, i / 16, 32) * 49;
      pixels[k + 2] = 128 + tileNoise(i / 2, j / 2, 256) * 124;
      pixels[k + 3] = 255;
    }
  const gravel = new T.DataTexture(pixels, 512, 512);
  gravel.wrapS = gravel.wrapT = T.RepeatWrapping;
  gravel.generateMipmaps = true;
  gravel.minFilter = T.LinearMipmapLinearFilter;
  gravel.magFilter = T.LinearFilter;
  gravel.anisotropy = 4;
  gravel.needsUpdate = true;
  const material = new T.MeshLambertMaterial({
    color: 0x756e62,
    map: gravel,
    side: T.DoubleSide,
    vertexColors: true
  });
  material.onBeforeCompile = (s) => {
    s.fragmentShader =
      surfaceRelief +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      // Road UVs are shared by the cambered centre and the sloped shoulder.
      // Form two compacted wheel tracks and break up the dusty verge in metres.
      vec3 aggregate=texture2D(map,vMapUv).rgb;
      vec3 rut=texture2D(map,vMapUv*vec2(1.73,.23)).rgb;
      vec3 grit=texture2D(map,mat2(1.46,-.61,.61,1.46)*vMapUv).rgb;
      float track=abs(vMapUv.x*4.82+.21*(rut.g-.5)+.036*(grit.g-.5));
      float side=track+.72*(aggregate.g-.5)+.43*(grit.g-.5)+.13*(aggregate.b-.5);
      float shoulder=smoothstep(1.78,2.55,side);
      float wheel=(1.-smoothstep(.08,.42,abs(track-.81)))*smoothstep(.19,.66,rut.g);
      float chips=smoothstep(.65,.83,aggregate.b+.14*(grit.r-.5)+.25*(rut.g-.5));
      float variation=.47+.28*aggregate.r+.28*grit.r+.31*aggregate.b+.21*aggregate.g;
      float scatter=chips*(.086+.59*shoulder);
      vec3 dust=mix(vec3(.88,.96,1.03),vec3(1.44,1.24,.91),shoulder);
      dust=mix(dust,vec3(.78,.93,.46),smoothstep(2.48,3.14,side+.56*(rut.g-.5)));
      diffuseColor.rgb*=dust*(variation+scatter-.18*wheel+.24*(rut.g-.5));
      float tooth=.0015*grit.r+.0028*aggregate.b+.0008*aggregate.r+.006*scatter;
    `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        normal=reliefNormal(normal,-vViewPosition,tooth);
    `
        );
  };
  return material;
}
export function routes(scene, geo) {
  const mat = gravelRoad();
  const sample = surfaceSampler(geo.attributes.position);
  const pts = road.getSpacedPoints(3700);
  // Reuse the tessellated road surface for wheel and foot contact, including banking.
  const cells = new Map(),
    cell = (x, z) => floor(x / 8) * 10000 + floor(z / 8);
  function register(v, a, b, c) {
    const x = v[3 * a],
      z = v[3 * a + 2],
      y = v[3 * a + 1];
    const dx = v[3 * b] - x,
      dz = v[3 * b + 2] - z,
      ex = v[3 * c] - x,
      ez = v[3 * c + 2] - z;
    const det = dx * ez - dz * ex;
    if (abs(det) < 1e-7) return;
    const tri = [x, z, ez / det, -ex / det, -dz / det, dx / det, y, v[3 * b + 1] - y, v[3 * c + 1] - y];
    for (let i = floor((x + min(0, dx, ex)) / 8); i <= floor((x + max(0, dx, ex)) / 8); i++)
      for (let j = floor((z + min(0, dz, ez)) / 8); j <= floor((z + max(0, dz, ez)) / 8); j++) {
        const id = i * 10000 + j;
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(tri);
      }
  }
  function drivable(x, z) {
    let h = sample(x, z),
      near = cells.get(cell(x, z));
    if (near)
      for (const t of near) {
        let u = x - t[0],
          v = z - t[1],
          a = u * t[2] + v * t[3],
          b = u * t[4] + v * t[5];
        if (a >= -1e-5 && b >= -1e-5 && a + b < 1.00001) h = max(h, t[6] + a * t[7] + b * t[8]);
      }
    return h;
  }
  const strip = (size, dy, m, outer) => {
    let v = [],
      uv = [],
      col = [],
      indices = [],
      s = 0;
    pts.forEach((p, i) => {
      const previous = pts[max(0, i - 1)],
        dir = pts[min(pts.length - 1, i + 1)].clone().sub(previous).normalize();
      s += p.distanceTo(previous);
      for (let j = -4; j <= 4; j++) {
        const w =
          j *
          (size +
            smooth(98, 820, i) * 0.43 +
            0.155 * noise(s / 4, j / 9) +
            0.086 * noise(s * 2.1, j * 0.65)) *
          0.25;
        const x = p.x + dir.z * w,
          z = p.z - dir.x * w;
        const taper = outer && abs(j) === 4;
        const lift = dy + 0.015 * smooth(20, 161, i) + 0.142 * smooth(140, 1024, i);
        const y = sample(x, z) + lift - (taper ? lift + 0.08 : 0);
        v.push(x, y, z);
        uv.push((w + 0.048 * noise(s * 0.78, j / 9)) / 4.82, s / 4.82);
        const tint =
          0.52 +
          0.059 * noise(x * 0.85, z * 0.81) +
          0.072 * noise(s * 0.097, w * 0.97) +
          0.032 * noise(x * 4.79, z * 4.38);
        col.push(tint, tint, tint);
        const k = v.length / 3 - 1;
        if (i && j > -4) {
          indices.push(k - 10, k - 1, k, k - 10, k, k - 9);
          register(v, k - 10, k - 1, k);
          register(v, k - 10, k, k - 9);
        }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const o = new T.Mesh(g, m);
    o.name = '进山公路';
    o.receiveShadow = true;
    scene.add(o);
  };
  strip(3.46, 0.034, mat, true);
  strip(2.44, 0.066, mat, false);
  const lakeGeo = new T.PlaneGeometry(1282, 864, 296, 196);
  lakeGeo.rotateX(-Math.PI / 2);
  const a = lakeGeo.attributes.position;
  const depth = new Float32Array(a.count);
  for (let i = 0; i < a.count; i++) {
    let x = a.getX(i),
      z = a.getZ(i);
    depth[i] = waterY - sample(x - 742, z - 675);
    a.setY(
      i,
      (0.28 + 0.72 * smooth(0, 6, depth[i])) *
        (0.165 * sin(x * 0.174 - z * 0.065) + 0.171 * cos(z * 0.24 + x * 0.42))
    );
  }
  lakeGeo.setAttribute('bottom', new T.BufferAttribute(depth, 1));
  lakeGeo.computeVertexNormals();
  const lakeMat = new T.MeshPhongMaterial({
    color: 0x26656e,
    specular: 0xcde7e7,
    shininess: 100,
    side: T.DoubleSide
  });
  lakeMat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
       float gl=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);
       outgoingLight=mix(outgoingLight,vec3(.278,.493,.649),.09+gl*.86);
       #include <opaque_fragment>`
    );
  };
  const pond = new T.Mesh(lakeGeo, lakeMat);
  pond.position.set(-742, waterY, -675);
  pond.name = '镜湖';
  scene.add(pond);
  return drivable;
}
export const sunlight = new T.Vector3(0.56, 0.781, -0.97).normalize();
export function sky(scene) {
  const envData = new Uint8Array(256 * 128 * 4);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 256; x++) {
      let t = y / 127,
        co = new T.Color(0x55503c);
      if (t > 0.486)
        co = new T.Color(0xcfe5f6).lerp(new T.Color(0x528ecc), Math.pow(clamp((t - 0.48) * 2), 0.65));
      const b =
        0.521 + noise(x * 0.18, 12) * 0.079 + noise(x * 0.7, 19) * 0.045 + noise(x * 0.042, 34) * 0.053;
      if (t > 0.34 && t < b)
        co.set(0x233324).lerp(new T.Color(0x747046), 0.5 + 0.45 * noise(x * 0.82, y * 0.29));
      if (t < 0.47) co.multiplyScalar(0.49 + 0.42 * noise(x * 0.16, y * 0.24));
      let idx = (x + y * 256) * 4;
      envData[idx] = 255 * co.r;
      envData[idx + 1] = 255 * co.g;
      envData[idx + 2] = 255 * co.b;
      envData[idx + 3] = 255;
    }
  const env = new T.DataTexture(envData, 256, 128);
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  scene.environment = env;
  scene.environmentIntensity = 0.44;
  const weather = weatherMap();
  scene.add(skyDome(sunlight, weather));
  return weather;
}
