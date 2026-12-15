import { createPhotoUI } from './ui/photo.js';
import { pixelRatio } from './render/quality.js';
import { resolution } from './player/preferences.js';
import { regatta } from './world/regatta.js';
import { courses } from './flight/gates.js';
import { canopy } from './world/canopy.js';
import { sawmill } from './world/sawmill.js';
import { harbor } from './world/harbor.js';
import { viaduct } from './world/viaduct.js';
import { outcrops } from './world/outcrops.js';
import { undergrowth } from './world/undergrowth.js';
import { shoreline } from './world/shore.js';
import { roadside } from './world/roadside.js';
import { prepareTerrain } from './world/prepare.js';
import * as T from 'three';
import { terrain, sky, routes, height, avoid, clamp, waterY, basin } from './world/land.js';
import { makeLens, facade, reflectLake } from './render/lens.js';
import { shelter, loadAssets } from './world/timberline.js';
import { grove } from './world/grove.js';
import { villa } from './villa/villa.js';
import { summit } from './world/summit.js';
import { play } from './player/play.js';
import { createStudio } from './villa/studio.js';
import { lighting } from './render/light.js';
export async function start(stage) {
  const $ = (id) => document.getElementById(id),
    v = (...a) => new T.Vector3(...a),
    state = $('state'),
    canvas = $('view');
  let game,
    renderBudget = resolution.balanced;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.09, 47000);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.116;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let reflected = false;
  scene.fog = new T.FogExp2(0xabc6d3, 0.000147);
  let canopyReady = false;
  const assets = loadAssets(() => {
    canopyReady = true;
    if (game) request();
  });
  await stage('正在生成山谷地形');
  const geometryReady = prepareTerrain();
  const clouds = sky(scene);
  const expose = makeLens(renderer, scene, camera, clouds);

  await stage('正在布置别墅与天文台');
  const house = villa(scene),
    plots = summit(scene, height);
  await stage('正在铺设山林');
  const forest = grove(scene, height, avoid, assets, plots);
  shelter(forest, height, avoid, assets);
  await stage('正在连接山路与湖岸');
  const geo = await geometryReady;
  const ground = terrain(scene, assets, geo),
    sample = routes(scene, geo);
  performance.mark('terrain-ready');
  const updateFern = undergrowth(scene, sample);
  const shore = shoreline(scene, sample, assets);
  const landmarks = [
    regatta(scene, courses[0].points),
    canopy(scene, forest, sample, assets),
    sawmill(scene, sample, assets),
    harbor(scene, sample, assets),
    viaduct(scene, sample),
    outcrops(scene, sample, assets)
  ];
  const barriers = [];
  const updateRoad = roadside(scene, sample, barriers);
  const lakePass = reflectLake(renderer, scene, camera, waterY);
  const lights = lighting(scene, house, renderer),
    sun = lights.sun;
  const ellipse = new T.Group();
  scene.add(ellipse);
  ellipse.visible = false;
  for (const rad of [5000, 10000]) {
    let path = [];
    for (let i = 0; i <= 540; i++) {
      let x = rad * Math.sin((i * Math.PI) / 270),
        z = rad * Math.cos((i * Math.PI) / 270);
      path.push(v(x, height(x, z) + 104, z));
    }
    const mesh = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(path), 650, rad === 5000 ? 11 : 20, 4, false),
      new T.MeshBasicMaterial({
        color: 0xfff6d1,
        depthTest: false,
        depthWrite: false,
        fog: false,
        transparent: true,
        opacity: rad === 5000 ? 0.25 : 0.88
      })
    );
    mesh.renderOrder = 30;
    ellipse.add(mesh);
  }
  const poses = [
    ['别墅', [-31, 7, -26], [-10.8, 1.24, 2], 40],
    ['入口', [-17.6, 4.5, 24], [-8, 1.5, 7.7], 48],
    ['露台', [-0.32, 1.63, -3.42], [1.28, 2.55, -17.14], 39.8, 1],
    ['工作室', [0, 1.623, 5], [0, 1.52, 0], 39.48, 1],
    ['镜湖', [-405, -76, -554], [-1074, -61, -888], 45],
    ['松溪村', [-1142, -28, -806], [-1241, -105, -978], 43],
    ['天文台', [239, 486, -2027], [125, 435, -2150], 43],
    ['全域 10 km', [0, 24150, 650], [0, 0, 0], 51],
    ['林间', [10.85, 7.71, -27.4], [-10.3, 1.11, 2.25], 36.8],
    ['树梢', [-10.91, 21, -39], [-10.37, 0.92, 2.56], 36.5],
    ['炉边', [-8.81, 1.67, 1.94], [-11.94, 0.98, -1.03], 47, 1],
    ['餐桌', [-8.35, 1.38, 1.64], [-6.38, 0.99, -1.01], 48, 1],
    ['厨房', [-8.37, 1.54, 1.39], [-11.65, 1.13, 5.19], 46, 1],
    ['主卧', [-19.89, 2.48, 11.03], [-23.65, 1.98, 9.11], 47, 1],
    ['玄关', [-4.93, 1.58, 10.05], [-5.35, 1.37, 6.12], 57, 1],
    ['卫浴', [-23.87, 2.56, 6.926], [-25.962, 2.27, 6.243], 75, 1],
    ['藏书室', [-22.78, 2.04, -0.99], [-23.13, 1.37, -1.93], 38, 1],
    ['山路', [-16.58, 1.27, 24.42], [-36.31, 0.29, 24.32], 54, 1],
    ['村口', [-1380.54, -106.96, -911.84], [-1366, -107.7, -918], 53, 1],
    ['湖岸', shore.view, shore.aim, 56, 1],
    ['东湾', [-494, -143, -648], [-445, -147, -623], 54],
    ['旧桥', [-962, -137, -549], [-1020, -123, -494], 55],
    ['木场', [746, 209, 166], [845, 173, 124], 51]
  ];
  const studio = createStudio({ scene, house, assets, request, status: state });
  const target = v(),
    eye = v(),
    direction = v(),
    delta = v(),
    ray = new T.Raycaster();
  let position = 0,
    yaw = 0,
    tilt = 0.32,
    dist = 30,
    look = false,
    queued = false,
    mapOpen = false,
    manual = false;
  function farPlane() {
    return ellipse.visible ? 87000 : 47000;
  }
  function apply() {
    const p = camera.position;
    if (!game?.active) {
      eye.set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
      camera.position.copy(target).addScaledVector(eye, dist);
      if (!ellipse.visible) {
        const reach = Math.hypot(p.x, p.z);
        if (reach > 10600) {
          p.x *= 10600 / reach;
          p.z *= 10600 / reach;
        }
        let base = sample(p.x, p.z);
        if (p.y < base + 0.52 && p.length() < 13100) p.y = base + 0.52;
        if (basin(p.x, p.z) < 1 && p.y < waterY + 1) p.y = waterY + 1;
      }
      camera.lookAt(target);
    }
    camera.far = farPlane();
    camera.near = game?.airborne
      ? 0.092
      : game?.active
        ? 0.046
        : dist > 10000
          ? 40
          : dist > 200
            ? 1.1
            : dist > 16
              ? 0.157
              : 0.053;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const far = ellipse.visible;
    scene.fog.density = game?.active
      ? 0.000132
      : far
        ? 0.0000079
        : Math.min(0.000132, 0.72 / Math.max(1, dist));
    const inside = p.x > -2.36 && p.x < 2.3 && p.z > -1.05 && p.z < 5.8 && p.y < 3.4;
    updateRoad(p);
    updateFern(p);
    shore.update(p);
    for (const district of landmarks) district.update(p);
    studio.update(p, inside, game?.airborne, game?.active ? game.player : null);
    const showVilla = p.length() < 2600;
    house.visible = showVilla;
    forest.visible = p.length() < 8800 && !far;
    lights.update(p, far, showVilla, inside, studio.visible);
    if (game?.active) return;
    const range = Math.hypot(p.x, p.z);
    $('distance').innerText = far
      ? '直径 20 km'
      : '距别墅 ' + (range < 1000 ? Math.round(range) + ' m' : (range / 1000).toFixed(2) + ' km');
    $('north').style.transform = 'rotate(' + -yaw + 'rad)';
    if (mapOpen) drawMap();
  }
  function draw() {
    queued = false;
    apply();
    if (canopyReady && !reflected) {
      reflected = true;
      performance.mark('facade-start');
      facade(renderer, scene, house, studio.room, game?.car);
      performance.mark('facade-ready');
      renderer.shadowMap.needsUpdate = true;
    }
    lakePass();
    expose(
      ellipse.visible,
      sun,
      game?.active ? 3.1 : dist,
      !game?.active && position === 3,
      game?.video
    );
  }
  function request() {
    if (!game?.active && !queued) {
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!game?.active) draw();
      });
    }
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(
      pixelRatio(w, h, devicePixelRatio, game?.active ? renderBudget : Math.max(renderBudget, 2550000))
    );
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    let f = manual ? 48 : poses[position][3];
    camera.fov =
      (2 *
        Math.atan(
          Math.tan((f * Math.PI) / 360) * Math.max(1, (ellipse.visible ? 1.04 : 1.484) / camera.aspect)
        ) *
        180) /
      Math.PI;
    camera.fov = Math.min(106, camera.fov);
    request();
  }
  const nav = $('nav');
  function set(eye0, aim, first = false) {
    target.fromArray(aim);
    const d = v(...eye0).sub(target);
    dist = d.length();
    yaw = Math.atan2(d.x, d.z);
    tilt = Math.asin(d.y / dist);
    look = first;
    resize();
  }
  function choose(i) {
    position = i;
    manual = false;
    fingers.clear();
    keys.clear();
    const [, p, t, , l] = poses[i];
    ellipse.visible = i === 7;
    $('zone').hidden = !ellipse.visible;
    for (let j = 0; j < nav.children.length; j++) nav.children[j].setAttribute('aria-pressed', j === i);
    $('guide').textContent = matchMedia('(pointer:coarse)').matches
      ? '单指旋转　双指缩放和平移　点击地图前往'
      : (l ? '拖动环顾' : '拖动旋转') + '　滚轮推拉　右键平移　WASD 移动　Q / E 升降';
    if (i === 7) p[1] = 27700 * Math.max(1, 0.41 / camera.aspect);
    set(p, t, !!l);
    photos.select(i);
  }
  poses.forEach(([label], i) => {
    let b = document.createElement('button');
    b.textContent = label;
    b.title = (i < 10 ? ((i + 1) % 10) + ' · ' : '') + label;
    b.onclick = () => choose(i);
    nav.appendChild(b);
  });
  const photos = createPhotoUI({ poses, choose, canvas, draw, onSave: () => game?.savePhoto() });
  function fly(x, z) {
    fingers.clear();
    keys.clear();
    const r = Math.hypot(x, z);
    if (r > 10000) {
      x *= 9995 / r;
      z *= 9995 / r;
    }
    if (r < 62) {
      choose(0);
      return;
    }
    manual = true;
    ellipse.visible = false;
    $('zone').hidden = true;
    for (const b of nav.children) b.setAttribute('aria-pressed', false);
    const y = Math.max(basin(x, z) < 1 ? waterY : -1000, sample(x, z)),
      back = clamp(r * 0.14, 82, 518);
    set([x, Math.max(y + back * 0.51, sample(x, z + back) + 50), z + back], [x, y + 1, z]);
    photos.select(-1);
  }
  function slide(x, y, z) {
    const shift = delta.set(
      Math.cos(yaw) * x - Math.sin(yaw) * z,
      y,
      -Math.sin(yaw) * x - Math.cos(yaw) * z
    );
    target.add(shift);
    const reach = Math.hypot(target.x, target.z);
    if (reach > 10000) {
      target.x *= 10000 / reach;
      target.z *= 10000 / reach;
    }
    target.y = clamp(target.y, -550, 4400);
    request();
  }
  function spin(x, y) {
    const s = (2 * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight;
    const p = camera.position.clone();
    yaw -= x * s;
    tilt = clamp(tilt + y * s, -1.553, 1.564);
    if (look) {
      direction.set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
      target.copy(p).addScaledVector(direction, -dist);
    }
    request();
  }
  function zoom(f) {
    if (look) {
      camera.fov = clamp(camera.fov * f, 16, 100);
    } else dist = clamp(dist * f, 0.7, ellipse.visible ? 33500 : 4100);
    request();
  }
  const fingers = new Map(),
    pinch = () => {
      let [a, b] = fingers.values();
      return Math.max(2, Math.hypot(a.x - b.x, a.y - b.y));
    };
  canvas.onpointerdown = (e) => {
    if (game?.active) return;
    if (fingers.size > 1) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey });
    canvas.focus();
  };
  canvas.onpointermove = (e) => {
    let p = fingers.get(e.pointerId);
    if (!p) return;
    let two = fingers.size === 2,
      d = two ? pinch() : 0,
      x = e.clientX - p.x,
      y = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (two) zoom(d / pinch());
    if (p.pan || two) {
      let s = (dist / innerHeight) * (two ? 0.58 : 1.15);
      slide(-x * s, y * s * (1 - Math.abs(Math.sin(tilt))), y * s * Math.sin(tilt));
    } else spin(x, y);
  };
  for (let nm of ['pointercancel', 'pointerup', 'lostpointercapture'])
    canvas.addEventListener(nm, (e) => fingers.delete(e.pointerId));
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    if (game?.active) return;
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY * 0.0013, -0.48, 0.48)));
  };
  canvas.ondblclick = (e) => {
    if (game?.active) return;
    ray.setFromCamera(
      { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 },
      camera
    );
    const hit = ray.intersectObject(ground)[0];
    if (hit && dist > 48) fly(hit.point.x, hit.point.z);
  };
  const keys = new Set();
  let tick = 0;
  function move(now) {
    const d = Math.min(0.05, (now - tick) / 1000);
    tick = now;
    const val = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
    if (keys.size) {
      let speed = clamp(dist * 0.71, 3, 1020) * d * (keys.has('shift') ? 4 : 1);
      slide(val('d', 'a') * speed, val('e', 'q') * speed, val('w', 's') * speed);
      requestAnimationFrame(move);
    }
  }
  addEventListener('blur', () => {
    keys.clear();
    fingers.clear();
  });
  addEventListener('keydown', (e) => {
    if (!game || game.active || e.altKey || e.ctrlKey || e.metaKey) return;
    let k = e.key.toLowerCase();
    if (/^[0-9]$/.test(k)) choose((+k + 9) % 10);
    if (k === 'r') choose(position);
    if (k === 'm') openMap(!mapOpen);
    if (k === 'h') document.body.classList.toggle('quiet');
    if (k === 'p' && !e.repeat) $('capture').click();
    if (k === 'escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (document.body.classList.contains('quiet')) document.body.classList.remove('quiet');
      else if (mapOpen) openMap(false);
      else $('resume').click();
    }
    if (/^(w|a|s|d|q|e|shift)$/.test(k)) {
      if (!keys.size) {
        tick = performance.now();
        requestAnimationFrame(move);
      }
      keys.add(k);
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  $('reset').onclick = () => choose(position);
  $('clean').onclick = () => document.body.classList.add('quiet');
  canvas.addEventListener('click', () => document.body.classList.remove('quiet'));
  addEventListener('resize', resize);

  let atlas;
  const map = $('map'),
    ctx = map.getContext('2d');
  function drawMap() {
    if (!atlas) {
      atlas = document.createElement('canvas');
      atlas.width = atlas.height = 324;
      const g = atlas.getContext('2d');
      for (let i = 0; i < 324; i++)
        for (let j = 0; j < 324; j++) {
          const x = (i - 162) * 67,
            z = (j - 162) * 67,
            h = height(x, z),
            f = clamp((h + 150) / 1740),
            lit = clamp((height(x + 47, z + 42) - h) * 0.005 + 0.9, 0.32, 1.5);
          let c = [56 + f * 126, 79 + f * 91, 63 + f * 87];
          if (basin(x, z) < 1) c = [80, 150, 175];
          let m = (h + 500) % 160 < 13 ? 0.77 : 1;
          m *= Math.hypot(x, z) > 10000 ? 0.47 : lit;
          g.fillStyle = 'rgb(' + c.map((k) => Math.round(k * m)).join(',') + ')';
          g.fillRect(i, j, 1, 1);
        }
    }
    ctx.drawImage(atlas, 0, 0, 648, 648);
    ctx.save();
    ctx.translate(324, 324);
    ctx.strokeStyle = '#fffde5bb';
    for (const r of [5000, 10000]) {
      ctx.beginPath();
      ctx.arc(0, 0, r / 33.5, 0, Math.PI * 2);
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.fillStyle = '#f7f0d3';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('N', -8, -264);
    ctx.fillText('5 km', 154, 5);
    ctx.fillText('10 km', 188, 158);
    for (const [a, b, n, u, w] of [
      [0, 0, '别墅', 32, 61],
      [-742, -675, '镜湖', -121, 31],
      [-1250, -970, '松溪村', -157, -26],
      [132, -2150, '天文台', 25, -43]
    ]) {
      let x = a / 33.5,
        y = b / 33.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + u, y + w - 8);
      ctx.stroke();
      ctx.fillStyle = '#fff3bb';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, 6.284);
      ctx.fill();
      ctx.font = 'bold 24px sans-serif';
      ctx.strokeStyle = '#21302b';
      ctx.lineWidth = 5;
      ctx.strokeText(n, x + u, y + w);
      ctx.fillText(n, x + u, y + w);
      ctx.strokeStyle = '#ffffffba';
      ctx.lineWidth = 1.5;
    }
    let x = camera.position.x / 33.5,
      z = camera.position.z / 33.5;
    ctx.fillStyle = '#f59a55';
    ctx.beginPath();
    ctx.arc(x, z, 8, 0, 6.29);
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  function openMap(open) {
    mapOpen = open;
    $('locate').setAttribute('aria-pressed', open);
    $('mapbox').hidden = !open;
    if (open) drawMap();
  }
  $('locate').onclick = () => openMap(!mapOpen);
  map.onclick = (e) => {
    const f = map.getBoundingClientRect(),
      x = ((e.clientX - f.x) / f.width - 0.5) * 21708,
      z = ((e.clientY - f.y) / f.height - 0.5) * 21708;
    openMap(false);
    for (const [a, b, i] of [
      [0, 0, 0],
      [-742, -675, 4],
      [-1250, -970, 5],
      [132, -2150, 6]
    ])
      if (Math.hypot(a - x, b - z) < 330) {
        choose(i);
        return;
      }
    fly(x, z);
  };
  await stage('正在准备人物与光照');
  game = play({
    scene,
    camera,
    canvas,
    sample,
    forest,
    barriers,
    solidAt(x, y, z) {
      for (const district of landmarks) if (district.solid(x, y, z)) return true;
      return false;
    },
    repaint: draw,
    redrawShadow: () => (renderer.shadowMap.needsUpdate = true),
    reframe: () => {
      ellipse.visible = false;
      $('zone').hidden = true;
      manual = false;
      keys.clear();
      fingers.clear();
      openMap(false);
      resize();
    },
    quality: (mode) => {
      renderBudget = resolution[mode];
      resize();
    },
    photo: () => choose(10)
  });
  game.go('fire');
  performance.mark('player-ready');
  game.advance(performance.now());
  state.textContent = '';
  document.body.classList.remove('loading');
  game.welcome();
  performance.mark('game-ready');
}
