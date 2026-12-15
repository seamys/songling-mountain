import { millX, millY, millZ, millClearance } from './yard-plan.js';
import { stream } from '../core/generation.js';
import * as T from 'three';

const { max, min, sqrt, abs, exp, floor } = Math;
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
export const mix = (a, b, k) => a + (b - a) * k;
export function smooth(a, b, x) {
  let k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
}
export { rng } from '../core/generation.js';
const table = new Float32Array(65536),
  rand = stream('height');
for (let j = 0; j < table.length; j++) table[j] = rand() * 2 - 1;
export function noise(x, z) {
  const X = floor(x),
    Z = floor(z);
  let a = x - X,
    b = z - Z;
  a *= a * (3 - 2 * a);
  b *= b * (3 - 2 * b);
  const i = X & 255,
    j = (X + 1) & 255,
    k = (Z & 255) * 256,
    l = ((Z + 1) & 255) * 256;
  return mix(mix(table[k + i], table[k + j], a), mix(table[l + i], table[l + j], a), b);
}
const sq = (x) => x * x,
  bell = (x) => exp(-x * x);
export const waterY = -151;
export function basin(x, z) {
  const u = (x + 742) / 539,
    v = (z + 675) / 320;
  return u * u + v * v + 0.31 * u * v + 0.19 * noise(x / 181, z / 131) + 0.087 * noise(x / 46, z / 47);
}
const pathPoints = [
  [-11, 10],
  [-11, 19],
  [-18, 25],
  [-38, 24],
  [-61, 16],
  [-93, 9],
  [-138, 12],
  [-190, 40],
  [-274, 57],
  [-362, 8],
  [-450, 27],
  [-526, 72],
  [-635, 61],
  [-755, 4],
  [-864, -32],
  [-1014, -75],
  [-1138, -152],
  [-1278, -180],
  [-1394, -232],
  [-1451, -322],
  [-1406, -423],
  [-1447, -540],
  [-1430, -669],
  [-1452, -775],
  [-1402, -890],
  [-1303, -961],
  [-1247, -975],
  [-1148, -994],
  [-1085, -1100],
  [-880, -1238],
  [-683, -1268],
  [-571, -1355],
  [-270, -1440],
  [-222, -1545],
  [-369, -1592],
  [-451, -1636],
  [-409, -1721],
  [-224, -1725],
  [14, -1691],
  [103, -1781],
  [-95, -1858],
  [-226, -1930],
  [-161, -1991],
  [48, -1931],
  [128, -1960],
  [198, -2074],
  [165, -2135],
  [132, -2144]
];
export const road = new T.CatmullRomCurve3(pathPoints.map(([x, z]) => new T.Vector3(x, 0, z)));
export const roadMap = road.getSpacedPoints(1850);
const points = road.getSpacedPoints(820),
  bins = new Map();
const key = (x, z) => floor(x / 50) * 2000 + floor(z / 50);
const pathLevel = (t) =>
  t < 0.53 ? -0.46 - 109 * smooth(0, 0.53, t) : -109.46 + 526.46 * smooth(0.53, 0.998, t);
let mid = points.findIndex((p) => p.z <= -965) / 820;
for (let i = 0; i < points.length; i++) {
  const p = points[i],
    t = i / 820;
  p.y = pathLevel(t < mid ? (t * 0.53) / mid : 0.53 + ((t - mid) * 0.47) / (1 - mid));
  for (let u = -1; u <= 1; u++)
    for (let v = -1; v <= 1; v++) {
      let id = key(p.x, p.z) + u * 2000 + v;
      if (!bins.has(id)) bins.set(id, []);
      bins.get(id).push(i);
    }
}
function track(x, z) {
  let list = bins.get(key(x, z));
  if (!list) return [999, 0];
  let best = 99999,
    h = 0;
  for (let i of list) {
    const p = points[i],
      q = points[min(i + 1, 820)],
      dx = q.x - p.x,
      dz = q.z - p.z;
    let t = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz + 0.00001)),
      s = sq(p.x + dx * t - x) + sq(p.z + dz * t - z);
    if (s < best) {
      best = s;
      h = mix(p.y, q.y, t);
    }
  }
  return [sqrt(best), h];
}
export function height(x, z) {
  const r = sqrt(x * x + z * z);
  let slope = -0.46 - 0.305 * max(3 - z, 0);
  if (x >= -28 && x <= 5 && z >= -7 && z <= 15) return slope;
  let u = x + noise(0.00069 * x, 0.00064 * z) * 206,
    v = z + noise((x - 1811) / 770, z / 750) * 164;
  let rough =
    noise(u / 550, v / 550) * 0.59 +
    noise(x / 237, z / 247) * 0.252 +
    noise((u + v) / 127, (v - u) / 138) * 0.119 +
    noise(x / 57, z / 57) * 0.062 +
    noise(x / 24, z / 23) * 0.024;
  let high = 1 - abs(noise((u - v * 0.46) / 1452, (v + u * 0.49) / 1073));
  let ridge = 1 - abs(noise((u + 114) / 536, (v + 179) / 777));
  let afar =
    316 +
    high * high * 504 +
    ridge * ridge * 118 +
    rough * 291 +
    414 * noise(u / 3658, v / 2948) +
    185 * noise(u / 1730, v / 1860) +
    360 * smooth(3400, 7740, r);
  let crest = -2314 + 0.393 * x + 174 * noise(x / 567, 15);
  let hill = -142 + bell((z - crest) / 977) * (510 + clamp(x / 1600, -0.55, 0.45) * 279) + rough * 188;
  hill +=
    391 * bell((x - 1620) / 694) * bell((z + 443) / 1794) +
    470 * bell((x + 2684) / 824) * bell((z + 902) / 1390);
  let near = -0.46 + max(-146, z * 0.264) + abs(x) * 0.006 + 124 * rough * smooth(43, 977, r);
  near += 172 * bell((x - 748) / 588) * bell((z - 139) / 443) * smooth(0, 720, r);
  let h = mix(near, hill, smooth(809, 1830, r));
  h = mix(h, afar, smooth(2421, 5190, r));
  h +=
    15 * noise(x * 0.026, z * 0.021) * smooth(435, 2736, r) +
    smooth(28, 530, r) * 2.6 * noise(x / 9, z / 8);
  if (x < 100 && x > -1600 && z < 20 && z > -1350) {
    let f = basin(x, z);
    h = mix(h, waterY + 42 * (f - 1), 1 - smooth(1.05, 2.24, f));
    h = mix(
      h,
      -108 + 3.55 * noise(x * 0.012, z * 0.012),
      1 - smooth(0.82, 1.76, sq((x + 1250) / 210) + sq((z + 970) / 127))
    );
  }
  let q = sqrt(sq(x - 132) + sq(z + 2150));
  if (q < 748) h = mix(417 - max(0, q - 34) * 0.24, h, smooth(38, 598, q));
  if (x > -1560 && x < 300 && z < 132 && z > -2240) {
    const [d, l] = track(x, z);
    h = mix(l - 0.06, h, smooth(4, 9 + min(22, r * 0.058), d));
  }
  if (z < -840) {
    const side = x / -z - 0.0614;
    const zone = (1 - smooth(0.42, 0.91, abs(side))) * smooth(855, 1520, -z);
    const upper = -z * (0.115 + 0.21 * side + 0.1 * abs(side) + 0.026 * rough);
    const seam =
      smooth(50, 440, q) * (29 * noise(x / 223, z / 266) + 37 * noise(u / 175, v / 101) + rough * 46);
    const cap =
      417 - max(0, abs(z + 2150) - 37) * 0.51 + min(0, x - 132) * 0.238 + max(0, x - 132) * 0.26 + seam;
    const m = max(cap, upper + 16 * rough);
    if (q > 41) h = mix(h, min(h, m), zone * smooth(41, 93, q));
    if (z < -3400 && side < 0.04) {
      const horizon =
        -z *
        (0.158 + 0.021 * bell((side + 0.19) / 0.167) + 0.006 * noise(x / 173, z / 173) + 0.011 * rough);
      h = max(
        h,
        mix(
          h,
          horizon,
          bell((z + 5500 + 210 * rough) / 906) *
            (1 - smooth(-0.15, 0.036, side)) *
            smooth(-0.98, -0.31, side)
        )
      );
    }
  }
  if (r > 188) {
    const warp = x + z * 0.28 + noise(u / 160, v / 208) * 59;
    const fans =
      0.54 -
      abs(
        noise(warp / 124, z / 313) + noise(warp / 48, z / 76) * 0.38 + noise(warp / 24, z / 53) * 0.192
      );
    let a = clamp(smooth(360, 1660, r) * smooth(41, 302, q));
    if (x > -1560 && x < 300 && z < 132 && z > -2240) a *= smooth(7, 53, track(x, z)[0]);
    if (x < 100 && x > -1600 && z < 20 && z > -1350) a *= smooth(1, 1.9, basin(x, z));
    h += a * (fans * 34 + noise(x / 29, z / 24) * 5.4 + noise(x / 14, z / 17) * 2.9);
  }
  if (z < -1350 && z > -2670 && x > -600 && x < 1370) {
    const qz = bell((z + 2054) / 317);
    const ascending = bell((x - 410) / 312);
    h += qz * smooth(61, 258, q) * (48 * ascending - 40 * bell((x + 307) / 281));
  }
  if (abs(x - millX) < 166 && abs(z - millZ) < 127) {
    const blend = smooth(12, 57, millClearance(x, z) + 5 * noise(x / 37, z / 31));
    h = mix(millY, h, blend);
  }
  if (r < 220) {
    const w = max(-28 - x, x - 5, -z - 7, z - 15, 0);
    h += noise(x * 0.26, z * 0.25) * 0.33 + noise(x * 0.07, z * 0.07) * 1.2;
    const bank = (3.1 * bell((x + 40) / 12) + 4.7 * bell((x - 18) / 14)) * bell((z - 3) / 27);
    h += bank * smooth(0, 12, w) * (z < 12 ? 1 : smooth(5, 14, track(x, z)[0]));
    h = mix(slope, h, smooth(0, 18, w));
  }
  return h;
}
export function avoid(x, z, k = 0) {
  if (x > -27.28 - k && x < 5.8 + k && z > -7.66 - k && z < 16 + k) return true;
  if (
    sq((x - 114) / (76 + k)) + sq((z + 2150) / (49 + k)) < 1.1 ||
    sq((x + 1250) / (158 + k)) + sq((z + 970) / (92 + k)) < 1
  )
    return true;
  if (x < 50 && x > -1600 && z < 10 && z > -1300 && basin(x, z) < 1.045 + 0.01 * k) return true;
  if (x > -1560 && x < 300 && z < 132 && z > -2240 && track(x, z)[0] < 3.7 + k) return true;
  return false;
}
