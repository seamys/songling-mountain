import { CylinderGeometry, PlaneGeometry, Shape, ShapeGeometry, Vector2 } from 'three';
import { stream } from '../core/generation.js';

// Library desktop, measured from the same datum as the raised floor in villa.js.
const desktop = 0.56 + 0.73 + 0.087 / 2;
const { cos, sin, PI } = Math;
const ink = 0x66544b,
  brass = 0xba9455,
  black = 0x24241f,
  silver = 0xbfb9a5;

function local({ x, z, yaw }, u, v) {
  return { x: x + cos(yaw) * u + sin(yaw) * v, z: z + cos(yaw) * v - sin(yaw) * u };
}

// A new stream per layout lets the villa be rebuilt without depending on the
// order in which the furniture or the surrounding landscape was generated.
export function detailLayout() {
  const random = stream('details');
  const jitter = (size) => size * (2 * random() - 1);
  const notebook = { x: -23.32 + jitter(0.012), z: -1.878 + jitter(0.01), yaw: -0.11 + jitter(0.042) };
  const camera = { x: -22.92 + jitter(0.02), z: -2.106 + jitter(0.014), yaw: -0.41 + jitter(0.12) };
  const pen = { x: -23.036 + jitter(0.015), z: -1.793 + jitter(0.017), yaw: -0.48 + jitter(0.16) };
  const lines = Array.from({ length: 12 }, () => [
    0.046 + jitter(0.014),
    0.036 + jitter(0.01),
    0.022 + jitter(0.013)
  ]);
  const prints = [
    {
      ...local(notebook, -0.091, -0.025),
      yaw: notebook.yaw + 0.12 + jitter(0.064),
      lift: 0.018,
      width: 0.126
    },
    {
      x: -22.8 + jitter(0.017),
      z: -1.76 + jitter(0.012),
      yaw: 0.22 + jitter(0.09),
      lift: 0,
      width: 0.164
    }
  ];
  for (const print of prints) {
    print.skyline = Array.from({ length: 15 }, (_, i) => 0.064 + 0.077 * sin(i * 0.61) + jitter(0.048));
    print.shore = Array.from({ length: 15 }, (_, i) => -0.063 + 0.036 * cos(i * 0.56) + jitter(0.016));
  }
  return { notebook, camera, pen, lines, prints };
}

export function addDetails(ctx) {
  const { B, add, rod, drum, zinc, wood } = ctx;
  const { notebook, camera, pen, lines, prints } = detailLayout();
  const plane = new PlaneGeometry(1, 1).rotateX(-PI / 2);
  const barrel = new CylinderGeometry(1, 1, 1, 22);
  // All pieces go through the existing vertex-colour batches. In particular
  // the photographs do not need external image files or individual materials.
  function at(item) {
    const yaw = item.yaw;
    const point = (u, y, v) => {
      const { x, z } = local(item, u, v);
      return [x, desktop + y + (item.lift ?? 0), z];
    };
    const box = (u, y, v, w, h, d, color, material = zinc) =>
      B(...point(u, y, v), w, h, d, color, material, [0, yaw, 0]);
    const mark = (u, y, v, w, d, color) =>
      add(plane, ...point(u, y, v), w, 1, d, color, zinc, [0, yaw, 0]);
    const disc = (u, y, v, r, h, color, axis = 0) =>
      add(axis && r >= 0.02 ? barrel : drum, ...point(u, y, v), r, h, r, color, zinc, [
        axis,
        yaw,
        0,
        'YXZ'
      ]);
    return { point, box, mark, disc };
  }

  // An open clothbound journal with a bookmark, a caption and uneven ink lines.
  const book = at(notebook);
  book.box(0, 0.002, 0, 0.371, 0.004, 0.251, 0x30473f, wood);
  for (const side of [-1, 1]) {
    book.box(0.091 * side, 0.011, 0, 0.178, 0.014, 0.241, 0xb9a382);
    book.mark(0.091 * side, 0.0181, 0, 0.177, 0.24, side < 0 ? 0xe1ceab : 0xeadbbd);
  }
  book.box(0, 0.01, 0, 0.005, 0.01, 0.245, 0x584a37);
  book.box(-0.022, 0.012, 0.132, 0.012, 0.002, 0.037, 0x923923);
  book.mark(-0.102, 0.0184, 0.057, 0.09, 0.0023, ink);
  book.mark(-0.119, 0.0184, 0.068, 0.056, 0.0023, ink);
  book.mark(0.059, 0.0184, -0.093, 0.082, 0.005, 0x85432e);
  for (let i = 0; i < lines.length; i++) {
    let u = 0.019;
    const v = -0.069 + 0.012 * i + (i >= 6 ? 0.011 : 0);
    for (const w of lines[i]) {
      book.mark(u + w / 2, 0.0184, v, w, 0.0022, ink);
      u += w + 0.004;
    }
  }

  // Two small landscape prints, one at dusk and the other in morning mist.
  for (const [i, print] of prints.entries()) {
    const { point, box, mark, disc } = at(print);
    const w = print.width;
    box(0, 0.0008, 0, w, 0.0016, 0.806 * w, 0xeddfc6);
    mark(0, 0.0018, -0.034 * w, 0.9 * w, 0.63 * w, i ? 0xa6b4b5 : 0xe6a56e);
    disc((i ? -0.18 : 0.22) * w, 0.0021, -0.224 * w, 0.056 * w, 0.0004, 0xffe5ac);
    function ridge(profile, y, color) {
      const points = profile.map((h, j) => new Vector2(-0.45 + (0.9 * j) / (profile.length - 1), h));
      points.push(new Vector2(0.45, -0.28), new Vector2(-0.45, -0.28));
      const geo = new ShapeGeometry(new Shape(points)).rotateX(-PI / 2);
      add(geo, ...point(0, y, 0), w, 1, w, color, zinc, [0, print.yaw, 0]);
    }
    ridge(print.skyline, 0.0025, i ? 0x657984 : 0x926457);
    ridge(print.shore, 0.0028, i ? 0x334e52 : 0x504746);
    mark(0, 0.003, 0.188 * w, 0.9 * w, 0.182 * w, i ? 0x778f8f : 0xb78466);
    for (let k = 0; k < 4; k++)
      mark(
        (i ? -0.18 : 0.22) * w,
        0.0032,
        (0.12 + 0.034 * k) * w,
        (0.112 - 0.022 * k) * w,
        0.002,
        i ? 0xc7d0bd : 0xf3bf81
      );
  }

  // Capped green fountain pen with brass bands and a clip.
  const nib = at(pen);
  nib.disc(0, 0.0069, 0, 0.0066, 0.147, 0x1d4238, PI / 2);
  for (const v of [-0.069, -0.028, 0.067]) nib.disc(0, 0.0069, v, 0.0069, 0.003, brass, PI / 2);
  nib.box(0, 0.0138, -0.05, 0.003, 0.0018, 0.036, brass);

  // A compact rangefinder, with the wrist loop left loose on the desk.
  const body = at(camera);
  body.box(0, 0.041, 0, 0.143, 0.07, 0.056, black, wood);
  body.box(0, 0.003, 0, 0.141, 0.006, 0.055, silver);
  body.box(0, 0.08, 0, 0.143, 0.012, 0.056, silver);
  body.box(0.057, 0.032, 0.029, 0.017, 0.047, 0.006, 0x453329);
  body.box(0.05, 0.032, 0.033, 0.0016, 0.046, 0.001, 0x8b7257);
  body.box(-0.049, 0.065, 0.029, 0.026, 0.012, 0.003, silver);
  body.box(-0.049, 0.065, 0.031, 0.021, 0.008, 0.002, 0x293338);
  body.box(0.044, 0.067, 0.029, 0.032, 0.017, 0.003, silver);
  body.box(0.044, 0.067, 0.031, 0.025, 0.011, 0.003, 0x203232);
  body.disc(-0.047, 0.09, 0, 0.017, 0.008, black);
  body.disc(-0.047, 0.095, 0, 0.014, 0.003, silver);
  body.disc(0.046, 0.089, 0, 0.011, 0.006, silver);
  for (const [v, r, d, color] of [
    [0.033, 0.034, 0.014, silver],
    [0.047, 0.031, 0.017, black],
    [0.057, 0.029, 0.004, brass],
    [0.061, 0.027, 0.005, black],
    [0.064, 0.021, 0.002, 0x203638]
  ]) {
    body.disc(-0.009, 0.041, v, r, d, color, PI / 2);
  }
  body.disc(-0.009, 0.041, 0.0656, 0.014, 0.001, 0x091519, PI / 2);
  body.disc(-0.015, 0.048, 0.0663, 0.005, 0.001, 0x799189, PI / 2);
  body.disc(-0.003, 0.038, 0.0664, 0.002, 0.001, 0xc0cdc0, PI / 2);
  const loop = [
    [0.07, 0.06, 0],
    [0.106, 0.009, -0.012],
    [0.168, 0.003, -0.024],
    [0.211, 0.003, -0.006],
    [0.194, 0.003, 0.023],
    [0.15, 0.003, 0.021],
    [0.113, 0.008, -0.003],
    [0.07, 0.06, 0.007]
  ];
  for (let j = 1; j < loop.length; j++)
    rod(body.point(...loop[j - 1]), body.point(...loop[j]), 0.005, 0x644334, wood, 0.003);
}
