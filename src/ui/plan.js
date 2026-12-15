// Orthographic ground plan in the same X/Z metres as the walkable model.
// Local SVG units deliberately coincide with game coordinates. North is −Z.
import { walls } from '../villa/house.js';

// One set of destinations drives the drawing, the accessible list and the
// current-room indicator. A destination's label is offset from its spawn.
export const destinations = [
  // id, name, activity, label X/Z, selectable rectangle
  ['fire', '壁炉客厅', '坐在炉边沙发', -11.76, -0.93, [-14.45, -3.01, 5.6, 5.47]],
  ['office', '工作室', '坐到工作台前', 0, 3.28, [-2.33, -1.08, 4.64, 6.86]],
  ['car', '越野车旁', '上车驾驶', -11.24, 15.23, [-13.98, 14.4, 6, 5.7]],
  ['porch', '门廊', '开关入户门', -2.3, 12.62, [-6.34, 10.62, 5.1, 3.45]],
  ['deck', '观景露台', '坐下看山', -11.64, -4.52, [-16.39, -5.78, 12.41, 2.8]],
  ['bed', '主卧', '在床上躺下', -23.68, 9.36, [-26.34, 7.84, 8, 4.11]],
  ['food', '窗边餐桌', '坐上餐椅', -6.44, -1.12, [-8.83, -3.01, 4.42, 5.47]],
  ['cook', '厨房', '参观厨房岛台', -11.51, 4.64, [-14.47, 2.48, 6.5, 3.76]],
  ['books', '藏书室', '坐到书桌前', -22.53, 2, [-26, -3.08, 7.3, 8.2]],
  ['bath', '衣帽间', '开关卫浴门', -24.42, 6.53, [-26.34, 5.25, 5.6, 2.58]],
  ['hall', '玄关', '坐在换鞋凳上', -5.25, 7.43, [-7.16, 6.31, 3.76, 4.2]]
];

const inFrame = (x, z) => x >= -27.8 && x <= 6.06 && z >= -6.28 && z < 20.43;

const drivewayBounds = destinations.find(([id]) => id === 'car')[5];
const inside = (x, z, [left, top, width, depth]) =>
  x >= left && x <= left + width && z >= top && z <= top + depth;

// The car stop follows the parked vehicle, even after a long drive.
export function locationOnPlan(x, z, carX, carZ, name = '') {
  const distance = Math.hypot(carX - x, carZ - z);
  const room = destinations.find(([id, , , , , bounds]) =>
    id === 'car' ? distance < 2.9 : inside(x, z, bounds)
  );
  return {
    id: room?.[0],
    name: name || room?.[1] || (inFrame(x, z) ? '山居附近' : '山谷'),
    here: inFrame(x, z),
    parked: inFrame(carX, carZ),
    inDriveway: inside(carX, carZ, drivewayBounds),
    distance: distance < 1000 ? Math.round(distance) + ' m' : (distance / 1000).toFixed(1) + ' km'
  };
}

export function floorPlan(node, go) {
  const stroke = '#172421',
    line = '#7e7763',
    deck = '#998365',
    oak = '#aa8459',
    pine = '#465f50',
    cream = '#eadcc1',
    white = '#f6ebd4';
  let drawing = '';
  function rect(x, z, w, h, fill, r = 0.025, stroke = 'none', sw = 0.032, attrs = '') {
    drawing +=
      '<rect x="' +
      x +
      '" y="' +
      z +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      r +
      '" fill="' +
      fill +
      '" stroke="' +
      stroke +
      '" stroke-width="' +
      sw +
      '" ' +
      attrs +
      '/>';
  }
  function path(d, c = line, width = 0.036, fill = 'none', attrs = '') {
    drawing +=
      '<path d="' +
      d +
      '" stroke="' +
      c +
      '" stroke-width="' +
      width +
      '" stroke-linejoin="round" stroke-linecap="round" fill="' +
      fill +
      '" ' +
      attrs +
      '/>';
  }
  function circle(x, z, r, c, edge = 'none', sw = 0.03) {
    drawing +=
      '<circle cx="' +
      x +
      '" cy="' +
      z +
      '" r="' +
      r +
      '" fill="' +
      c +
      '" stroke="' +
      edge +
      '" stroke-width="' +
      sw +
      '"/>';
  }
  function label(x, z, s, size = 0.454, c = stroke, a = '') {
    drawing +=
      '<text x="' +
      x +
      '" y="' +
      z +
      '" font-size="' +
      size +
      '" text-anchor="middle" dominant-baseline="central" fill="' +
      c +
      '" ' +
      a +
      '>' +
      s +
      '</text>';
  }
  function repeat(n, fn) {
    for (let i = 0; i < n; i++) fn(i);
  }
  function steps(x, z, n, w, h, vertical = false) {
    rect(x, z, w, h, '#af9673', 0.015, line);
    repeat(n - 1, (i) => {
      const k = (i + 1) / n;
      path(
        vertical ? 'M' + (x + w * k) + ' ' + z + 'v' + h : 'M' + x + ' ' + (z + k * h) + 'h' + w,
        '#725d47',
        0.038
      );
    });
  }
  function plant(x, z, r) {
    circle(x, z, r * 0.86, '#605839');
    repeat(7, (i) => {
      const a = i * 2.4;
      circle(
        x + Math.cos(a) * r * 0.46,
        z + Math.sin(a) * r * 0.46,
        r * (0.42 + i * 0.019),
        ['#374d3e', '#4d634b', '#68805a'][i % 3]
      );
    });
    circle(x, z, r * 0.35, '#849567');
  }
  function inset(x, z, w, h, c) {
    rect(x + 0.073, z + 0.074, w, h, '#37291238', 0.052);
    rect(x, z, w, h, c, 0.05, '#654e37', 0.029);
  }
  function glass(x, z, w, h) {
    rect(x, z, w, h, '#cadcd2', 0, stroke, 0.033);
    const horizontal = w > h,
      n = Math.round(Math.max(w, h) / 1.28);
    repeat(n - 1, (i) => {
      let f = (i + 1) / n;
      path(
        horizontal ? 'M' + (x + w * f) + ' ' + z + 'v' + h : 'M' + x + ' ' + (z + h * f) + 'h' + w,
        stroke,
        0.056
      );
    });
  }
  function alcove(x, z, w, h) {
    inset(x, z, w, h, oak);
    repeat(Math.max(1, Math.round(w / 0.48) - 1), (i) =>
      path('M' + (x + ((i + 1) * w) / Math.round(w / 0.48)) + ' ' + z + 'v' + h, '#614d39', 0.027)
    );
  }
  // Pine shade and stone paving around the raised north walk.
  path(
    'M-26.36 -4.88H-18.32V-3.11H-26.36Z M-16.36 -5.74H-4V-3.55H3.5V5.89H2.33V-1.08H-4.4V-2.99H-16.36Z',
    deck,
    0.062,
    'url(#plDeck)'
  );
  rect(-18.16, 5.32, 2.03, 5.84, 'url(#plDeck)');
  rect(-26.32, 11.94, 8.12, 0.92, 'url(#plDeck)');
  steps(-18.37, -4.87, 4, 2, 1.75, true);
  steps(-18.13, 11.14, 9, 1.98, 1.81);
  steps(-6.37, 10.58, 3, 2.9, 1.58);
  repeat(6, (i) => rect(-6.11, 12.37 + i * 0.61, 2.39, 0.469, '#867d65', 0.039));
  path(
    'M-16.18 12.3H-7.06L-7.8 17.2Q-8 19.5 -9.03 20.55H-15.61Q-14.05 18 -14.69 16Z',
    '#536053',
    0.028,
    '#475247'
  );
  rect(-16.18, 12.08, 9.12, 1.37, '#575a4a');
  // Finished surfaces. Small gaps are intentional thresholds at wall openings.
  rect(-26.05, -3.09, 7.33, 8.29, 'url(#plWood)');
  rect(-26.32, 5.13, 8.08, 6.82, 'url(#plWood)');
  rect(-26.28, 5.25, 2.74, 2.55, 'url(#plTile)');
  rect(-18.74, -1.22, 2.7, 6.32, 'url(#plDeck)');
  rect(-16.18, 0.694, 1.89, 2.31, 'url(#plWood)');
  rect(-14.49, -3.01, 10.13, 9.29, 'url(#plWood)');
  rect(-16.07, 6.28, 8.95, 5.76, '#acaa96');
  rect(-7.23, 6.02, 9.53, 4.46, 'url(#plWood)');
  rect(-2.37, -1.09, 4.73, 7.3, 'url(#plWood)');
  rect(-3.38, 8.026, 5.73, 2.49, 'url(#plTile)');
  rect(-4.327, -1.212, 1.986, 7.19, 'url(#plSolid)');
  steps(-18.67, 0.574, 4, 2.15, 2.43, true);
  steps(-20.682, 4.17, 3, 1.233, 0.913);
  steps(-7.99, 7.22, 2, 0.84, 1.253, true);
  // Library, bedroom, bath and wardrobe.
  alcove(-25.81, 4.567, 5.015, 0.478);
  inset(-24.39, -2.371, 2.962, 0.87, oak);
  inset(-23.709, -1.17, 0.661, 0.66, pine);
  rect(-26.22, -0.245, 0.953, 1.519, '#5a5040');
  rect(-25.95, 0.069, 0.606, 0.865, '#a74f30');
  rect(-25.43, 8.299, 3.58, 2.74, '#a2553c', 0.02, '#71442f');
  rect(-25.324, 8.402, 3.361, 2.53, 'none', 0, '#d3a275', 0.045);
  inset(-24.69, 7.97, 2.064, 2.228, white);
  repeat(2, (i) => rect(-24.545 + i * 0.951, 8.081, 0.836, 0.389, cream, 0.09, line));
  rect(-24.69, 8.61, 2.064, 1.56, '#a39871', 0.033);
  rect(-24.69, 9.68, 2.064, 0.305, pine, 0.022);
  for (const x of [-25.14, -22.213]) {
    inset(x - 0.281, 8.04, 0.565, 0.502, oak);
    circle(x, 8.261, 0.137, white);
  }
  inset(-20.14, 10.571, 0.772, 0.821, '#a75d3b');
  rect(-19.561, 10.581, 0.181, 0.8, '#74432c');
  alcove(-23.36, 5.286, 2.51, 0.58);
  inset(-23.301, 7.273, 1.762, 0.399, pine);
  inset(-24.888, 5.324, 1.182, 0.575, oak);
  circle(-24.263, 5.61, 0.209, white);
  rect(-26.102, 5.308, 1.076, 1.258, '#9dae9e', 0.025, stroke);
  path('M-26.1 5.33l1.07 1.217 M-25.03 5.33l-1.07 1.217', line);
  rect(-26.102, 7.029, 0.659, 0.358, white, 0.149, line);
  // Hearth, seating, kitchen and dining.
  rect(-13.312, -2.489, 3.935, 3.34, '#a2543b', 0.03, '#803e29');
  rect(-13.217, -2.391, 3.753, 3.143, 'none', 0.02, '#d09865', 0.092);
  rect(-14.48, -2.76, 0.923, 3.45, '#77634e');
  rect(-14.408, -1.956, 0.868, 1.285, stroke);
  rect(-14.027, -1.773, 0.489, 0.944, '#e17d41');
  inset(-12.676, -0.063, 2.851, 1.058, '#754735');
  repeat(3, (i) => rect(-12.549 + i * 0.863, -0.002, 0.83, 0.708, '#bf865a', 0.052, '#846042'));
  inset(-10.436, -2.566, 0.853, 0.917, pine);
  inset(-12.335, -1.34, 1.544, 0.756, oak);
  repeat(4, (i) => {
    const x = -7.261 + (i % 2) * 1.025,
      z = i < 2 ? -2.131 : -0.425;
    inset(x, z, 0.499, 0.519, oak);
  });
  inset(-7.521, -1.53, 2.101, 1.014, oak);
  for (const x of [-7.011, -5.998]) for (const z of [-1.292, -0.747]) circle(x, z, 0.132, white);
  inset(-14.331, 3.133, 0.724, 3.058, '#918b78');
  inset(-13.621, 5.439, 5.023, 0.731, '#99927f');
  inset(-12.457, 3.197, 1.974, 0.844, oak);
  rect(-13.229, 5.576, 0.91, 0.455, '#60746a', 0.05);
  rect(-10.82, 5.48, 0.762, 0.63, stroke);
  for (const x of [-10.607, -10.259]) for (const z of [5.642, 5.948]) circle(x, z, 0.118, '#837c6e');
  rect(-9.5, 5.237, 0.944, 0.924, cream, 0.035, line);
  // Study with a U-shaped desk and individual terminals.
  inset(-2.225, -0.826, 4.451, 1.216, oak);
  for (const x of [-2.22, 1.393]) inset(x, 0.402, 0.829, 3.942, oak);
  repeat(6, (i) => {
    const x = -1.888 + i * 0.662;
    rect(x, -0.572, 0.457, 0.478, cream, 0.031, stroke);
    rect(x + 0.053, -0.209, 0.368, 0.062, stroke);
  });
  inset(-0.334, 1.258, 0.642, 0.641, pine);
  inset(0.381, 4.81, 1.759, 0.584, oak);
  // Utility room, mudroom and garage.
  alcove(-15.242, 6.394, 6.189, 0.67);
  rect(-5.715, 8.063, 1.473, 2.157, '#9e533f');
  inset(-4.093, 8.35, 0.589, 1.813, oak);
  inset(-7.108, 8.971, 0.55, 1.407, oak);
  alcove(-4.141, 6.098, 1.591, 0.316);
  repeat(2, (i) => inset(-3.218 + i * 0.985, 9.565, 0.913, 0.802, cream));
  rect(-0.756, 9.672, 0.521, 0.659, white, 0.171, line);
  inset(1.507, 8.535, 0.729, 1.376, oak);
  circle(1.84, 9.164, 0.252, white);
  for (const x of [-13.781, -9.531])
    rect(x - 1.531, 7.485, 3.038, 4.318, 'none', 0.029, '#e4e0c2', 0.048, 'stroke-dasharray=".21 .155"');
  // Outdoor furniture and foliage.
  inset(-12.588, -4.34, 2.46, 0.814, cream);
  inset(-12.19, -5.176, 1.721, 0.525, oak);
  for (const x of [-7.794, -6.57, -0.211, 0.862])
    inset(x, x < -5 ? -4.633 : -2.456, 0.749, 0.734, cream);
  for (const [x, z, r] of [
    [-25.76, -4.16, 0.418],
    [-15.79, -5.134, 0.348],
    [-15.11, -5.104, 0.29],
    [2.717, -2.732, 0.387],
    [1.768, 5.143, 0.263],
    [-12.964, 4.56, 0.293],
    [-25.683, 3.911, 0.401],
    [-19.27, -2.324, 0.361],
    [-18.979, 10.676, 0.293]
  ])
    plant(x, z, r);
  // Collision extents define actual wall positions and open portals.
  for (const [l, r, n, s] of walls) {
    const mass = r - l > 0.44 && s - n > 0.44;
    rect(l, n, r - l, s - n, mass ? 'url(#plSolid)' : stroke, 0.009);
  }
  for (const spec of [
    [-26.041, -3.12, 7.353, 0.144],
    [-26.117, -2.917, 0.131, 2.191],
    [-18.734, -1.294, 2.601, 0.148],
    [-18.717, 5.078, 2.601, 0.138],
    [-14.453, -3.073, 4.981, 0.159],
    [-8.385, -3.073, 3.906, 0.159],
    [-4.444, -2.98, 0.141, 2.984],
    [-2.343, -1.156, 4.709, 0.171],
    [2.291, -0.961, 0.13, 4.906],
    [-26.296, 11.874, 7.937, 0.176]
  ])
    glass(...spec);
  for (const x of [-15.647, -11.477]) rect(x, 11.983, 3.823, 0.101, '#695d46');
  const gold = '#efd095';
  for (const [x, z, w, h] of [
    [-9.421, -3.037, 1.018, 0.076],
    [-20.667, 5.142, 1.184, 0.07],
    [-23.594, 6.42, 0.079, 0.915],
    [-18.289, 8.833, 0.078, 1.33],
    [-1.125, 5.761, 0.916, 0.087],
    [-2.717, 8.071, 1.063, 0.069],
    [0.043, 8.071, 1.036, 0.069],
    [-7.221, 7.234, 0.057, 1.248],
    [-5.651, 10.397, 1.492, 0.134]
  ])
    rect(x, z, w, h, '#bc6a40');
  label(-17.285, 3.661, '连廊', 0.487, stroke);
  label(-17.177, 8.239, '侧廊', 0.459, stroke);
  label(-11.621, 9.64, '双车库', 0.608, stroke);
  label(-2.194, 8.942, '洗衣', 0.466);
  label(0.426, 8.94, '客卫', 0.466);
  label(-4.902, 11.238, '主门', 0.454, stroke);
  path('M-4.883 12.195v-.466m-.188.194.188-.194.188.194', stroke, 0.066);
  // North arrow and a five-metre scale share the drawing's units.
  path('M5 -5.48l-.316 1.05L5 -4.68l.316.25Z', gold, 0.033, gold);
  label(5, -5.968, 'N', 0.459, gold);
  path('M-26.32 15.414h5m-5-.135v.27m2.5-.27v.27m2.5-.27v.27', gold, 0.042);
  label(-26.32, 14.99, '0', 0.43, gold);
  label(-21.32, 14.99, '5 m', 0.43, gold);
  // Keep room targets above the furniture and labels over their targets.
  let stops = '',
    badges = '';
  for (const [id, title, , x, z, [a, b, w, h]] of destinations) {
    const width = title.length * 0.69 + 0.74;
    stops += `<rect class="pl-area" data-room="${id}" x="${a}" y="${b}" width="${w}" height="${h}" rx=".1"/>`;
    badges += `<g data-room="${id}" class="pl-tag" transform="translate(${x},${z})">
     <g class="pl-badge">
      <rect x="${-width / 2}" y="-.57" width="${width}" height="1.14" rx=".17"/>
      <text text-anchor="middle" dominant-baseline="central" font-size=".664">${title}</text>
     </g>
    </g>`;
  }
  const choices = destinations
    .map(
      ([id, name, description]) => `
    <button type="button" class="pl-stop" data-room="${id}">
     <strong>${name}<em>目标</em></strong><span>${description}</span>
     <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10m-4-4 4 4-4 4"/></svg>
    </button>`
    )
    .join('');
  node.innerHTML = `
  <div class="pl-page" role="dialog" aria-modal="true" aria-labelledby="pl-title" aria-describedby="pl-instruction">
    <div class="pl-top">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15m6-12v15"/></svg>
      <strong id="pl-title">山居地图</strong>
      <span class="pl-where"><i class="pl-dot"></i>你在<b id="pl-location"></b></span>
      <button type="button" aria-label="关闭户型图，返回游戏" aria-keyshortcuts="Escape M">返回游戏 <kbd>Esc</kbd></button>
    </div>
    <div class="pl-body">
     <div class="pl-drawing">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="-28.2 -6.82 34.82 27.88" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
   <defs>
    <pattern id="plWood" width=".312" height=".312" patternUnits="userSpaceOnUse"><rect width=".318" height=".32" fill="#e0ceac"/><path d="M0 0v.318" stroke="#cdb891" stroke-width=".028"/></pattern>
    <pattern id="plDeck" width=".21" height=".21" patternUnits="userSpaceOnUse"><rect width=".219" height=".219" fill="#b69d77"/><path d="M0 0h.22" stroke="#7d6646" stroke-width=".052"/></pattern>
    <pattern id="plTile" width=".383" height=".383" patternUnits="userSpaceOnUse"><rect width=".39" height=".39" fill="#b2b8a5"/><path d="M0 .39V0h.39" stroke="#788470" stroke-width=".039"/></pattern>
    <pattern id="plSolid" width=".173" height=".173" patternUnits="userSpaceOnUse"><rect width=".18" height=".18" fill="#394739"/><path d="M0 .173.173 0" stroke="#6c7966" stroke-width=".023"/></pattern>
   </defs>
      ${drawing}${stops}${badges}
      <g class="pl-car" data-room="car"><circle r=".8" fill="transparent"/><rect x="-.324" y="-.513" width=".648" height="1.026" rx=".145" fill="#efbc69" stroke="#1c2622" stroke-width=".067"/><rect x="-.231" y="-.281" width=".462" height=".171" rx=".034" fill="#1e2924"/><rect x="-.231" y=".195" width=".462" height=".137" rx=".034" fill="#1e2924"/></g>
      <g class="pl-me" pointer-events="none"><circle r=".57" fill="#c7523644"/><path d="M-.22.271L0 .716.22.271Z" stroke="#fff6e6" stroke-width=".052" fill="#ed6041"/><circle r=".274" fill="#e4573a" stroke="#fff6e6" stroke-width=".092"/></g>
      </svg>
     </div>
     <div class="pl-legend">
       <span><i class="pl-dot"></i><span class="pl-position">你的位置</span></span>
       <span><i class="pl-auto"></i><span class="pl-distance"></span></span>
     </div>
    </div>
    <div class="pl-travel">
      <div class="pl-heading"><strong>快速移动</strong><span id="pl-instruction">点击房间或地点直接前往</span></div>
      <div class="pl-shortcuts">${choices}</div>
      <div class="pl-help"><span><kbd>↑</kbd><kbd>↓</kbd> 选择&emsp;<kbd>Enter</kbd> 前往</span><span>到达后靠近物品，按 <kbd>E</kbd> 或点互动按钮</span></div>
    </div>
  </div>`;
  const me = node.querySelector('.pl-me'),
    car = node.querySelector('.pl-car'),
    location = node.querySelector('#pl-location'),
    distance = node.querySelector('.pl-distance'),
    position = node.querySelector('.pl-position'),
    leave = node.querySelector('.pl-top button'),
    list = node.querySelector('.pl-shortcuts'),
    buttons = Array.from(node.querySelectorAll('.pl-stop')),
    links = Array.from(node.querySelectorAll('[data-room]'));
  const close = () => {
    node.hidden = true;
    node.dispatchEvent(new Event('planclose'));
  };
  leave.onclick = close;
  node.onclick = (e) => {
    if (e.target === node) return close();
    const id = e.target.closest('[data-room]')?.dataset.room;
    if (id) {
      e.stopPropagation();
      go(id);
    }
  };
  // Both the room and its list entry highlight together. Pointer hover
  // temporarily overrides keyboard selection without moving keyboard focus.
  let hover, focused;
  function paint() {
    for (const el of links) el.classList.toggle('is-hot', el.dataset.room === (hover || focused));
  }
  for (const el of links) {
    el.onpointerenter = () => {
      hover = el.dataset.room;
      paint();
    };
    el.onpointerleave = () => {
      hover = undefined;
      paint();
    };
  }
  list.addEventListener('focusin', (e) => {
    focused = e.target.dataset.room;
    hover = undefined;
    paint();
  });
  list.addEventListener('focusout', () => {
    focused = undefined;
    paint();
  });
  node.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const index = buttons.indexOf(e.target);
    const last = buttons.length - 1;
    if (e.key === 'Tab') {
      if (e.shiftKey && e.target === leave) {
        e.preventDefault();
        buttons[last].focus();
      } else if (!e.shiftKey && index === last) {
        e.preventDefault();
        leave.focus();
      }
      return;
    }
    // Use native button activation; keep Space out of the driving controls.
    if (e.key === ' ' || e.key === 'Enter') {
      e.stopPropagation();
      return;
    }
    if (index < 0) return;
    const columns = Number(getComputedStyle(list).getPropertyValue('--pl-columns')) || 1;
    const target = {
      ArrowDown: index + columns,
      ArrowUp: index - columns,
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: last
    }[e.key];
    if (!Number.isInteger(target)) return;
    e.preventDefault();
    e.stopPropagation();
    buttons[(target + buttons.length) % buttons.length].focus();
  };
  function marker(el, visible, x, z, a = 0) {
    el.setAttribute('visibility', visible ? 'visible' : 'hidden');
    if (visible) el.setAttribute('transform', `translate(${x} ${z}) rotate(${a})`);
  }
  let last = '';
  return function update(x, z, yaw = 0, carX = -7.86, carZ = 15.04, name = '') {
    const goal = node.dataset.goal;
    const tuple = [x, z, yaw, carX, carZ, name, goal].join('/');
    if (tuple === last) return;
    last = tuple;
    const state = locationOnPlan(x, z, carX, carZ, name);
    marker(me, state.here, x, z, (-yaw * 180) / Math.PI);
    marker(car, state.parked, carX, carZ);
    location.textContent = state.name;
    position.textContent = state.here ? '你的位置' : '你在图外';
    distance.textContent = (state.parked ? '越野车' : '越野车在图外') + ' · ' + state.distance;
    for (const el of links) {
      if (el.dataset.room === 'car' && el.matches('.pl-tag,.pl-area')) {
        el.setAttribute('visibility', state.inDriveway ? 'visible' : 'hidden');
      }
      el.classList.toggle('is-goal', goal === el.dataset.room);
      if (el.classList.contains('pl-stop')) {
        if (el.dataset.room === state.id) el.setAttribute('aria-current', 'location');
        else el.removeAttribute('aria-current');
      }
    }
  };
}
