import { stream } from '../core/generation.js';
import * as T from 'three';
import { stratum } from './rock.js';
import { road, clamp, smooth, noise, waterY } from './height.js';
import { terrainTiles } from './tiles.js';
export * from './height.js';
const { cos, sin, max, min, abs, exp, floor } = Math;
const bell = (x) => exp(-x * x);
function surfaceNoise() {
  const n = 256,
    a = new Uint8Array(n * n * 4),
    rand = stream('rock');
  for (let i = 0; i < n * n; i++) {
    const u = i % 256,
      v = floor(i / 256);
    a[4 * i] = 128 + noise(u / 8, v / 8) * 59 + noise(v / 3, u / 3) * 33 + (rand() - 0.5) * 72;
    a[4 * i + 1] = 128 + noise(u / 32, v / 32) * 72 + noise(v / 6, u / 6) * 45;
    a[4 * i + 2] = 128 + 103 * noise(u / 16, v / 16);
    a[4 * i + 3] = 255;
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
  stratum(mat, detail, assets);
  const ground = terrainTiles(geo, mat);
  ground.name = '高山峡谷';
  scene.add(ground);
  return ground;
}

export function routes(scene, geo) {
  const mat = new T.MeshLambertMaterial({ color: 0x92806a, side: T.DoubleSide }),
    mac = new T.MeshLambertMaterial({ color: 0x655d50, side: T.DoubleSide });
  const pos = geo.attributes.position,
    n = Math.sqrt(pos.count);
  const axis = Array.from({ length: n }, (_, i) => pos.getX(n * ((n - 1) / 2) + i));
  function sample(x, z) {
    let i = 0,
      j = 0;
    for (let f = 1024; f >= 1; f >>= 1) {
      if (axis[i + f] < x) i += f;
      if (axis[j + f] < z) j += f;
    }
    let k = j * n + i,
      s = (x - axis[i]) / (axis[i + 1] - axis[i]),
      t = (z - axis[j]) / (axis[j + 1] - axis[j]);
    return s + t < 1
      ? pos.getY(k) * (1 - s - t) + pos.getY(k + 1) * s + pos.getY(k + n) * t
      : pos.getY(k + n + 1) * (s + t - 1) + pos.getY(k + 1) * (1 - t) + pos.getY(k + n) * (1 - s);
  }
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
  const random = stream('gravel'),
    pixels = new Uint8Array(512 * 512 * 4);
  for (let j = 0; j < 512; j++)
    for (let i = 0; i < 512; i++) {
      const k = 4 * (j * 512 + i),
        g = random(),
        f = clamp(
          134 +
            (g - 0.5) * 97 +
            (random() - 0.5) * 42 +
            noise(i / 31, j / 31) * 24 +
            noise(i / 3, j / 3) * 27 +
            (g > 0.96 ? 22 : 0),
          42,
          247
        );
      pixels.set([f + 5, f, f - 4, 255], k);
    }
  const gravel = new T.DataTexture(pixels, 512, 512);
  gravel.wrapS = gravel.wrapT = T.RepeatWrapping;
  gravel.generateMipmaps = true;
  gravel.minFilter = T.LinearMipmapLinearFilter;
  gravel.magFilter = T.LinearFilter;
  gravel.anisotropy = 4;
  gravel.needsUpdate = true;
  const strip = (size, dy, m, outer) => {
    let v = [],
      uv = [],
      col = [],
      indices = [],
      s = 0;
    m.vertexColors = true;
    m.map = gravel;
    m.color.setHex(outer ? 0xaa9677 : 0x776c5e);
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
        let tint =
          1.04 +
          0.117 * noise(x * 0.85, z * 0.81) +
          0.138 * noise(s * 0.097, j * 0.63) +
          0.064 * noise(x * 4.79, z * 4.38);
        if (!outer) tint *= 1 - 0.16 * bell((abs(j) - 1.16) / 0.788) + 0.34 * smooth(2.86, 4.16, abs(j));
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
  strip(2.44, 0.066, mac, false);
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
  const dome = new T.Mesh(
    new T.SphereGeometry(35100, 48, 23),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { toward: { value: sunlight } },
      vertexShader: `varying vec3 dir;
 void main(){ dir=position;
 gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
 gl_Position.z=gl_Position.w;}`,
      fragmentShader: `varying vec3 dir;uniform vec3 toward;
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float n(vec2 x){vec2 p=floor(x);vec2 f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);}
 void main(){
 vec3 d=normalize(dir);
 float y=max(.0,d.y);
 float ds=max(0.,dot(d,toward));
 vec3 c=mix(vec3(.183,.599,1.65),vec3(.002,.118,.67),smoothstep(0.,1.,pow(y,.379)));
 vec2 st=d.xz/max(y,.014)*vec2(.96,2.16)+vec2(17.923,22.366);
 float f=0.;float k=.49;
 for(int j=0;j<6;j++){f+=k*n(st);k*=.509;st=st*2.19+vec2(3.5,9.1);}
 float clouds=smoothstep(.653,.795,f)*smoothstep(.03,.153,y);
 c=mix(c,vec3(.93,.95,1.05),clouds*.43);
 c+=vec3(1.,.908,.71)*(.038*pow(ds,9.)+.39*pow(ds,116.)+3.3*pow(ds,2900.));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
    })
  );
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);
}
