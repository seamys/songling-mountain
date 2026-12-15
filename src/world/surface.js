import { terrainAxis } from './terrain-data.js';

// The world grid is irregular. Start in the unperturbed cell, then test the
// actual triangle under the query point, using the same diagonal as tiles.js.
export function surfaceSampler(pos, axis = terrainAxis()) {
  const n = axis.length;
  if (pos.count !== n * n) throw new Error('Terrain grid and vertex counts differ');
  function address(x) {
    let lo = 0,
      hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (axis[mid] <= x) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  function triangle(x, z, a, b, c) {
    const ax = pos.getX(a),
      az = pos.getZ(a);
    const u = pos.getX(b) - ax,
      v = pos.getZ(b) - az,
      w = pos.getX(c) - ax,
      q = pos.getZ(c) - az;
    const den = u * q - w * v;
    const s = ((x - ax) * q - (z - az) * w) / den,
      t = ((z - az) * u - (x - ax) * v) / den;
    if (s < -1e-7 || t < -1e-7 || s + t > 1.0000001) return NaN;
    return pos.getY(a) * (1 - s - t) + pos.getY(b) * s + pos.getY(c) * t;
  }
  function inCell(x, z, i, j) {
    const a = j * n + i;
    const h = triangle(x, z, a, a + 1, a + n);
    return Number.isFinite(h) ? h : triangle(x, z, a + n + 1, a + n, a + 1);
  }
  return (x, z) => {
    const i = address(x),
      j = address(z);
    let h = inCell(x, z, i, j);
    if (Number.isFinite(h)) return h;
    for (let b = Math.max(0, j - 1); b <= Math.min(n - 2, j + 1); b++)
      for (let a = Math.max(0, i - 1); a <= Math.min(n - 2, i + 1); a++) {
        if (a === i && b === j) continue;
        h = inCell(x, z, a, b);
        if (Number.isFinite(h)) return h;
      }
    return pos.getY(j * n + i);
  };
}
