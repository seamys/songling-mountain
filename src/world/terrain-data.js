import * as T from 'three';
import { clamp, height, smooth, basin, noise } from './height.js';
const { min, max, abs, sqrt } = Math;
export function terrainAxis() {
  const axis = [0];
  let d = 0;
  while (d < 42100) {
    d +=
      d < 31
        ? 0.62
        : d < 115
          ? 2
          : d < 630
            ? 7.6
            : d < 2480
              ? 9.2
              : d < 3610
                ? 19
                : d < 7000
                  ? 37
                  : d < 14200
                    ? 78
                    : d < 22900
                      ? 104
                      : 440;
    axis.push(d);
  }
  axis.unshift(
    ...axis
      .slice(1)
      .map((x) => -x)
      .reverse()
  );

  return axis;
}
export const layout = { position: 3, normal: 3, uv: 2, color: 3 };

// One extra row on either side gives both workers exactly the same
// neighboring triangles to accumulate into vertex normals at a seam.
export function buildRows(axis, first, last) {
  const n = axis.length,
    start = max(0, first - 1),
    end = min(n, last + 1),
    count = (end - start) * n;
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array(count * 2), 2);
  geo.setAttribute('position', pos);
  for (let j = start; j < end; j++)
    for (let i = 0; i < n; i++) {
      let x = axis[i],
        z = axis[j];
      if (max(abs(x), abs(z)) > 173) {
        const amp = 0.14 * min(axis[i + 1] - x || 0, axis[j + 1] - z || 0);
        x += amp * noise(i * 72, j * 57);
        z += amp * noise(i * 93, j * 86);
      }
      const h = height(x, z);
      pos.setXYZ((j - start) * n + i, x, h, z);
      uv.setXY((j - start) * n + i, (x + h * 0.28) / 38, (z + h * 0.37) / 38);
    }

  const indices = new Uint32Array((n - 1) * (end - start - 1) * 6);
  let j = 0;
  for (let row = 0; row < end - start - 1; row++)
    for (let col = 0; col < n - 1; col++) {
      const a = row * n + col;
      indices[j++] = a;
      indices[j++] = a + n;
      indices[j++] = a + 1;
      indices[j++] = a + n;
      indices[j++] = a + n + 1;
      indices[j++] = a + 1;
    }
  geo.setIndex(new T.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  const norms = geo.getAttribute('normal');
  const lo = (first - start) * n,
    hi = (last - start) * n;
  const colors = new Float32Array((hi - lo) * 3);
  const mead = new T.Color(0x79804d),
    fir = new T.Color(0x3e5536),
    field = new T.Color(0x948050),
    pine = new T.Color(0x253e31),
    grit = new T.Color(0xa69a87),
    slate = new T.Color(0x65615a),
    snow = new T.Color(0xe4e9ed),
    a = new T.Color(),
    b = a.clone(),
    c = a.clone();
  for (let k = lo; k < hi; k++) {
    const x = pos.getX(k),
      z = pos.getZ(k),
      y = pos.getY(k),
      Y = norms.getY(k),
      r = sqrt(x * x + z * z);
    const m = noise(x / 450, z / 386) + noise(z / 92, x / 87) * 0.63 + noise(x / 32, z / 39) * 0.32;
    const dry =
      noise(x / 128, z / 138) * 0.5 + noise(x / 48, z / 43) * 0.32 + noise(x / 15, z / 16) * 0.18;
    a.copy(mead).lerp(field, clamp(0.49 + dry));
    b.copy(fir).lerp(pine, 0.35 + 0.25 * m);
    a.lerp(b, smooth(-0.628, 0.68, m) * 0.9 * smooth(23, 170, r));
    c.copy(slate).lerp(grit, clamp(0.65 + dry * 0.41 + norms.getX(k) * 0.3));
    a.lerp(c, max(smooth(0.95, 0.64, Y + dry * 0.087), smooth(948, 1580, y)));
    if (y > 1000) a.lerp(snow, smooth(1320, 1640, y + m * 89) * smooth(0.45, 0.96, Y));
    if (r < 160) a.lerp(field, (1 - smooth(6, 32, r)) * 0.29);
    if (y < -139 && basin(x, z) < 1.33) a.lerp(grit, 0.68);
    a.multiplyScalar(
      0.88 + dry * 0.198 + noise(x * 0.18, z * 0.18) * 0.12 + noise(x * 1.41, z * 1.75) * 0.12
    );
    if (r < 66) a.multiplyScalar(0.72 + 0.21 * noise(x * 0.462, z * 0.44) + 0.21 * smooth(23, 63, r));
    if (r < 35) a.multiplyScalar(0.41 + 0.59 * smooth(0, 4.6, max(-26 - x, x - 2.5, -3 - z, z - 12, 0)));
    a.toArray(colors, (k - lo) * 3);
  }

  return {
    position: pos.array.subarray(lo * 3, hi * 3),
    normal: norms.array.subarray(lo * 3, hi * 3),
    uv: uv.array.subarray(lo * 2, hi * 2),
    color: colors
  };
}
