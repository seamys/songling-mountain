import * as T from 'three';
import { rng } from '../core/generation.js';
import { waterY } from './height.js';

const center = -1020,
  south = -355,
  deck = waterY + 21.4;
const span = 72,
  length = 8 * span,
  clearance = 0.178;
const { abs, max, min, floor } = Math;
// The bridge station increases northwards. Local y=0 is the sleeper bed.
const station = (x, y, s) => [center + x, deck + y, south - s];

export const viaductPad = ['旧桥', -969, -551, 0.98, 13];
export const viaductCourse = {
  name: '旧桥 · 钢桁穿梭',
  desc: '高手 · 18 门 · 穿过钢梁，俯冲至桥下，绕桥墩回升。',
  spawn: [...station(0, 5.9, 47), 0],
  width: 5.8,
  height: 5.2,
  points: [
    station(0, 5.9, 74),
    station(0, 6.6, 108),
    station(0, 5.6, 144),
    station(0, 6.8, 183),
    station(0, 6.2, 215),
    station(11, 4, 233),
    station(25, -6, 242),
    station(24, -13, 255),
    station(0, -15, 262),
    station(-24, -14, 272),
    station(-29, -13, 293),
    station(-19, -12, 310),
    station(0, -11, 318),
    station(16, -5, 328),
    station(8, 4.5, 346),
    station(0, 6, 359),
    station(0, 6.7, 416),
    station(0, 7.5, 466)
  ]
};

// One repeating tile provides runoff, paint erosion and aggregate at different
// scales. The gradient repeats cleanly including across adjacent components.
function weatheredMaterial() {
  const n = 128,
    random = rng(0x52d4a7);
  const pixels = new Uint8Array(n * n * 4);
  const knots = Float32Array.from({ length: n * n }, random);
  const point = (x, y) => knots[(x & (n - 1)) + n * (y & (n - 1))];
  function grain(u, v) {
    const x = floor(u),
      y = floor(v),
      fx = u - x,
      fy = v - y;
    return (
      ((1 - fx) * point(x, y) + fx * point(x + 1, y)) * (1 - fy) +
      ((1 - fx) * point(x, y + 1) + fx * point(x + 1, y + 1)) * fy
    );
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      pixels[i] =
        255 *
        (0.52 * grain(x * 0.125, y * 0.0625) + 0.29 * grain(x * 0.5, y * 0.125) + 0.19 * point(x, y));
      pixels[i + 1] = 255 * (0.61 * grain(x * 0.25, y * 0.25) + 0.39 * point(x, y));
      pixels[i + 2] = 255 * random();
      pixels[i + 3] = 255;
    }
  const tex = new T.DataTexture(pixels, n, n);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  const material = new T.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bridgeGrain = { value: tex };
    shader.vertexShader =
      'varying vec4 bridgeSurface; varying vec4 bridgePanel;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 localPos=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 N=abs(normalize(mat3(instanceMatrix)*normal));
        vec2 uvBridge=N.y>.76 ? localPos.xz : vec2(localPos.x+localPos.z,localPos.y);
        bridgeSurface=vec4(uvBridge,localPos.y,localPos.x);
        vec3 dimensions=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        bridgePanel=abs(normal.x)>.75 ? vec4(position.zy,dimensions.zy)
          : abs(normal.y)>.75 ? vec4(position.xz,dimensions.xz) : vec4(position.xy,dimensions.xy);`
      );
    shader.fragmentShader =
      'varying vec4 bridgeSurface; varying vec4 bridgePanel; uniform sampler2D bridgeGrain;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 stain=texture2D(bridgeGrain,bridgeSurface.xy*vec2(.152,.058)).rgb;
        vec3 grit=texture2D(bridgeGrain,bridgeSurface.xy*.92).rgb;
        vec3 wash=texture2D(bridgeGrain,bridgeSurface.xy*vec2(.039,.021)).rgb;
        float h=bridgeSurface.z;
        float cloud=stain.r*.47+grit.g*.23+grit.b*.13+wash.r*.17;
        diffuseColor.rgb*=.33+1.26*cloud;
        vec2 boundary=(.5-abs(bridgePanel.xy))*bridgePanel.zw;
        float edgeDist=min(boundary.x,boundary.y);
        float erosion=1.-smoothstep(.004,.034+.035*grit.g,edgeDist);
        if(h< -2.8){
          float depth=h+21.4+grit.g*.25+stain.r*.6;
          float drip=smoothstep(.44,.74,stain.r*.69+wash.g*.31);
          diffuseColor.rgb*=mix(vec3(.156,.27,.16),vec3(1.),smoothstep(.63,2.39,depth+.85*drip));
          diffuseColor.rgb*=1.-drip*.57;
          diffuseColor.rgb*=mix(.96,.34,smoothstep(-9.1,-2.9,h+3.45*stain.g));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.043,.013),smoothstep(.62,.8,wash.r)*drip*.7);
          float pour=fract((h+1.25)*.707);
          diffuseColor.rgb*=mix(.71,1.,smoothstep(0.,.02+fwidth(pour),pour));
        }else{
          float scale=smoothstep(.465,.704,cloud+.18*(stain.g-.5)+.24*(wash.g-.5));
          float painted=smoothstep(.04,.18,diffuseColor.r-diffuseColor.g);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.033,.014),scale*painted*.88);
          diffuseColor.rgb+=vec3(.154,.069,.022)*erosion*painted*smoothstep(.23,.68,grit.g);
          if(abs(h+.06)<.001 && abs(bridgeSurface.w)<5.11){
            diffuseColor.rgb=mix(vec3(.022,.016,.012),vec3(.206,.151,.096),grit.b*grit.b);
            diffuseColor.rgb*=.62+wash.g*.57;
          }
        }`
      );
  };
  return material;
}

// Each collision volume is derived from its visual instance. Index by station
// in short longitudinal slices so a dive checks only the nearby diagonals.
function contacts() {
  const bins = new Map(),
    inversePoint = new T.Vector3();
  function add(matrix) {
    const m = matrix.elements;
    const spread = (abs(m[2]) + abs(m[6]) + abs(m[10])) * 0.5 + clearance * Math.sqrt(3);
    const half = (i) => 0.5 + clearance / Math.hypot(m[i], m[i + 1], m[i + 2]);
    const box = { m: matrix.clone().invert(), x: half(0), y: half(4), z: half(8) };
    for (let k = floor((m[14] - spread) / 6); k <= floor((m[14] + spread) / 6); k++) {
      if (!bins.has(k)) bins.set(k, []);
      bins.get(k).push(box);
    }
  }
  function solid(x, y, z) {
    x -= center;
    y -= deck;
    z -= south;
    if (abs(x) > 10 || y > 18 || z > 14 || z < -length - 14) return false;
    const list = bins.get(floor(z / 6));
    if (!list) return false;
    for (const b of list) {
      inversePoint.set(x, y, z).applyMatrix4(b.m);
      if (abs(inversePoint.x) <= b.x && abs(inversePoint.y) <= b.y && abs(inversePoint.z) <= b.z)
        return true;
    }
    return false;
  }
  return { add, solid };
}

export function viaduct(scene, sample) {
  const root = new T.Group();
  root.name = '镜湖西岸 · 旧铁路桥';
  root.position.set(center, deck, south);
  scene.add(root);
  const hit = contacts();
  const red = 0x9f4d34,
    faded = 0xb36240,
    dark = 0x652f24,
    flange = 0x773c2c,
    iron = 0x423c35,
    ochre = 0xd59842,
    concrete = 0x99937f;
  const metal = new T.BoxGeometry();
  const bolt = new T.OctahedronGeometry(0.5);
  const paint = weatheredMaterial();
  const random = rng(0x6b12cc);
  const batches = new Map(),
    visible = [];
  const unitY = new T.Vector3(0, 1, 0),
    zero = new T.Quaternion();
  const pos = new T.Vector3(),
    scale = new T.Vector3(),
    direction = new T.Vector3(),
    orientation = new T.Quaternion();
  // Structural members form a single distant silhouette. Smaller hardware is
  // grouped by span for the approach and close pass respectively.
  function part(tier, x, y, s, w, h, d, color, collide = false, q = zero) {
    const cell = tier === 0 || tier === 4 ? 0 : min(7, max(0, floor(s / span)));
    const key = tier * 10 + cell;
    if (!batches.has(key)) batches.set(key, { tier, cell, items: [] });
    const matrix = new T.Matrix4().compose(pos.set(x, y, -s), q, scale.set(w, h, d));
    batches.get(key).items.push([matrix, new T.Color(color).multiplyScalar(0.83 + 0.3 * random())]);
    if (collide) hit.add(matrix);
  }
  function beam(tier, ax, ay, as, bx, by, bs, w, d, color, collide = true) {
    direction.set(bx - ax, by - ay, as - bs);
    const len = direction.length();
    orientation.setFromUnitVectors(unitY, direction.normalize());
    part(
      tier,
      (ax + bx) * 0.5,
      (ay + by) * 0.5,
      (as + bs) * 0.5,
      w,
      len,
      d,
      color,
      collide,
      orientation
    );
  }
  function pier(s) {
    const end = s === 0 || s === length;
    let bottom = Infinity;
    for (const x of [-6, 0, 6])
      for (const dz of [-3, 0, 3]) {
        bottom = min(bottom, sample(center + x, south - s + dz) - deck - 1.6);
      }
    // The raised footing is broad at the waterline. Successive concrete
    // lifts narrow toward the dark cap and the expansion bearings.
    const base = min(-5, bottom);
    const lifts = end ? 1 : 4;
    for (let i = 0; i < lifts; i++) {
      const h = (-3.32 - base) / lifts;
      part(
        0,
        0,
        base + (i + 0.5) * h,
        s,
        12.5 - i * 0.53,
        h + 0.02,
        end ? 7.7 : 5.36 - i * 0.42,
        concrete,
        true
      );
    }
    part(0, 0, -3.04, s, 13.5, 0.74, 5.87, 0x968873, true);
    part(1, 0, -2.68, s, 13.78, 0.19, 6.04, 0xb4a48a);
    if (end) {
      const edge = s === 0 ? -1 : 1;
      part(0, 0, (base - 0.28) * 0.5, s + edge * 5.4, 12.2, -0.28 - base, 7.1, 0x887a61, true);
      for (const side of [-1, 1]) {
        part(
          0,
          side * 6.31,
          (base - 0.05) * 0.5,
          s + edge * 6.2,
          1.18,
          -0.05 - base,
          9.7,
          concrete,
          true
        );
        part(1, side * 6.31, 0.01, s + edge * 6.2, 1.33, 0.24, 9.7, 0xb3a58f);
      }
    }
    for (const side of [-1, 1]) {
      for (const x of [1.44, 4.92]) {
        part(0, side * x, -2.42, s, 1.3, 0.5, 2.15, iron, true);
        part(1, side * x, -2.22, s, 1.72, 0.12, 2.37, 0x59422f);
      }
      if (end) continue;
      // Brass draft markings, a rubber fender and timber cleats below the cap.
      part(1, side * 6.79, -3.06, s, 0.12, 0.46, 4.54, iron);
      for (let j = -2; j <= 2; j++) {
        beam(
          1,
          side * 6.86,
          -3.29,
          s + j * 0.84 - 0.14,
          side * 6.86,
          -2.83,
          s + j * 0.84 + 0.14,
          0.05,
          0.26,
          ochre,
          false
        );
      }
      if (base < -21) {
        part(1, side * 6.06, -20.7, s, 1.4, 3.2, 3.56, 0x3c3933, true);
        for (const dz of [-1.3, 0, 1.3]) {
          part(1, side * 6.81, -20.75, s + dz, 0.17, 3.25, 0.25, 0x6a5240);
        }
        for (let i = 0; i < 9; i++)
          part(2, side * 6.92, -20.7 + i * 0.17, s, 0.05, 0.041, i % 4 === 0 ? 0.24 : 0.12, 0xeee2c2);
      }
    }
  }

  function track(s) {
    const mid = s + span * 0.5;
    part(0, 0, -0.56, mid, 10.24, 1, span, 0x524039, true);
    for (let i = 0; i < 12; i++) {
      const u = s + i * 6 + 3;
      part(1, 0, -1.58, u, 11.86, 0.88, 0.24, flange, true);
      part(2, 0, -2.02, u, 11.86, 0.08, 0.4, dark);
      for (const side of [-1, 1]) {
        beam(1, side * 4.71, -1.95, u, side * 6.38, -0.26, u, 0.19, 0.19, dark);
        part(1, side * 6.47, 0.44, u, 0.088, 1.37, 0.079, 0x8f6f48, true);
        part(1, side * 5.16, -1.07, u, 0.18, 2.08, 0.16, faded);
        part(2, side * 5.21, -1.29, u + 1.18, 0.07, 0.54, 0.49, dark);
        part(2, side * 5.27, -1.29, u + 1.18, 0.07, 0.18, 0.33, 0xa37250);
      }
    }
    for (const side of [-1, 1]) {
      // Plate girders support a maintenance walk outside the two tracks.
      part(0, side * 4.95, -1.12, mid, 0.31, 2.1, span, red, true);
      part(0, side * 4.95, -2.06, mid, 0.62, 0.21, span, dark, true);
      part(1, side * 4.97, -0.38, mid, 0.61, 0.11, span, flange);
      part(0, side * 5.82, -0.19, mid, 1.52, 0.25, span, 0x75644c, true);
      part(1, side * 6.47, 1.1, mid, 0.085, 0.084, span, ochre, true);
      part(1, side * 6.47, 0.54, mid, 0.055, 0.06, span, 0x826543, true);
      part(1, side * 6.58, -0.28, mid, 0.18, 0.21, span, 0x514938, true);
      for (const gap of [-1, 1]) {
        const x = side * (2.25 + gap * 0.76);
        part(0, x, 0.23, mid, 0.105, 0.21, span, 0x473528, true);
        part(1, x, 0.34, mid, 0.134, 0.036, span, 0x968270);
        part(2, x, 0.144, mid, 0.22, 0.04, span, 0x493e33);
      }
      // Lapped sleepers show through the gaps between the rusty rails.
      for (let i = 0; i < 96; i++) {
        const u = s + 0.375 + i * 0.75;
        part(
          2,
          side * 2.25,
          0.024,
          u,
          2.71 + random() * 0.13,
          0.2,
          0.28,
          random() > 0.48 ? 0x8a684b : 0x725137
        );
        for (const gap of [-1, 1]) {
          part(2, side * (2.25 + gap * 0.76), 0.157, u, 0.35, 0.071, 0.22, 0x423732);
        }
      }
      // Ballast toe boards, a cable tray and patchwork tread plates.
      part(1, side * 0.18, 0.044, mid, 0.23, 0.24, span, 0x4c463c);
      for (let i = 0; i < 24; i++) {
        const u = s + 1.5 + i * 3;
        part(2, side * 6.01, -0.045, u, 0.98, 0.06, 2.94, random() > 0.6 ? 0x867962 : 0x675e4c);
      }
    }
  }
  function truss(s) {
    // Cambered upper chords, paired lattice girders and roof bracing.
    const h = [11.65, 13.58, 14.89, 15.32, 14.89, 13.58, 11.65];
    for (let j = 0; j <= 6; j++) {
      const top = h[j],
        u = s + 1 + (j * (span - 2)) / 6;
      const portal = j === 0 || j === 6;
      const w = portal ? 0.78 : 0.51;
      part(0, 0, top, u, 11, 0.49, w, red, true);
      part(1, 0, top - 0.32, u, 11.23, 0.12, w + 0.16, dark);
      if (portal) {
        part(0, 0, top - 0.97, u, 10.7, 0.32, 0.37, flange, true);
        // Alternating short triangles on the lintel and a painted stripe.
        for (let k = 0; k < 12; k++) {
          beam(
            1,
            -5.1 + 0.85 * k,
            top - (k % 2 ? 0.95 : 0.14),
            u,
            -4.25 + 0.85 * k,
            top - (k % 2 ? 0.14 : 0.95),
            u,
            0.112,
            0.13,
            faded
          );
        }
        for (const end of [-1, 1]) {
          part(1, 0, top - 0.96, u + 0.22 * end, 5.92, 0.188, 0.062, 0x3b3430);
          for (let k = -4; k <= 4; k++)
            part(1, k * 0.65, top - 0.96, u + 0.26 * end, 0.34, 0.19, 0.025, ochre);
        }
      }
      for (const side of [-1, 1]) {
        const x = 5.24 * side;
        part(0, x, top * 0.5, u, w, top + 0.26, w, red, true);
        for (const edge of [-1, 1]) {
          part(1, x, top * 0.5, u + edge * w * 0.5, w + 0.17, top, 0.079, flange);
        }
        if (portal) {
          beam(0, x, top - 3.86, u, x * 0.45, top - 0.92, u, 0.48, 0.57, red);
          beam(1, x, top - 3.12, u, x * 0.61, top - 0.92, u, 0.22, 0.28, dark);
          // Vertical signal plates seen from inside the truss.
          part(1, x * 0.899, 1.73, u, 0.24, 2.98, 0.9, 0x333732, true);
          for (let k = 0; k < 5; k++) {
            part(1, x * 0.896, 0.52 + k * 0.58, u, 0.33, 0.26, 0.94, ochre);
          }
        }
        for (const [height, width] of [
          [0.58, 1.94],
          [top - 0.13, 1.64]
        ]) {
          // Joint plates straddle each post. Bolt heads show on both faces,
          // but only on the close approach.
          for (const face of [-1, 1]) {
            const plane = x + face * (w * 0.5 + 0.107);
            part(1, plane, height, u, 0.095, 1.3, width, face === side ? faded : flange, true);
            for (let row = 0; row < 3; row++)
              for (let col = 0; col < 5; col++) {
                if (row === 1 && col % 4 !== 0) continue;
                part(
                  3,
                  plane + 0.06 * face,
                  height - 0.49 + row * 0.49,
                  u + width * (col - 2) * 0.198,
                  0.113,
                  0.11,
                  0.11,
                  iron
                );
              }
          }
        }
        if (j === 6) continue;
        const next = u + (span - 2) / 6;
        beam(0, x, top, u, x, h[j + 1], next, 0.88, 0.74, red);
        beam(1, x, top + 0.41, u, x, h[j + 1] + 0.41, next, 1.03, 0.15, faded);
        beam(1, x, top - 0.4, u, x, h[j + 1] - 0.4, next, 1.02, 0.11, dark);
        const lo = j < 3 ? next : u,
          hi = j < 3 ? u : next,
          peak = j < 3 ? top : h[j + 1];
        beam(0, x, 0.22, lo, x, peak - 0.22, hi, 0.51, 0.53, red);
        for (const face of [-1, 1]) {
          beam(
            1,
            x + 0.268 * face,
            0.22,
            lo,
            x + 0.268 * face,
            peak - 0.22,
            hi,
            0.068,
            0.72,
            flange,
            false
          );
        }
        beam(0, x, top, u, -x, h[j + 1], next, 0.21, 0.19, dark);
        part(1, x, 0.19, (u + next) * 0.5, 0.77, 0.43, next - u, red, true);
        part(1, x, 0.49, (u + next) * 0.5, 0.91, 0.16, next - u, flange, true);
      }
    }
  }
  for (let i = 0; i <= 8; i++) {
    const s = i * span;
    pier(s);
    if (i === 8) break;
    track(s);
    if (i === 1 || i === 2 || i === 5 || i === 6) truss(s);
  }
  // Broken-off approach tracks and striped stop blocks at the abutments.
  for (const end of [0, length]) {
    const edge = end === 0 ? -1 : 1;
    part(0, 0, -0.19, end + edge * 4.3, 10.38, 0.26, 8.6, 0x514639, true);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 10; j++)
        part(1, side * 2.25, 0.04, end + edge * (0.375 + j * 0.75), 2.84, 0.2, 0.29, 0x75604a);
      for (const gap of [-1, 1]) {
        const x = side * (2.25 + gap * 0.76);
        part(0, x, 0.23, end + edge * 3.75, 0.14, 0.24, 7.5, iron, true);
        beam(1, x, 0.22, end + edge * 1.2, x, 1.48, end + edge * 3, 0.22, 0.24, red);
        beam(1, x, 0.22, end + edge * 4.88, x, 1.48, end + edge * 3, 0.22, 0.24, red);
      }
      part(0, side * 2.25, 1.46, end + edge * 3, 2.85, 0.51, 0.32, 0x932e18, true);
      for (let k = -1; k <= 1; k++) {
        part(1, side * 2.25 + 0.88 * k, 1.46, end + edge * 2.83, 0.4, 0.47, 0.065, 0xcfbd9a);
      }
    }
  }
  // Retired semaphore signals on cantilevered maintenance platforms. Each
  // blade has a contrasting stripe and a short counterweight behind its pivot.
  for (const side of [-1, 1]) {
    const u = side === 1 ? 64 : length - 64;
    const x = 7.36 * side;
    part(0, x, -0.18, u, 2.85, 0.34, 3.54, flange, true);
    part(0, x, 3.76, u, 0.31, 7.72, 0.35, 0x5b5448, true);
    part(1, x, 6.27, u, 0.39, 1.6, 0.4, 0x302d29);
    part(1, x, 0.56, u, 0.64, 1.12, 0.64, iron, true);
    for (const sign of [-1, 1]) {
      beam(1, side * 4.98, -2.02, u + sign * 1.34, side * 8.5, -0.31, u + sign * 1.34, 0.22, 0.22, dark);
      part(1, x + side * 0.65, 3.07, u + sign * 0.226, 0.059, 6.22, 0.07, iron);
      part(1, side * 8.66, 0.56, u + sign * 1.65, 0.085, 1.18, 0.084, ochre, true);
      part(1, x + 0.43 * side, 1.09, u + sign * 1.65, 1.76, 0.072, 0.084, ochre, true);
    }
    for (let j = 0; j < 19; j++)
      part(2, x + side * 0.65, 0.31 + j * 0.302, u, 0.06, 0.056, 0.46, 0x695e52);
    for (const y of [1.76, 3.55, 5.37]) part(2, x + side * 0.36, y, u, 0.62, 0.082, 0.43, iron);
    part(1, x, 6.12, u, 0.66, 0.64, 0.68, iron, true);
    part(0, x - side * 0.83, 6.12, u - side * 0.296, 2.68, 0.46, 0.14, 0xb8472b, true);
    part(1, x - side * 1.72, 6.12, u - side * 0.296, 0.41, 0.47, 0.163, 0xd4c69d);
    part(1, x + side * 0.53, 6.12, u - side * 0.296, 0.36, 0.63, 0.25, iron);
    part(1, x, 6.12, u - side * 0.41, 0.234, 0.234, 0.14, 0x965b28);
    part(1, x, 7.57, u, 0.54, 0.16, 0.54, 0x2f3332);
  }
  // A run of galvanized conduit hangs under the east walkway. Saddles span
  // both the pipe and the girder, with staggered collars at expansion joints.
  const pipe = new T.CylinderGeometry(0.5, 0.5, 1, 8);
  beam(4, 6.45, -0.86, 0, 6.45, -0.86, length, 0.53, 0.53, 0x607666);
  for (let u = 3; u < length; u += 12) {
    beam(4, 6.45, -0.86, u - 0.12, 6.45, -0.86, u + 0.12, 0.64, 0.64, iron, false);
    part(1, 5.87, -1.199, u, 1.94, 0.104, 0.21, dark);
    part(1, 6.79, -0.735, u, 0.094, 0.923, 0.152, flange);
    part(1, 6.79, -0.713, u, 0.112, 0.178, 0.217, ochre);
    if (u % 72 === 3) beam(4, 6.45, -0.86, u + 1.23, 6.45, -0.86, u + 1.55, 0.69, 0.69, 0x726757, false);
  }
  for (const { tier, cell, items } of batches.values()) {
    const mesh = new T.InstancedMesh(tier === 3 ? bolt : tier === 4 ? pipe : metal, paint, items.length);
    mesh.name = ['钢桁与桥墩', '横撑与检修道', '枕木与轨撑', '铆钉', '东侧旧管线'][tier];
    for (let i = 0; i < items.length; i++) {
      mesh.setMatrixAt(i, items[i][0]);
      mesh.setColorAt(i, items[i][1]);
    }
    mesh.computeBoundingSphere();
    mesh.castShadow = tier === 0;
    mesh.receiveShadow = true;
    root.add(mesh);
    const range = [2860, 252, 94, 44, 360][tier];
    const local = tier > 0 && tier < 4;
    visible.push({
      mesh,
      start: local ? span * cell : 0,
      end: local ? span * (cell + 1) : length,
      limit: range * range
    });
  }
  function update(p) {
    const lateral = (p.x - center) ** 2 + (p.y - deck) ** 2,
      s = south - p.z;
    for (const b of visible) {
      const dz = max(0, b.start - s, s - b.end);
      b.mesh.visible = lateral + dz * dz < b.limit;
    }
  }
  update(scene.position);
  return { update, solid: hit.solid };
}
