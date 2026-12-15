// Original bitmap alphabet and symbols. PAL OSD, 30 x 16 grid with 12 × 18 pixel glyphs,
// with compact numeric readouts and a one-pixel black keyline.
import { cellCount } from './profile.js';
const bits = {
  0: [14, 17, 19, 21, 25, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 6, 8, 16, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 30, 1, 1, 17, 14],
  6: [6, 8, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12],
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 21, 19, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '/': [1, 1, 2, 4, 8, 16, 16],
  ':': [0, 6, 6, 0, 6, 6, 0],
  '.': [0, 0, 0, 0, 0, 6, 6],
  '%': [17, 17, 2, 4, 8, 17, 17],
  '-': [0, 0, 0, 31, 0, 0, 0],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '!': [4, 4, 4, 4, 4, 0, 4],
  "'": [6, 6, 0, 0, 0, 0, 0],
  // Battery, clock, link, altitude, throttle, home, gate, speed
  '#': [14, 31, 17, 31, 31, 31, 31],
  '@': [14, 4, 14, 21, 23, 17, 14],
  '|': [1, 1, 5, 5, 21, 21, 21],
  '^': [4, 14, 21, 4, 4, 4, 31],
  '*': [4, 14, 4, 4, 4, 14, 4],
  '~': [4, 14, 31, 17, 21, 21, 31],
  '=': [31, 21, 31, 17, 17, 17, 17],
  '>': [0, 20, 10, 5, 10, 20, 0],
  k: [0, 0, 18, 20, 24, 20, 18],
  m: [0, 0, 26, 21, 21, 21, 21],
  h: [16, 16, 30, 17, 17, 17, 17],
  v: [0, 0, 17, 17, 17, 10, 4],
  a: [0, 0, 14, 1, 15, 17, 15],
  b: [16, 16, 30, 17, 17, 17, 30],
  d: [1, 1, 15, 17, 17, 17, 15]
};
const { round, max, floor, min } = Math;
export const two = (n) => String(floor(n)).padStart(2, '0');
export const raceTime = (t) => two(t / 60) + ':' + two(t % 60) + '.' + two((t * 100) % 100);
const meters = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + 'k' : round(d) + 'm');
const art = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
// Narrow strokes leave room for the black border in a 12×18 analog character.
// The numeric face uses long stems, sloped caps and a slashed zero.
const digits = [
  [62, 99, 99, 103, 103, 107, 107, 115, 115, 99, 99, 62],
  [12, 28, 60, 12, 12, 12, 12, 12, 12, 12, 12, 63],
  [62, 99, 3, 3, 6, 12, 24, 48, 96, 96, 96, 127],
  [126, 3, 3, 6, 12, 30, 3, 3, 3, 3, 99, 62],
  [6, 14, 14, 30, 22, 54, 38, 102, 127, 6, 6, 6],
  [127, 96, 96, 96, 126, 3, 3, 3, 3, 3, 99, 62],
  [30, 48, 96, 96, 126, 99, 99, 99, 99, 99, 99, 62],
  [127, 3, 3, 6, 6, 12, 12, 24, 24, 48, 48, 48],
  [62, 99, 99, 99, 99, 62, 99, 99, 99, 99, 99, 62],
  [62, 99, 99, 99, 99, 99, 63, 3, 3, 3, 6, 60]
];
function glyphs() {
  const glyph = {};
  for (const [name, rows] of Object.entries(bits)) {
    const canvas = art(12, 18),
      g = canvas.getContext('2d');
    const paths = [];
    const digit = digits[name];
    if (digit) {
      digit.forEach((row, y) => {
        for (let x = 0; x < 7; x++) if (row & (64 >> x)) paths.push([x + 2, y + 3, 1, 1]);
      });
    } else {
      const small = /[kmhbvd]/.test(name);
      const tab = small ? [1, 2, 3, 5, 6, 8] : [1, 3, 5, 7, 8, 10];
      rows.forEach((row, y) => {
        for (let x = 0; x < 5; x++)
          if (row & (16 >> x))
            paths.push([
              tab[x],
              (small ? 7 : 3) + Math.round(y * (small ? 1 : 1.7)),
              max(tab[x + 1] - tab[x], 2),
              2
            ]);
      });
    }
    for (const n of [1, 0]) {
      g.fillStyle = n ? '#050506' : '#faf9f4';
      for (const [x, y, w, h] of paths) g.fillRect(x - n, y - n, w + 2 * n, h + 2 * n);
    }
    glyph[name] = canvas;
  }
  return glyph;
}

// Grid coordinates are intentionally independent of the output resolution.
// Navigation and controls are separate from the flight data in the corners.
export function readouts(d, s) {
  const rows = [];
  const add = (x, y, value) => rows.push([x, y, value]);
  const right = (y, value) => add(29 - value.length, y, value);
  const center = (y, value) => add((30 - value.length) / 2, y, value);
  const clock = two(d.elapsed / 60) + ':' + two(d.elapsed % 60);
  if (!s.run) {
    center(2, s.finish ? 'FINISH' : d.elapsed ? 'PAUSED' : 'DISARMED');
    center(3, s.course ? raceTime(d.elapsed) : clock);
    if (s.course && !s.finish) center(4, 'GATE ' + two(s.course.passed + 1) + '/' + two(s.course.total));
    return rows;
  }
  const cell = s.voltage / cellCount(s.cells);
  if (s.minimal !== 2) {
    const dbm = round(42 + (100 - s.signal) * 0.93);
    const quality = min(100, max(0, round(100 - max(0, dbm - 67) * 1.8)));
    add(1, 1, '|2:' + String(quality).padStart(3));
    add(1, 2, '-' + dbm + 'dBm');
    right(1, s.mode === 'ANGLE' ? 'ANGL' : 'ACRO');
    add(1, 14, '#' + cell.toFixed(2) + 'V');
    add(1, 13, round(s.mah) + 'mAh');
    right(14, '@' + clock);
    right(13, '*' + round(s.throttle * 100) + '%');
    if (s.minimal === 1) {
      add(1, 12, s.voltage.toFixed(1) + 'V');
      right(12, '^' + meters(d.height));
      right(2, round(d.speed) + 'km/h');
      center(1, '~' + meters(d.dist));
    }
    if (s.course && s.course.passed < s.course.total) {
      center(14, two(s.course.passed + 1) + '/' + two(s.course.total));
      if (s.minimal === 1) center(13, meters(s.course.distance));
    } else center(14, 'SLNG');
  }
  if (s.count > 0) center(5, String(Math.ceil(s.count)));
  else if (s.ready) center(5, s.rc ? 'HALF THROTTLE' : 'THROTTLE LOW');
  else if (s.minimal !== 2) {
    if (cell < 3.5 && floor(d.elapsed * 3) % 2 === 0) center(10, 'LOW BATTERY');
    else if (s.notice === 'MISSED') center(10, 'MISSED');
    else if (s.hint) center(10, s.hint);
    else if (s.notice === 'GO!') center(5, 'GO');
    else if (s.notice === 'GATE +1') center(5, s.notice);
  }
  return rows;
}

export function makeOSD() {
  const canvas = art(480, 288),
    g = canvas.getContext('2d'),
    font = glyphs();
  g.imageSmoothingEnabled = false;
  function line(points, width = 1) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x + 0.5, y + 0.5);
    g.lineJoin = 'round';
    g.strokeStyle = '#080809';
    g.lineWidth = width + 2;
    g.stroke();
    g.strokeStyle = '#fcfcfb';
    g.lineWidth = width;
    g.stroke();
  }
  function arrow(x, y, angle) {
    g.save();
    g.translate(x, y);
    g.rotate((round((angle * 8) / Math.PI) * Math.PI) / 8);
    line([
      [-4, 4],
      [0, -5],
      [4, 4],
      [0, 2],
      [-4, 4]
    ]);
    g.restore();
  }
  function draw(d, s) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 480, 288);
    for (const [col, row, text] of readouts(d, s)) {
      let x = col === 1 ? 16 : col + text.length === 29 ? 464 - text.length * 12 : 240 - text.length * 6;
      for (const c of text) {
        if (font[c]) g.drawImage(font[c], x, row * 18);
        x += 12;
      }
    }
    if (!s.run || s.minimal === 2) return;
    g.translate(60, 0);
    line([
      [168, 142],
      [168, 144],
      [175, 144]
    ]);
    line([
      [184, 144],
      [191, 144],
      [191, 142]
    ]);
    line([
      [179, 144],
      [180, 144]
    ]);
    if (s.course && s.minimal === 1) arrow(180, 225, s.course.bearing);
    if (s.minimal === 1 && d.dist > 3) arrow(180, 45, d.homeDir);
  }
  return { canvas, draw };
}
