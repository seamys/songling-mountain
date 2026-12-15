import * as T from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { stream } from '../core/generation.js';
import { avoid, noise, waterY } from './height.js';
import { surfaceRelief } from './rock.js';

const { abs, cos, sin, floor, min, max, hypot, PI } = Math;
const radius = 0.178;
const cell = 40;
const key = (x, z) => x * 16384 + z;

// The planes of a single chipped block serve as both the collision hull and
// the visible mesh. Orientation, bedding angle and proportions vary by seam.
function block() {
  const corners = [
    [-1, -0.4],
    [-0.34, -0.98],
    [0.61, -0.76],
    [1.01, -0.29],
    [0.78, 0.35],
    [0.15, 0.83],
    [-0.53, 1.04],
    [-0.94, 0.58]
  ];
  const points = [];
  for (const [x, z] of corners) {
    points.push(new T.Vector3(x * 0.74 - 0.19, -0.86 - 0.12 * z, z * 0.71));
    points.push(new T.Vector3(x, 0.31 + noise(x * 6, z * 6) * 0.41, z));
    points.push(
      new T.Vector3(x * 0.57 + 0.22, 0.64 - 0.31 * x + 0.17 * z + noise(x * 2, z * 2) * 0.14, z * 0.75)
    );
  }
  points.push(new T.Vector3(-0.32, 1, 0.32));
  const geo = new ConvexGeometry(points);
  const { position: p, normal: n } = geo.attributes;
  const planes = [];
  for (let i = 0; i < p.count; i += 3) {
    const x = n.getX(i),
      y = n.getY(i),
      z = n.getZ(i);
    planes.push(x, y, z, x * p.getX(i) + y * p.getY(i) + z * p.getZ(i));
  }
  geo.computeBoundingSphere();
  return { geo, planes: new Float32Array(planes) };
}

// Project the existing stone photograph in metres. The sloping fracture
// bands continue from one slab into the next, including across cell borders.
function stoneMaterial(assets) {
  const material = new T.MeshLambertMaterial();
  material.onBeforeCompile = (s) => {
    s.uniforms.cliffMap = { value: assets.granite };
    s.uniforms.wallMap = { value: assets['granite-sierra'] };
    const varyings = 'varying vec3 cliffPoint,cliffNormal;\n';
    s.vertexShader =
      varyings +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      float span=length(instanceMatrix[1].xyz);
      float reach=mix(345.,1330.,smoothstep(2.,5.,span));
      float sink=smoothstep(.73,1.,distance(origin,cameraPosition)/reach);
      transformed*=1.-.995*sink;
      cliffPoint=(instanceMatrix*vec4(transformed,1.)).xyz;
      cliffNormal=normalize(transformedNormal*mat3(viewMatrix));
      vColor.rgb*=.38+.67*smoothstep(-.52,.94,position.y+.41*position.z);
    `
      );
    s.fragmentShader =
      varyings +
      surfaceRelief +
      'uniform sampler2D cliffMap,wallMap;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 P=cliffPoint;
      vec3 W=cliffNormal*cliffNormal;
      W*=W; W/=dot(W,vec3(1.));
      vec3 stone=texture2D(cliffMap,P.zy*.063).rgb*W.x+
                 texture2D(cliffMap,P.xz*.063).rgb*W.y+
                 texture2D(cliffMap,P.xy*.063).rgb*W.z;
      float grain=texture2D(cliffMap,vec2(P.x+.58*P.z,P.y-.22*P.x+.61*P.z)*.42).g;
      vec3 wall=.23+abs(fract(P*.014)*2.-1.)*.46;
      float schist=texture2D(wallMap,wall.zy).g*W.x+
                   texture2D(wallMap,wall.xz).g*W.y+
                   texture2D(wallMap,wall.xy).g*W.z;
      float bed=P.y*.34+.086*P.x-.065*P.z+.62*stone.g+.094*grain+.54*schist;
      float seam=abs(fract(bed+.22*sin(bed*2.23))-.5);
      float edge=min(.43,fwidth(bed));
      float split=(1.-smoothstep(.011,.041+edge,seam))*(1.-smoothstep(.02,.24,edge))*smoothstep(.04,.27,stone.g);
      float lichen=smoothstep(.21,.45,stone.g+.47*grain)*smoothstep(.21,.88,cliffNormal.y);
      float grit=.012*grain+.086*stone.g+.144*schist-.032*split;
      float oxide=smoothstep(.28,.64,schist+.16*grain)*(1.-lichen);
      diffuseColor.rgb*=mix(vec3(.93,.95,1.),vec3(1.17,.87,.63),oxide);
      diffuseColor.rgb*=clamp(.14+2.94*stone+.87*grain,vec3(.28),vec3(1.76));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.64,.34),lichen*.76)*(1.-.47*split)*clamp(.56+1.63*schist,.56,1.43);
    `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        vec3 bumped=reliefNormal(normal,-vViewPosition,grit);
        normal=normalize(mix(bumped,normal,smoothstep(48.,141.,length(vViewPosition))));
      `
        );
  };
  return material;
}

// The summit descent runs diagonally between the two exposed faces.
// Keep a clear corridor, even where rocks would fit beneath a gate.
function reserved(x, z, r) {
  if (avoid(x, z, r) || x * x + z * z < (138 + r) ** 2) return true;
  if (x > 400 - r && x < 1050 + r && z > -400 - r && z < 250 + r) return true;
  if (x > -1600 - r && x < 70 + r && z > -1260 - r && z < 20 + r) return true;
  if (z > -2120 - r && z < -1850 + r && abs(x + 0.84 * (z + 1978)) < 48 + 1.32 * r) return true;
  return false;
}

export function outcrops(scene, sample, assets) {
  const { geo, planes } = block(),
    material = stoneMaterial(assets);
  const tiles = new Map(),
    bins = new Map();
  const object = new T.Object3D(),
    color = new T.Color();
  const base = new T.Color(0x686e72),
    warm = new T.Color(0x8b8577),
    snow = new T.Color(0x9da6a7);
  const root = new T.Group();
  root.name = '山脊断崖与碎石坡';
  scene.add(root);

  function place(x, z, sx, sy, sz, yaw, pitch, roll, tint, brightness) {
    const reach = 1.52 * max(sx, sy, sz);
    if (reserved(x, z, reach + 2)) return;
    const ground = sample(x, z);
    if (ground < waterY + 11) return;
    object.position.set(x, ground - sy * 0.32, z);
    object.rotation.set(pitch, yaw, roll, 'YXZ');
    object.scale.set(sx, sy, sz);
    object.updateMatrix();
    color.copy(base).lerp(warm, tint).multiplyScalar(brightness);
    if (ground > 1050) color.lerp(snow, min(0.81, (ground - 1050) / 550));
    const id = key(floor(x / 752), floor(z / 752));
    if (!tiles.has(id)) tiles.set(id, { blocks: [], debris: [] });
    const tile = tiles.get(id);
    (sy <= 2 ? tile.debris : tile.blocks).push([object.matrix.clone(), color.clone()]);
  }

  function seam(cx, cz, width, rand) {
    if (reserved(cx, cz, 7)) return;
    const dx = sample(cx - 12, cz) - sample(cx + 12, cz),
      dz = sample(cx, cz - 12) - sample(cx, cz + 12);
    const slope = hypot(dx, dz) / 24;
    if (slope < 0.57) return;
    const angle = Math.atan2(dx, dz) + (rand() - 0.5) * 0.45;
    const alongX = cos(angle),
      alongZ = -sin(angle);
    const roll = (rand() - 0.5) * 0.38;
    const tint = 0.18 + 0.66 * rand();
    const run = 4 + floor(rand() * 4);
    const step = width * 0.91;
    for (let j = 0; j < run; j++) {
      const t = (j - (run - 1) / 2) * step;
      const out = (rand() - 0.5) * width * 1.1;
      const x = cx + t * alongX - out * alongZ,
        z = cz + t * alongZ + out * alongX;
      const scale = width * (0.55 + 0.31 * rand() + 0.26 * cos((PI * t) / (step * run)));
      const rise = scale * (0.88 + 0.63 * rand()) * min(1.14, slope + 0.3);
      const dip = -Math.atan2(1, slope);
      const yaw = angle + (rand() - 0.5) * 0.65;
      const lean = roll + 0.85 * noise(x * 0.083, z * 0.084);
      place(
        x,
        z,
        scale * (0.86 + 0.35 * noise(x, z)),
        rise,
        scale * 0.49,
        yaw,
        dip + 0.34 - 0.39 * rand(),
        lean,
        tint,
        0.69 + 0.44 * rand()
      );
      // Fractured ledges follow the bed with irregular staggered offsets.
      const ledge = scale * (0.53 + 0.71 * rand());
      const across = scale * (rand() - 0.5) * 1.47;
      place(
        x - ledge * alongZ + across * alongX,
        z + ledge * alongX + across * alongZ,
        scale * (0.28 + 0.43 * rand()),
        scale * (0.53 + 0.49 * rand()),
        scale * (0.24 + 0.17 * rand()),
        yaw + 0.64 * (rand() - 0.5),
        dip - 0.03,
        lean,
        tint,
        0.62 + 0.32 * rand()
      );
      // Dislodged fragments fan outward down the slope.
      for (let i = 0; i < 3; i++) {
        const down = width * (0.53 + 1.45 * rand());
        const across = (rand() - 0.5) * width;
        const size = width * (0.046 + 0.22 * rand() ** 2);
        place(
          x + across * alongX - down * alongZ,
          z + across * alongZ + down * alongX,
          size,
          size * 0.69,
          size * 0.73,
          rand() * 2 * PI,
          (rand() - 0.5) * 0.94,
          roll,
          tint,
          0.51 + 0.41 * rand()
        );
      }
    }
  }

  // Recognizable shelves along the ascent. General formations use separate
  // cell seeds, so no change here can shift another part of the valley.
  for (const [x, z, w] of [
    [204, -1915, 13],
    [181, -1888, 11],
    [221, -1888, 8],
    [214, -1939, 10],
    [-102, -2013, 11],
    [-133, -2007, 8],
    [-70, -2021, 7],
    [-239, -1855, 12],
    [-55, -2006, 8],
    [284, -1910, 11],
    [314, -1895, 9],
    [131, -1720, 13]
  ])
    seam(x, z, w, stream('rock', x, z));
  for (let i = 0; i < 1780; i++) {
    const rand = stream('rock', i, 3137);
    const d = 154 + 9670 * ((i + rand()) / 1780) ** 1.37;
    const theta = i * 2.39996323 + rand() * 0.2;
    const span = 3 + min(1, d / 2700) * 7 + rand() * 5.5;
    seam(d * cos(theta), d * sin(theta), span, rand);
  }

  const batches = [];
  for (const { blocks, debris } of tiles.values()) {
    const mesh = new T.InstancedMesh(geo, material, blocks.length + debris.length);
    mesh.name = '裂隙花岗岩';
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    let i = 0;
    for (const [matrix, c] of blocks.concat(debris)) {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, c);
      const e = matrix.elements,
        x = e[12],
        y = e[13],
        z = e[14];
      // One broad phase covers the entire convex shape. Cells stay resident
      // even when the renderer culls the corresponding mesh.
      const reach = 1.7 * matrix.getMaxScaleOnAxis() + radius;
      const record = { mesh, i, x, y, z, sq: reach * reach };
      for (let a = floor((x - reach) / cell); a <= floor((x + reach) / cell); a++)
        for (let b = floor((z - reach) / cell); b <= floor((z + reach) / cell); b++) {
          const id = key(a, b);
          if (!bins.has(id)) bins.set(id, []);
          bins.get(id).push(record);
        }
      i++;
    }
    mesh.computeBoundingSphere();
    root.add(mesh);
    batches.push({ mesh, count: i, large: blocks.length });
  }

  function update(p) {
    for (const { mesh, count, large } of batches) {
      const { center, radius: r } = mesh.boundingSphere;
      const d = p.distanceToSquared(center);
      mesh.count = d < (345 + r) ** 2 ? count : large;
      mesh.visible = mesh.count > 0 && d < (1330 + r) ** 2;
    }
  }
  const inverse = new T.Matrix4();
  function solid(x, y, z) {
    const near = bins.get(key(floor(x / cell), floor(z / cell)));
    if (!near) return false;
    rocks: for (const item of near) {
      if ((x - item.x) ** 2 + (y - item.y) ** 2 + (z - item.z) ** 2 > item.sq) continue;
      item.mesh.getMatrixAt(item.i, inverse);
      const e = inverse.invert().elements;
      const u = x * e[0] + y * e[4] + z * e[8] + e[12],
        v = x * e[1] + y * e[5] + z * e[9] + e[13],
        w = x * e[2] + y * e[6] + z * e[10] + e[14];
      const rx = e[0] ** 2 + e[4] ** 2 + e[8] ** 2,
        ry = e[1] ** 2 + e[5] ** 2 + e[9] ** 2,
        rz = e[2] ** 2 + e[6] ** 2 + e[10] ** 2;
      for (let j = 0; j < planes.length; j += 4) {
        const a = planes[j],
          b = planes[j + 1],
          c = planes[j + 2];
        const gap = u * a + v * b + w * c - planes[j + 3];
        if (gap > 0 && gap * gap > radius ** 2 * (rx * a * a + ry * b * b + rz * c * c)) continue rocks;
      }
      return true;
    }
    return false;
  }
  return { update, solid };
}
