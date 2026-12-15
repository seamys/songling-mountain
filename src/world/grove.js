import { clearedForWorks } from './yard-plan.js';
import { stream } from '../core/generation.js';
// Forest succession in metre coordinates. Branches, foliage, needle sprays and
// moss are generated once at load; all geometry and texture samples stay local.
import * as T from 'three';
import { cullForest } from './forest-culling.js';

export function grove(scene, height, avoid = () => false, assets, plots = []) {
  const { sin, cos, PI, max, min, abs, floor, hypot } = Math,
    tau = 2 * PI;
  const root = new T.Group();
  root.name = '山林';
  scene.add(root);
  const R = stream('grove');
  const U = (a, b) => a + (b - a) * R(),
    one = (a) => a[floor(R() * a.length)],
    C = (c, k = 1) => new T.Color(c).multiplyScalar(k),
    V = (x, y, z) => new T.Vector3(x, y, z),
    clamp = (v) => min(1, max(0, v));
  const fern = [0x6f7d49, 0x829449, 0x8c9662, 0x85965b, 0x939a55, 0x656d43, 0xb5aa6b, 0x607353];
  const fir = [0x506946, 0x617244, 0x617649, 0x545f40, 0x778158, 0x617555, 0x647548, 0x6e7653];
  const wood = [0x79604b, 0x746157, 0x726151, 0x97734e, 0x967761];
  function paper(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.lineCap = 'round';
    g.lineJoin = 'round';
    function stroke(x, y, u, v, width, col) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.strokeStyle = col;
      g.lineWidth = width;
      g.stroke();
    }
    function oval(x, y, w, h, ang, col) {
      g.beginPath();
      g.ellipse(x, y, w, h, ang, 0, tau);
      g.fillStyle = col;
      g.fill();
    }
    function tex() {
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 2;
      return t;
    }
    return { g, stroke, oval, tex };
  }
  const pale = ['#c9caaf', '#e4e9d4', '#ebeee5', '#ffffed', '#fdfffc', '#afbaab', '#9fa491', '#ffffff'];
  // Branch cards are small clusters carried on real tapering branch forks. Each
  // fine spray is built from 2 levels of twigs and individual, splayed needles.
  function needles(k) {
    const { stroke, tex } = paper(384, 512);
    const bend = U(-22, 22),
      base = 194;
    stroke(base, 511, base + bend, 32, 4, '#a48d71');
    for (let i = 0; i < 34; i++) {
      const t = (i + R()) / 34,
        x = base + bend * t,
        y = 502 - 432 * t,
        sign = i % 2 ? 1 : -1;
      const dx = sign * (1 - 0.76 * t) * U(84, 157),
        dy = -U(59, 162) * (1 - 0.71 * t);
      stroke(x, y, x + dx, y + dy, 2.1, '#aa9372');
      for (let j = 0; j < 9; j++) {
        const f = (j + R()) / 9,
          x1 = x + f * dx,
          y1 = y + f * dy,
          ang = (j % 2 ? 0.81 : 0.15) * sign + U(-0.25, 0.25);
        const L = U(17, 53) * (1 - 0.38 * f),
          ex = sin(ang) * L,
          ey = -cos(ang) * L;
        stroke(x1, y1, x1 + ex, y1 + ey, 1.6, '#9d967f');
        for (let p = 0; p < 18; p++) {
          const a = ang + U(-1.18, 1.18),
            len = U(8, 23),
            m = p / 18,
            xx = x1 + ex * m,
            yy = y1 + ey * m;
          stroke(xx, yy, xx + sin(a) * len, yy - cos(a) * len, U(1.1, 2.8), one(pale));
        }
      }
    }
    return tex();
  }
  function groundLeaf(grass) {
    const { g, oval, stroke, tex } = paper(384, 384);
    if (grass) {
      for (let i = 0; i < 126; i++) {
        const x = U(65, 312),
          u = x + U(-77, 77),
          y = U(21, 311);
        g.fillStyle = one(pale);
        g.beginPath();
        g.moveTo(x, 384);
        g.quadraticCurveTo(x + (u - x) * 0.12, y + 40, u, y);
        g.quadraticCurveTo(x + (u - x) * 0.12 + U(2, 7), y + 48, x + U(1, 4), 384);
        g.fill();
        if (i % 12 === 0)
          for (let j = 0; j < 11; j++)
            stroke(u + (x - u) * j * 0.01, y + j * 2, u + U(-6, 7), y + j * 2 - 12, 1.8, '#ffe4aa');
      }
    } else {
      for (let i = 0; i < 25; i++) {
        const a = U(-1.1, 1.1),
          dx = U(69, 174) * sin(a),
          dy = -cos(a) * U(114, 354);
        stroke(192, 383, 192 + dx, 383 + dy, 3.2, '#8e8067');
        for (let j = 0; j < 13; j++) {
          const t = U(0.19, 1),
            ang = a + (j % 2 ? -1 : 1) * U(0.4, 1),
            x = 192 + dx * t,
            y = 383 + dy * t;
          const u = sin(ang) * U(22, 53),
            v = -cos(ang) * U(16, 41);
          stroke(x, y, x + u, y + v, 1.8, '#aaa175');
          for (let p = 0; p < 5; p++) {
            const f = U(0.25, 1.2);
            oval(x + u * f, y + v * f, U(2.3, 5.7), U(7, 13), ang + U(-0.9, 0.9), one(pale));
          }
        }
      }
    }
    return tex();
  }
  function bark() {
    const { g, stroke, tex } = paper(256, 512);
    g.fillStyle = '#cac4b9';
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 3041; i++) {
      const x = U(-5, 259),
        y = U(-20, 550),
        len = U(4, 71);
      stroke(
        x,
        y,
        x + U(-2.8, 2),
        y + len,
        U(0.6, 5.6),
        one(['#b2aaa3', '#f9ece4', '#8a867f', '#64615f', '#eadad3', '#fdf3eb', '#c2b5a7'])
      );
    }
    // Hairline cracks follow the main striations without consuming planting draws.
    const fissure = stream('grove', 2, -1);
    for (let i = 0; i < 460; i++) {
      let x = fissure() * 256,
        y = fissure() * 576 - 64;
      let w = 0.32 + fissure() * 1.83;
      for (let j = 0; j < 6; j++) {
        const u = x + (fissure() - 0.5) * 3.8,
          v = y + 1 + fissure() * 12;
        stroke(x, y, u, v, w, 'rgba(52,45,37,.49)');
        stroke(x + w, y, u + w, v, w * 0.54, 'rgba(255,250,227,.37)');
        x = u;
        y = v;
        w *= 0.88;
      }
    }
    const t = tex();
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  const conifer = [needles(0), needles(1)],
    broad = groundLeaf(false),
    hay = groundLeaf(true),
    timber = bark();
  // Aerial-perspective atlases. Branch whorls form broken edges, crowns of peers
  // drift in height and hue and lower limbs remain partly transparent.
  const crownPainters = [];
  root.userData.updateCrowns = () => {
    const image = assets.conifers.image;
    if (!image?.width) return;
    for (const paint of crownPainters) paint(image);
    crownPainters.length = 0;
    delete root.userData.updateCrowns;
  };
  function atlas(cluster) {
    const w = cluster ? 288 : 192,
      h = 384;
    const { g, oval, stroke, tex } = paper(4 * w, 2 * h);
    const placements = [];
    function sketch(x, y, H, W, style) {
      placements.push([x, y, H, W, style]);
      const top = y - H,
        lean = U(-0.05, 0.05) * H,
        low = U(0.55, 0.91),
        axis = (a) => x + lean * (1 - a);
      stroke(x, y, x + lean, top, max(1, H * 0.022), '#8f8175');
      for (let i = 0; i < 45; i++) {
        const a = (1 - i / 45) * low,
          b = top + a * H,
          d = i % 2 === 1 ? -1 : 1;
        const s = axis(a),
          p = W * (style === 1 ? sin(a * PI * 0.97) ** 0.48 : Math.pow(a, 0.64)) * U(0.39, 1.1);
        const dy = (style === 1 ? -0.17 : U(-0.11, 0.29)) * p;
        stroke(s, b, s + d * p, b + dy, max(1, H * 0.009), '#8e826c');
        for (let j = 0; j < 16; j++) {
          const r = R(),
            xx = s + d * p * r,
            yy = b + dy * r + U(-0.04, 0.04) * H,
            lev = 0.42 + 0.58 * a;
          const rad = U(0.011, 0.042) * H * lev;
          oval(xx, yy, rad, rad * U(0.79, 1.96), d * U(0.35, 1.37), one(pale));
          if (j % 3 === 0)
            stroke(xx, yy, xx + d * rad * 1.6, yy - rad * 2.2, max(1, rad * 0.33), '#daddc9');
        }
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = ((i % 4) + 0.5) * w,
        y = (1 + floor(i / 4)) * h - 12;
      if (cluster) {
        const n = 4 + (i % 5);
        for (let k = 0; k < n; k++)
          sketch(
            x + (k / (n - 1) - 0.5) * w * 0.72,
            y - U(1, 38),
            U(0.4, 0.839) * h,
            U(0.096, 0.163) * w,
            i % 3
          );
      } else sketch(x, y, h * 0.897, U(0.28, 0.43) * w, i % 4);
    }
    const texture = tex();
    // Replace the sketch atlas once the locally packaged foliage has decoded.
    // Preserve planting and random draws even if that asset is unavailable.
    crownPainters.push((image) => {
      g.clearRect(0, 0, w * 4, h * 2);
      g.save();
      g.filter = 'saturate(0.6) brightness(170%)';
      for (const [x, y, H, W, style] of placements) {
        const species = style === 1 && H < 0.72 * h ? 2 : 1;
        const size = image.width / 3;
        g.save();
        g.beginPath();
        g.rect(Math.floor(x / w) * w + 1, Math.floor(y / h) * h + 1, w - 2, h - 2);
        g.clip();
        g.translate(x, y);
        if ((x + y) % 3 > 1.5) g.scale(-1, 1);
        g.drawImage(
          image,
          species * size + 2,
          1,
          size - 4,
          image.height - 2,
          -W * 1.09,
          -H,
          W * 2.18,
          H
        );
        g.restore();
      }
      g.restore();
      texture.needsUpdate = true;
    });
    return texture;
  }
  const treetop = atlas(false),
    pinebelt = atlas(true);
  function geometry() {
    const pos = [],
      col = [],
      uv = [];
    function pt(p, c, u, v) {
      pos.push(p.x, p.y, p.z);
      col.push(c.r, c.g, c.b);
      uv.push(u, v);
    }
    function quad(a, b, c, d, base, tip, u0 = 0, u1 = 1, y0 = 0, y1 = 1) {
      pt(a, base, u0, y0);
      pt(b, base, u1, y0);
      pt(c, tip, u1, y1);
      pt(a, base, u0, y0);
      pt(c, tip, u1, y1);
      pt(d, tip, u0, y1);
    }
    function stem(a, b, r, s, n, wood, rep = 1, off = 0) {
      const dir = b.clone().sub(a).normalize(),
        x = V(0, 0, 1).cross(dir).normalize(),
        z = dir.clone().cross(x);
      const ring = (p, k, j) =>
        p
          .clone()
          .addScaledVector(x, k * cos((j * tau) / n))
          .addScaledVector(z, k * sin((j * tau) / n));
      for (let i = 0; i < n; i++) {
        const base = C(wood, U(0.76, 1.08));
        quad(
          ring(a, r, i),
          ring(a, r, i + 1),
          ring(b, s, i + 1),
          ring(b, s, i),
          base,
          C(wood, U(0.96, 1.21)),
          i / n,
          (i + 1) / n,
          off,
          off + rep
        );
      }
    }
    function tuft(a, b, ang, w1, w2, c, skew = 0) {
      const u = V(cos(ang), skew, sin(ang));
      quad(
        a.clone().addScaledVector(u, -w1),
        a.clone().addScaledVector(u, w1),
        b.clone().addScaledVector(u, w2),
        b.clone().addScaledVector(u, -w2),
        C(c, 0.59),
        C(c, 1.26)
      );
    }
    function finish() {
      const g = new T.BufferGeometry();
      for (const [key, ar, n] of [
        ['position', pos, 3],
        ['color', col, 3],
        ['uv', uv, 2]
      ])
        g.setAttribute(key, new T.Float32BufferAttribute(ar, n));
      g.computeVertexNormals();
      return g;
    }
    return { quad, stem, tuft, finish };
  }
  const all = [];
  function group(name, geo, map = null, cut = 0, kind = 'wood', shadow = true) {
    const b = { name, geo, map, cut, kind, shadow, items: [] };
    all.push(b);
    return b;
  }
  const put = (b, x, y, z, w, h, c, rot = R() * tau, d = w) => b.items.push([x, y, z, w, h, d, rot, c]);
  const specimens = [];
  function specimen(k) {
    const slim = k % 3 === 2,
      old = k % 4 === 1,
      birch = k === 6,
      thin = k >= 7;
    const log = geometry(),
      fol = geometry();
    const tilt = U(-0.064, 0.058),
      curve = U(-0.047, 0.039),
      base = birch ? 0.19 : old ? 0.446 : slim ? 0.17 : U(0.237, 0.378);
    const profile = (t) => V(tilt * t + curve * sin(t * PI), t, 0.0095 * (sin(t * 9) - t));
    const rad = U(0.012, 0.017),
      hue = one(wood),
      bough = birch ? 0x8e984f : one(fir),
      n = thin ? 4 : 8;
    const shells = thin
      ? [
          [-0.02, 1.22],
          [0.43, 0.65],
          [0.956, 0.07]
        ]
      : [
          [-0.055, 1.68],
          [0.019, 1.28],
          [0.078, 1.05],
          [0.22, 0.88],
          [0.401, 0.736],
          [0.61, 0.51],
          [0.78, 0.31],
          [0.934, 0.12],
          [1, 0.013]
        ];
    for (let j = 1; j < shells.length; j++) {
      const [a, r] = shells[j - 1],
        [b, s] = shells[j];
      log.stem(profile(a), profile(b), r * rad, s * rad, n, hue, (b - a) * 5, a * 5);
    }
    if (!thin)
      for (let j = 0; j < 7; j++) {
        const a = (j * tau) / 7 + U(-0.16, 0.16);
        const p = V(0.039 * cos(a), 0.009, 0.039 * sin(a));
        log.stem(profile(0.048), p, 0.0095, 0.0055, 5, hue);
        log.stem(p, V(0.072 * cos(a), -0.017, 0.072 * sin(a)), 0.0055, 0.0008, 4, hue);
      }
    const tiers = thin ? 11 : 19,
      branches = thin ? 3 : 4;
    for (let i = 0; i < tiers; i++) {
      const f = (i + R() * 0.32) / tiers,
        y = base + (1 - base) * f;
      const w =
        (0.21 + 0.041 * sin(i * 3.7)) *
          (slim ? 0.79 : 1) *
          (birch ? sin(PI * (f * 0.86 + 0.11)) ** 0.53 : (1 - f) ** (old ? 0.37 : 0.6)) +
        0.018;
      for (let j = 0; j < branches; j++) {
        const t = y + U(-0.013, 0.015),
          p = profile(t),
          a = i * 1.68 + (j * tau) / branches + U(-0.49, 0.43),
          L = w * U(0.57, 1.07);
        const rise = U(-0.26, 0.23) + f * 0.167;
        const tip = p.clone().add(V(cos(a) * L, rise * L + 0.011, sin(a) * L));
        const elbow = p.clone().lerp(tip, 0.39);
        elbow.y -= L * U(0.013, 0.123);
        const elbow2 = elbow.clone().lerp(tip, 0.62);
        elbow2.y -= 0.011;
        if (!thin && f < 0.79) {
          log.stem(p, elbow, L * 0.019, L * 0.011, 3, hue);
          log.stem(elbow, elbow2, L * 0.011, L * 0.004, 3, hue);
        }
        const hueF = C(bough, U(0.72, 1.25) * (0.79 + 0.28 * f));
        const len = thin ? 2 : 6;
        for (let q = 0; q < len; q++) {
          const r = q === 0 ? 0.16 : U(0.23, 0.92),
            ang = a + (q === 0 ? 0 : (q % 2 === 1 ? 1 : -1) * U(0.46, 1.24));
          const root = q ? elbow.clone().lerp(tip, r) : thin ? p : elbow;
          const size = L * (q === 0 ? 0.78 : U(0.18, 0.57)),
            cap = U(0.006, 0.057) * (1 - 0.59 * f);
          const end = root
            .clone()
            .add(V(cos(ang) * size, cap + (q === 0 ? (tip.y - root.y) * 0.6 : 0), sin(ang) * size));
          const width = (thin ? 0.47 : 0.162) * L + U(0.004, 0.014);
          fol.tuft(root, end, ang + 1.57 + U(-0.98, 0.98), width * 0.58, width, hueF, U(-1.05, 1.21));
        }
      }
    }
    if (!thin)
      for (let i = 0; i < 13; i++) {
        const a = R() * tau,
          y = U(0.095, base),
          r = U(0.019, 0.064),
          p = profile(y);
        log.stem(p, p.clone().add(V(cos(a) * r, U(-0.027, 0.025), sin(a) * r)), 0.0023, 0.0009, 4, hue);
      }
    for (let j = 0; j < 6; j++) fol.tuft(profile(0.924), profile(1.016), j * 0.67, 0.017, 0.012, bough);
    specimens.push([
      group('老松与枝杈', log.finish(), timber, 0, 'wood', !thin),
      group('松针与青冈', fol.finish(), birch ? broad : conifer[k % 2], 0.255, 'leaf', !thin)
    ]);
  }
  for (let k = 0; k < 10; k++) specimen(k);

  function atlasPlane(k, many) {
    const g = geometry(),
      u = (k % 4) / 4,
      v = floor(k / 4) / 2;
    g.quad(
      V(-0.5, 0, 0),
      V(0.5, 0, 0),
      V(0.5, 1, 0),
      V(-0.5, 1, 0),
      C(0xd7e6e2, 0.48),
      C(0xfffff4, 1.19),
      u + 0.002,
      u + 0.248,
      v + 0.005,
      v + 0.495
    );
    return group(
      many ? '高山群落' : '林缘松冠',
      g.finish(),
      many ? pinebelt : treetop,
      many ? 0.265 : 0.199,
      'far',
      false
    );
  }
  const medium = [],
    farthest = [];
  for (let k = 0; k < 8; k++) {
    medium.push(atlasPlane(k, false));
    farthest.push(atlasPlane(k, true));
  }
  function grassTuft(n, s) {
    const g = geometry();
    for (let i = 0; i < n; i++) {
      const a = U(-0.41, 0.43) + (tau * i) / n,
        d = U(0.091, s),
        x = d * cos(a),
        z = d * sin(a);
      g.tuft(
        V(x * 0.57, -0.078, z * 0.57),
        V(x, U(0.44, 1.07), z),
        a + PI * 0.5 + U(-0.52, 0.52),
        0.37,
        U(0.39, 0.57),
        0xffffff,
        U(-0.22, 0.22)
      );
    }
    return g.finish();
  }
  const brush = group('林下杜松', grassTuft(10, 0.67), broad, 0.268, 'leaf');
  const grass = group('枯草穗', grassTuft(4, 0.49), hay, 0.165, 'leaf', false);
  const moss = [];
  for (let i = 0; i < 5; i++) {
    const geo = new T.DodecahedronGeometry(1, i === 0 ? 2 : 1),
      c = [],
      p = geo.attributes.position;
    const tilt = U(-0.24, 0.32);
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        y = p.getY(k),
        z = p.getZ(k),
        d = 1 + 0.176 * sin(x * 8 + z * 5 + y * 9 + i * 11) + 0.091 * cos(x * 16 - y * 14);
      const py = min(0.69 + 0.046 * sin(x * 8 + z * 11), y * d) + x * tilt;
      p.setXYZ(k, x * d, py, z * d);
      const shade = clamp(py + 0.264 * sin(x * 7 + z * 6) - U(0.07, 0.33)) ** 0.8;
      const col = C(0xa8a193)
        .lerp(C(0x6d7839), shade)
        .multiplyScalar((0.745 + py * 0.46) * U(0.81, 1.156));
      c.push(...col.toArray());
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    geo.computeVertexNormals();
    moss.push(group('地衣与苔石', geo, null, 0, 'moss'));
  }
  const under = geometry();
  const towards = (x, z, x0, z0, x1, z1, r, p) => {
    const a = x1 - x0,
      b = z1 - z0,
      k = ((x - x0) * a + (z - z0) * b) / (a * a + b * b);
    return k > -0.095 && k < 1.15 && abs((x - x0) * b - (z - z0) * a) < (r + p * k) * hypot(a, b);
  };
  const closeView = (x, z) =>
    towards(x, z, 11, -29, -10, 3, 3.58, 7.4) ||
    towards(x, z, -31, -26, -10, 3, 3.3, 7.2) ||
    towards(x, z, -17.6, 24, -8, 7, 2.56, 1.45);
  const safe = (x, z, k = 0) =>
    !(x > -27 - k && x < 5.7 + k && z > -7.6 - k && z < 16 + k) && !avoid(x, z, k);
  function openWindow(x, y, z, w, h) {
    const r = 5 - z;
    return (
      r > 0 &&
      r < 2150 &&
      abs(x - r * 0.0612) < w * 0.27 + max(1.7, 0.087 * r) &&
      y + h > 1.1 + r * 0.187
    );
  }
  // Occlusion beneath needle litter, stones and grasses follows the terrain.
  const ao = paper(64, 64);
  const radial = ao.g.createRadialGradient(32, 32, 0, 32, 32, 32);
  radial.addColorStop(0, 'rgba(53,35,23,.64)');
  radial.addColorStop(0.54, 'rgba(48,53,25,.24)');
  radial.addColorStop(1, 'rgba(51,65,30,0)');
  ao.g.fillStyle = radial;
  ao.g.fillRect(0, 0, 64, 64);
  const stains = group(
    '林下积荫',
    new T.PlaneGeometry(1, 1).rotateX(-PI / 2),
    ao.tex(),
    0,
    'shadow',
    false
  );
  function shade(x, y, z, r) {
    const m = new T.Matrix4(),
      a = height(x - r * 0.49, z) - height(x + r * 0.49, z),
      b = height(x, z - r * 0.49) - height(x, z + r * 0.49);
    const n = V(a, r, b).normalize(),
      q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), n);
    stains.items.push(m.compose(V(x, y + 0.042, z), q, V(r, 1, r * U(0.79, 1.04))));
  }
  const placed = [];
  function pine(x, z, natural = true) {
    const d = hypot(x + 10, z - 3);
    if (!safe(x, z, 1.26) || closeView(x, z)) return;
    const y = height(x, z),
      h = U(10.7, 23.3) * (R() < 0.21 ? 0.66 : 1),
      w = h * U(0.81, 1.16);
    if (!Number.isFinite(y) || openWindow(x, y, z, w, h)) return;
    const k = d > 74 ? floor(U(7, 10)) : floor(U(0, 7));
    const gap = d > 74 ? 3.8 : 3.04;
    for (const p of placed) if ((x - p.x) ** 2 + (z - p.z) ** 2 < gap * gap) return;
    placed.push({ x, z });
    const a = R() * tau,
      pair = specimens[k],
      l = U(0.71, 1.14);
    if (
      z < -7.6 &&
      z > -140 &&
      x / (5 - z) > -0.19 &&
      x / (5 - z) < 0.354 &&
      y + h > 1.7 - (5 - z) * 0.062
    ) {
      R();
      return;
    }
    const trim =
      z < -7.6 &&
      z > -118 &&
      x / (5 - z) > -0.31 &&
      x / (5 - z) < 0.478 &&
      y + h > 1.7 - (5 - z) * 0.062;
    if (trim) {
      R();
      if (d < 67) {
        R();
        R();
      }
      return;
    }
    put(pair[0], x, y - 0.122, z, w, h, C(0xffffff, l), a);
    put(
      pair[1],
      x,
      y - 0.122,
      z,
      w,
      h,
      C(one([0xf5ffe6, 0xfffff4, 0xfcffe8, 0xe8fcff, 0xfbf3cb]), l),
      a
    );
    if (d < 67) shade(x, y, z, U(2.49, 4.4));
  }
  for (const p of [
    [7.9, 3.1],
    [-28.86, -0.65],
    [-22.7, 18.82],
    [-27.7, 19.9],
    [8.7, -7.2],
    [-3.7, 18.2],
    [7.15, 13.23],
    [1, 22.8],
    [-27.8, -13.5],
    [-15.8, -13.4]
  ])
    pine(...p);
  // Dense, uneven shelter belt around the clearing and across the upslope.
  for (let i = 0; i < 1180; i++) {
    const a = R() * tau,
      r = U(13, 76),
      x = -10 + r * cos(a),
      z = 3 + r * sin(a);
    if (sin(x * 0.19) + cos(z * 0.12) < -0.86 && R() < 0.58) continue;
    pine(x, z);
  }
  for (let i = 0; i < 1934; i++) {
    const a = R() * tau,
      r = U(75, 143);
    pine(-10 + r * cos(a), 3 + r * sin(a));
  }
  function copse(x, z, d, packed) {
    if (!safe(x, z, packed ? 6.1 : 1.3)) return;
    const y = height(x, z);
    if (!Number.isFinite(y) || y > U(672, 1282)) return;
    const life = U(0.74, 1.31),
      h = life * (packed ? 14.6 : 12.8),
      w = h * (packed ? U(0.96, 1.49) : U(0.383, 0.631));
    if (openWindow(x, y, z, w, h)) return;
    const col = C(one(fir), U(0.66, 1.073));
    if (
      z < -897 + 108 * sin(x * 0.017) + 56 * cos(x * 0.033) &&
      z > -2430 + 62 * sin(x * 0.024) &&
      Math.abs(x) < 890 + 104 * sin(z * 0.01) &&
      (packed || Math.sin(x * 0.501 - z * 0.703) < 0.953)
    ) {
      R();
      return;
    }
    if (packed) {
      const slope = max(abs(height(x + 9, z) - y), abs(height(x, z + 9) - y));
      if (slope > 3.6) {
        put(one(medium), x, y - 2.3, z, h * 0.41, h * 0.76, col, 0, h * 0.41);
        return;
      }
    }
    if (d > 700) col.lerp(C(0x666e52), 0.47);
    put(one(packed ? farthest : medium), x, y - (packed ? h * 0.24 : 1.84), z, w, h, col, 0, w);
  }
  for (let i = 0; i < 2630; i++) {
    const a = R() * tau,
      d = i < 643 ? U(146, 623) : U(580, 3860),
      cx = d * cos(a),
      cz = d * sin(a);
    const f = sin(cx * 0.017) + cos(cz * 0.018) + sin((cx + cz) * 0.009) + sin(cz * 0.041 + cx * 0.012);
    if (f < -1.27 && R() < 0.86) continue;
    const n = d < 620 ? 34 : 46;
    for (let j = 0; j < n; j++) {
      const r = U(0, d < 620 ? 62 : 148),
        phi = R() * tau,
        x = cx + r * cos(phi),
        z = cz + r * sin(phi);
      const dist = hypot(x + 10, z - 3);
      if (dist < 136) continue;
      copse(x, z, dist, dist > U(452, 675));
    }
  }
  for (let i = 0; i < 8630; i++) {
    const f = R() < 0.54,
      x = (f ? -1250 : 132) + U(-390, 390),
      z = (f ? -970 : -2150) + U(-326, 326);
    copse(x, z, hypot(x, z), false);
  }
  function patch(cx, cz, n, r, garden = false) {
    const rocky = R() < 0.61,
      rich = R() < 0.6;
    for (let i = 0; i < n; i++) {
      const a = R() * tau,
        s = U(0.11, r),
        x = cx + s * sin(a),
        z = cz + s * cos(a);
      if (!safe(x, z, 0.065) && !(garden && z < -5.88 && x > -26.5 && x < 5.97)) continue;
      const y = height(x, z);
      if (!Number.isFinite(y)) continue;
      const j = R(),
        near = hypot(x + 10, z - 3) < 47;
      if (rocky && j < 0.156) {
        const size = U(0.15, i === 0 || garden ? 1.34 : 0.697);
        const h = size * U(0.53, 1.23);
        put(
          one(moss),
          x,
          y - 0.113 * size,
          z,
          size,
          h,
          C(0xffffff, U(0.61, 1.02)),
          R() * tau,
          size * U(0.52, 1.23)
        );
        if (near && size > 0.41) shade(x, y, z, size * 2.53);
      } else if (j < (rich ? 0.36 : 0.19)) {
        const h = U(0.35, garden ? 1.884 : 1.37);
        put(brush, x, y - 0.049, z, h * U(0.73, 1.18), h, C(one(fern), U(0.65, 1.24)));
        if (near) shade(x, y, z, h * 1.43);
      } else {
        const h = U(0.17, garden ? 0.76 : 0.557);
        put(
          grass,
          x,
          y - 0.025,
          z,
          h * U(0.74, 1.45),
          h,
          C(
            one(rich ? [0xaab97b, 0x899058, 0x91a05a] : [0xd2b470, 0xbf9958, 0xc3b171, 0xaab278]),
            U(0.73, 1.28)
          )
        );
      }
    }
  }
  for (let i = 0; i < 537; i++) {
    const r = U(14, 102),
      a = R() * tau;
    patch(-10 + r * cos(a), 3 + r * sin(a), 31, U(2.12, 6.37));
  }
  for (let i = 0; i < 77; i++) patch(U(-28, 6), U(-12, -6.4), 23, 2.66, true);
  for (let i = 0; i < 34; i++) patch(R() < 0.5 ? U(6, 10) : U(-30, -27), U(-8, 16), 31, 2.44);
  // Partially fallen and broken trunks occur along the contour of the hill.
  for (let i = 0; i < 31; i++) {
    const a = R() * tau,
      t = U(18, 62),
      x = -10 + t * cos(a),
      z = 3 + t * sin(a),
      l = U(2.1, 6.7),
      v = U(-0.57, 0.57),
      dx = l * cos(v),
      dz = l * sin(v);
    if (!safe(x, z, 1) || !safe(x + dx, z + dz, 1) || !safe(x + 0.5 * dx, z + 0.5 * dz, 0.67)) continue;
    const p = V(x, height(x, z) + 0.057, z),
      q = V(x + dx, height(x + dx, z + dz) + 0.104, z + dz),
      s = U(0.074, 0.213);
    if (z > 22 && z < 42 && x > -41 && x < -12) {
      q.z += 1.813;
      q.y = height(q.x, q.z) + 0.067;
      p.y = height(p.x, p.z) + 0.057;
    }
    under.stem(p, q, s, s * U(0.54, 0.87), 7, one(wood), 3);
    for (let j = 0; j < 6; j++) {
      const m = p.clone().lerp(q, U(0.17, 0.982));
      under.stem(
        m,
        m.clone().add(V(U(-0.33, 0.22), U(0.085, 0.67), U(-0.65, 0.65))),
        s * 0.23,
        s * 0.061,
        4,
        one(wood)
      );
    }
  }
  for (let i = 0; i < 563; i++) {
    let x = U(-26.8, 4.1),
      z = U(-6.92, -2.11),
      y = height(x, z);
    if (z > -3.3 && x < -4.23) continue;
    if (i % 7 === 1) {
      const w = U(0.12, 0.69);
      put(one(moss), x, y - 0.11, z, w, w * U(0.7, 1.32), C(0xffffff, U(0.61, 0.9)));
      shade(x, y, z, w * 2.15);
    } else if (i % 3 === 0) {
      const h = U(0.16, 0.92);
      put(brush, x, y - 0.03, z, h * 0.91, h, C(one(fern), U(0.54, 1.24)));
    } else {
      const h = U(0.128, 0.46);
      put(grass, x, y, z, h, h, C(0x888944, U(0.51, 1.42)));
    }
  }
  for (let i = 0; i < 14; i++) {
    let x = -25.24 + 2.11 * i,
      z = x > -4 ? -3.45 : -5.58;
    shade(x, height(x, z), z, 2.39);
  }
  const spray = group('新梢', grassTuft(5, 0.41), assets.bough, 0.195, 'twig');
  for (let k = 0; k < 7; k++) {
    let host = specimens[k][0].items;
    for (const [x, y, z, w, h] of host) {
      if (hypot(x + 10, z - 3) > 49) continue;
      for (let j = 0; j < 41; j++) {
        const ang = j * 2.41,
          t = U(0.41, 0.962),
          L = w * (1 - t) ** 0.64 * 0.2,
          size = U(0.26, 0.69);
        put(spray, x + L * cos(ang), y + t * h, z + L * sin(ang), size, size * 1.11, C(0xd9ebb9, 0.82));
      }
    }
  }
  // Clumps of young understory descend from the timber line in uneven bands.
  for (let j = 0; j < 82; j++) {
    const z = U(-85, -15),
      x = U(-0.47, 0.71) * (5 - z);
    if (!safe(x, z, 1.2)) continue;
    patch(x, z, 21, U(1.22, 4.3));
    let h = U(1.31, 5.75);
    if (R() < 0.33) put(brush, x, height(x, z) - 0.15, z, h * 0.36, h * 0.26, C(0x758048));
  }
  for (let j = 0; j < 896; j++) {
    let x = U(-2420, -680),
      z = U(-1830, -438);
    if (abs(sin(x * 0.021) + sin(z * 0.016)) < 0.57) continue;
    for (let k = 0; k < 15; k++) {
      const xx = x + U(-48, 48),
        zz = z + U(-51, 51);
      copse(xx, zz, hypot(xx, zz), false);
    }
  }
  // A long overhanging limb above the stone jamb, carried by the lee side pine.
  const boughs = geometry();
  const branchBase = V(-6.38, 5.11, -11.54),
    branchEnd = V(-1.37, 5.733, -11.19);
  const anchor = V(-6.36, 3.89, -11.11);
  under.stem(V(-6.31, -4.76, -10.86), anchor, 0.197, 0.132, 8, 0x6e4c29, 5);
  under.stem(anchor, branchBase, 0.134, 0.105, 7, 0x6c492b, 1);
  const branch = (t) =>
    branchBase
      .clone()
      .lerp(branchEnd, t)
      .add(V(0, 0.19 * sin(6.23 * t), 0.16 * sin(t * 7.3)));
  for (let f = 0; f < 9; f++)
    under.stem(branch(f / 9), branch((f + 1) / 9), 0.102 - 0.009 * f, 0.091 - 0.009 * f, 7, 0x694734);
  for (let k = 0; k < 19; k++) {
    const t = 0.09 + k * 0.047,
      a = branch(t),
      b = a
        .clone()
        .add(V(U(0.31, 0.86), U(-1.27, 0.61) * (0.43 + sin(t * 3.14) * 0.56), U(-0.94, 0.72)));
    under.stem(a, b, 0.036, 0.008, 5, 0x503829);
    for (let j = 0; j < 14; j++) {
      const p = a.clone().lerp(b, U(0.15, 1)),
        q = p.clone().add(V(U(-0.25, 0.59), U(-0.45, 0.61), U(-0.46, 0.59)));
      const delta = q.clone().sub(p),
        wide = delta
          .clone()
          .cross(V(0, 0, 1))
          .normalize()
          .multiplyScalar(U(0.16, 0.344));
      boughs.quad(
        p.clone().sub(wide),
        p.clone().add(wide),
        q.clone().add(wide),
        q.clone().sub(wide),
        C(0x557f57),
        C(0xb5d0a7)
      );
    }
  }
  // Above the lintel the leader splits into two storm-worn crowns.
  const fork = [branchBase, V(-6.78, 6.919, -11.729), V(-7.28, 9.28, -11.181), V(-7.12, 10.84, -11.032)];
  for (let j = 0; j < fork.length - 1; j++)
    under.stem(fork[j], fork[j + 1], 0.103 - 0.029 * j, 0.078 - 0.029 * j, 7, 0x6a4931, 2);
  const branches = stream('branch');
  const range = (a, b) => a + (b - a) * branches();
  for (let j = 0; j < 25; j++) {
    const f = j * 0.118,
      r = floor(f),
      a = fork[r].clone().lerp(fork[r + 1], f - r);
    const ang = j * 2.411,
      d = (1.46 - f * 0.334) * range(1.19, 2.264);
    const b = a.clone().add(V(d * cos(ang), range(-0.1, 1.22), d * sin(ang)));
    const bend = a
      .clone()
      .lerp(b, 0.464)
      .add(V(0.06, -0.286, 0.09));
    under.stem(a, bend, 0.061, 0.041, 6, 0x60432c);
    under.stem(bend, b, 0.041, 0.022, 5, 0x664224);
    for (let k = 0; k < 19; k++) {
      const p = bend.clone().lerp(b, range(0.04, 1.16));
      const end = p.clone().add(V(range(-0.62, 0.62), range(0.15, 0.84), range(-0.61, 0.61)));
      const right = V(range(-0.4, 0.43), range(-0.127, 0.138), range(-0.5, 0.47));
      boughs.quad(
        p.clone().sub(right),
        p.clone().add(right),
        end.clone().add(right),
        end.clone().sub(right),
        C(0x516542),
        C(0x9db390)
      );
    }
  }
  for (let j = 0; j < 7; j++) {
    const a = anchor.clone().lerp(branchBase, j / 7);
    a.y -= 0.38;
    const b = a.clone().add(V(-0.74 - j * 0.22, 0.18 + sin(j) * 0.58, 1.68 * cos(1.8 * j)));
    under.stem(a, b, 0.064, 0.014, 6, 0x694732, 2);
    for (let k = 0; k < 12; k++)
      boughs.tuft(
        a.clone().lerp(b, range(0.57, 0.98)),
        b.clone().add(V(range(-0.66, 0.54), range(-0.55, 0.85), range(-0.67, 0.58))),
        k * 1.84,
        0.22,
        0.43,
        0x9aa388,
        0.41
      );
  }
  const boughBatch = group('窗顶长枝', boughs.finish(), assets.bough, 0.181, 'twig', false);
  put(boughBatch, 0, 0, 0, 1, 1, C(0xffffff, 0.94), 0, 1);
  for (let j = 0; j < 8; j++) {
    const f = j / 8,
      base = branch(f);
    const q = base.clone().add(V(0.427, -0.443 + f * 0.3, -0.532));
    under.stem(base, q, 0.067, 0.049, 5, 0x795d3a);
    for (let i = 0; i < 3; i++)
      put(
        spray,
        q.x + i * 0.17,
        q.y - 0.212,
        q.z + sin(j * 3.5) * 0.21,
        0.69,
        0.56,
        C(0x93ad76),
        i * 0.938
      );
  }
  for (const [x, z, w] of plots) {
    for (let k = 0; k < 18; k++) {
      const a = R() * tau,
        d = w + U(3.84, 10.91),
        i = x + cos(a) * d,
        j = z + sin(a) * d;
      if (plots.some(([X, Z, width]) => hypot(i - X, j - Z) < width + 2.7)) continue;
      if (abs(j - (-975 - 0.24 * (i + 1250))) < 7.44) continue;
      let y = height(i, j);
      if (k < 5) {
        let h = U(7.12, 14.44),
          s = h * U(0.87, 1.36),
          p = specimens[floor(U(0, 7))],
          r = R() * tau;
        put(p[0], i, y - 0.36, j, s, h, C(0xffffff, 0.86), r);
        put(p[1], i, y - 0.36, j, s, h, C(0xf8fbe5, 1.2), r);
        shade(i, y, j, 6.8);
      } else {
        put(brush, i, y - 0.14, j, U(1, 2.65), U(1.1, 3.94), C(one(fern)));
      }
    }
  }
  const fall = group('倒木与枯枝', under.finish(), timber);
  put(fall, 0, 0, 0, 1, 1, C(0xffffff), 0, 1);
  const temp = new T.Object3D();
  const detailed = new Set([...specimens.flat(), ...moss]);
  const heavy = [];
  for (const b of all) {
    // Apply new clearings after planting so earlier seed streams remain intact.
    if (b.kind === 'far') b.items = b.items.filter(([x, , z, w]) => !clearedForWorks(x, z, w * 0.64));
    if (!b.items.length) continue;
    const far = b.kind === 'far',
      contact = b.kind === 'shadow';
    const props = { map: b.map, alphaTest: b.cut, side: T.DoubleSide, vertexColors: !contact };
    let mat;
    if (far) {
      mat = new T.MeshBasicMaterial({ ...props, alphaToCoverage: true });
      mat.onBeforeCompile = (s) => {
        // Axial billboards replace crossed triangles at a distance.
        s.vertexShader = s.vertexShader.replace(
          '#include <begin_vertex>',
          `
         #include <begin_vertex>
         vec3 viewer=cameraPosition-instanceMatrix[3].xyz;
         vec2 lineOfSight=normalize(viewer.xz+vec2(.000001));
         transformed.xz=position.x*vec2(lineOfSight.y,-lineOfSight.x)
               -position.y*lineOfSight*.46*smoothstep(.55,.98,abs(normalize(viewer).y));
           transformed.xz*=smoothstep(72.,110.,length(viewer));
       `
        );
      };
    } else if (contact) {
      mat = new T.MeshBasicMaterial({
        ...props,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2
      });
    } else {
      mat = new T.MeshLambertMaterial(props);
      if (b.kind === 'leaf') {
        mat.alphaToCoverage = true;
        mat.emissive.setRGB(0.0042, 0.0067, 0.003);
        mat.color.setRGB(0.931, 0.872, 0.865);
        mat.onBeforeCompile = (s) => {
          s.uniforms.spray = { value: assets.conifers };
          s.fragmentShader =
            'uniform sampler2D spray;\n' +
            s.fragmentShader.replace(
              '#include <normal_fragment_begin>',
              `
           #include <normal_fragment_begin>
           vec2 branchUV=vMapUv;
           vec4 j=texture2D(spray,vec2(.345+.224*branchUV.x,.247+branchUV.y*.49));
           float mottled=dot(j.rgb,vec3(.33,.54,.13));
           // Preserve the fine alpha-to-coverage boundary of the blades.
           float tip = smoothstep(.03,.93,branchUV.y);
           diffuseColor.rgb*=mix(vec3(.47,.52,.50),vec3(1.04,1.01,.88),tip)
               *(.55+min(mottled*4.8,1.21)+.11*j.a);
           normal=normalize(normal*faceDirection*.63+mat3(viewMatrix)*vec3(0.,.77,0.));
         `
            );
        };
      }
    }
    if (b.name === '松针与青冈') {
      mat.onBeforeCompile = (s) => {
        s.uniforms.bough = { value: assets.bough };
        s.fragmentShader =
          'uniform sampler2D bough;\n' +
          s.fragmentShader.replace(
            '#include <normal_fragment_begin>',
            `
         #include <normal_fragment_begin>
         vec4 tw=texture2D(bough,vMapUv);
         float luma=dot(tw.rgb,vec3(.26,.62,.12));
         float tip=smoothstep(.1,.89,vMapUv.y);
         float coverage=tw.a+.90*(1.-smoothstep(.21,.65,vMapUv.y));
         #ifdef ALPHA_TO_COVERAGE
           diffuseColor.a*=smoothstep(.035,.33,coverage);
           if(diffuseColor.a<.02)discard;
         #else
           if(coverage<.14)discard;
         #endif
         diffuseColor.rgb*=mix(vec3(.59,.74,.77),vec3(.96,.98,1.05),tip)
          *(.38+min(1.51,luma*2.95)+tw.a*.17);
         // Keep the sky-facing side consistent across opposing views.
         normal=normalize(normal*faceDirection*.68+mat3(viewMatrix)*vec3(0.,.84,0.));
       `
          );
      };
    }
    if (b.name === '窗顶长枝') {
      mat.emissive.setRGB(0.036, 0.037, 0.012);
      mat.color.setRGB(1.26, 1.18, 0.91);
      mat.alphaToCoverage = true;
    }
    if (b.name === '老松与枝杈') {
      mat.color.setRGB(0.653, 0.785, 0.865);
      mat.onBeforeCompile = (s) => {
        s.uniforms.crust = { value: assets.granite };
        s.vertexShader =
          'varying float trunkLevel;\n' +
          s.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\ntrunkLevel=position.y;'
          );
        s.fragmentShader =
          'varying float trunkLevel; uniform sampler2D crust;\n' +
          s.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
         vec3 crack=texture2D(crust,vMapUv*vec2(.64,1.8)).rgb;
         float foot=1.-smoothstep(.002,.094,trunkLevel+.037*(crack.g-.16));
         diffuseColor.rgb*=.60+crack*1.89;
         diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.57,.52),foot);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.054,.068,.028),
            .45*foot*smoothstep(.15,.39,crack.g));`
          );
      };
    }
    if (b.name.includes('石')) {
      mat.onBeforeCompile = (s) => {
        s.vertexShader =
          'varying vec3 rockCoord;\n' +
          s.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\nrockCoord=(instanceMatrix*vec4(transformed,1.)).xyz;'
          );
        s.uniforms.rockMap = { value: assets.granite };
        s.fragmentShader =
          'varying vec3 rockCoord; uniform sampler2D rockMap;\n' +
          s.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
        vec2 uvRock=vec2(rockCoord.x+.63*rockCoord.z,rockCoord.y-.37*rockCoord.z);
        diffuseColor.rgb*=.35+texture2D(rockMap,uvRock*.46).rgb*2.31;`
          );
      };
    }
    const obj = new T.InstancedMesh(b.geo, mat, b.items.length);
    obj.name = b.name;
    obj.castShadow = b.shadow;
    obj.receiveShadow = !contact && !far;
    b.items.forEach((v, i) => {
      if (contact) {
        obj.setMatrixAt(i, v);
        return;
      }
      const [x, y, z, w, h, d, a, c] = v;
      temp.position.set(x, y, z);
      temp.rotation.y = a;
      temp.scale.set(w, h, d);
      temp.updateMatrix();
      obj.setMatrixAt(i, temp.matrix);
      obj.setColorAt(i, far ? c.clone().multiplyScalar(2.92) : c);
    });
    root.add(obj);
    // Keep the inexpensive ground cover and shader-facing distant cards static.
    if (detailed.has(b)) heavy.push(obj);
  }
  cullForest(scene, root, heavy);
  return root;
}
