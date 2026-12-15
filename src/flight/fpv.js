import { findAircraft } from './aircraft.js';
import { createBindings } from './bindings.js';
import { createSettings } from './settings.js';
import { normalizeProfile, packVoltage } from './profile.js';
import { createRadio } from './radio.js';
import { quad, pads } from './quad.js';
import { createCourse, courses } from './gates.js';
import { Race } from './race.js';
import { makeOSD, two, raceTime } from './osd.js';
import { clamp, smooth } from '../world/land.js';

const { abs, round, sin, exp } = Math;
const labels = ['清晰图传', '模拟图传', '强干扰'];
const notices = { go: 'GO!', gate: 'GATE +1', miss: 'MISSED' };
const put = (node, s) => {
  if (node.textContent !== s) node.textContent = s;
};
function stored(key, fallback) {
  try {
    return localStorage.getItem('songling.fpv.' + key) ?? fallback;
  } catch {
    return fallback;
  }
}
function persist(key, value) {
  try {
    localStorage.setItem('songling.fpv.' + key, String(value));
    return true;
  } catch {
    return false;
  }
}
export function createFlight({ scene, canvas, camera, audio, sample, nearTrees, car, solidAt, leave }) {
  const model = quad(sample, nearTrees, car, solidAt),
    radio = createRadio(),
    course = createCourse(scene);
  const race = new Race({ model, course, stored, persist });
  const osd = makeOSD();
  const profileKey = 'profile.v1';
  let profile;
  try {
    profile = normalizeProfile(JSON.parse(stored(profileKey, 'null')));
  } catch {
    profile = normalizeProfile();
  }
  model.configure(profile);
  race.configure(profile);
  let panel;
  let nextDisplay = 0;
  const video = {
    revision: 0,
    mode: clamp(Number(stored('video', 1)) || 0, 0, 2),
    noise: 0,
    time: 0,
    osd: osd.canvas
  };
  let pal = stored('aspect', 'wide') === 'pal';
  const hud = document.createElement('section');
  hud.id = 'flight';
  hud.hidden = true;
  hud.innerHTML = `
   <header>
     <div class="id"><i></i> FPV <small id="flight-time"></small></div>
     <nav aria-label="飞行设置">
       <button id="configure" title="P 机体设置" aria-keyshortcuts="P" aria-haspopup="dialog"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M1 5H6M10 5H19M1 14H11M15 14H19"/><circle cx="8" cy="5" r="2.3"/><circle cx="13" cy="14" r="2.3"/></svg>机体设置 <kbd>P</kbd></button>
       <button id="aspect" title="F 切换画幅"></button>
       <button id="picture" title="B 图传效果"></button>
       <button id="style" title="T 切换自稳与 Acro"></button>
       <button id="device" title="J 遥控器校准">遥控器</button>
       <button id="bind-radio" title="K 遥控器按键" aria-keyshortcuts="K" aria-haspopup="dialog">按键 <kbd>K</kbd></button>
       <button id="back" title="Esc 返回人物">退出飞行</button>
     </nav>
   </header>
   <div class="telemetry" role="status" aria-label="飞行数据">
     <span id="hdg"></span><span id="velocity"></span><span id="agl"></span><span id="range"></span>
     <span id="power"></span><span id="lap"></span><span id="uptilt"></span>
   </div>
   <div class="flight-bottom">
    <div class="flight-msg" role="status"></div>
    <div class="standby">
      <div class="race-row">
       ${courses.map((c, i) => '<button data-race="' + i + '"><b>' + two(i + 1) + '</b>' + c.name + '</button>').join('')}
       <button data-race="-1">自由飞行</button>
      </div>
      <div class="track-line"><span id="f-desc"></span><span id="best"></span></div>
      <div class="pad-row"><small>起飞点</small>${pads.map(([n], i) => '<button data-pad="' + i + '">' + n + '</button>').join('')}</div>
      <div class="run-row"><button id="source"></button><button id="start"></button><button id="restart">复位 R</button><button id="next-race" hidden>下一关 N</button></div>
    </div>
    <p id="f-help"></p>
   </div>`;
  document.body.appendChild(hud);
  const refs = new Map([...hud.querySelectorAll('[id]')].map((node) => [node.id, node]));
  const el = (id) => refs.get(id);
  const launch = el('start'),
    source = el('source'),
    device = el('device'),
    message = hud.querySelector('.flight-msg');
  const buttons = [...hud.querySelectorAll('[data-pad]')],
    levels = [...hud.querySelectorAll('[data-race]')];
  const keys = new Set(),
    clear = () => keys.clear();
  const keyboard = {},
    axis = (a, b) => +keys.has(a) - +keys.has(b);
  function keyboardInput() {
    keyboard.pitch = axis('w', 's');
    keyboard.roll = axis('d', 'a');
    keyboard.yaw = axis('e', 'q');
    keyboard.throttle = 0.5 + 0.5 * axis('shift', 'c');
    return keyboard;
  }
  let active = false,
    rc = false,
    preferKeys = false,
    lastName = '',
    lastReady = false,
    wasPanel = false;
  let instructions = '',
    config = false,
    minimal = 0,
    staticBurst = 0;
  const bindings = createBindings({
    stored,
    persist,
    finish(notice) {
      hud.classList.remove('tuning');
      instructions = notice;
      clear();
      canvas.focus();
    }
  });
  function openBindings() {
    if (panel?.active || radio.configuring || bindings.active) return;
    pause();
    hud.classList.add('tuning');
    model.render(camera);
    bindings.open();
  }
  function stopFeedback(why = '') {
    clear();
    audio.rotors(0, false);
    instructions = why;
    hud.classList.remove('running');
  }
  function pause(why = '') {
    race.pause();
    stopFeedback(why);
  }
  function showSelection() {
    stopFeedback();
    staticBurst = 0;
    const { level } = race;
    levels.forEach((b) =>
      b.setAttribute('aria-pressed', Number(b.dataset.race) === level ? 'true' : 'false')
    );
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === model.pad ? 'true' : 'false'));
    hud.querySelector('.pad-row').hidden = level >= 0;
    hud.querySelector('.track-line').hidden = level < 0;
    if (level >= 0) put(el('f-desc'), courses[level].desc);
    canvas.focus();
  }
  function reset(index) {
    race.reset(index);
    showSelection();
  }
  function select(i) {
    if (race.select(i)) showSelection();
  }
  function next() {
    if (race.next()) showSelection();
  }
  function frameSize() {
    el('aspect').textContent = pal ? '4:3  F' : '宽屏  F';
    document.body.classList.toggle('pal', active && pal);
    window.dispatchEvent?.(new Event('resize'));
  }
  function switchSize() {
    pal = !pal;
    persist('aspect', pal ? 'pal' : 'wide');
    frameSize();
    canvas.focus();
  }
  function enter() {
    bindings.reset();
    active = true;
    hud.hidden = false;
    document.body.classList.add('airborne');
    frameSize();
    select(race.level);
    lastReady = false;
    lastName = '';
    preferKeys = false;
    rc = false;
    minimal = 0;
    canvas.focus();
    audio.engine(0, false);
  }
  function exit() {
    if (config) radio.close();
    config = wasPanel = false;
    race.unload();
    stopFeedback();
    active = false;
    hud.hidden = true;
    document.body.classList.remove('airborne');
    frameSize();
    canvas.focus();
    leave();
  }
  function setup() {
    pause();
    bindings.reset();
    model.render(camera);
    radio.open();
    config = true;
  }
  function openSettings() {
    if (panel?.active || radio.configuring || bindings.active) return;
    pause();
    hud.classList.add('tuning');
    video.osd = null;
    panel ??= createSettings({
      preview: (draft) => model.configure(draft),
      finish: (value, save, hardware, extras) => {
        hud.classList.remove('tuning');
        video.osd = osd.canvas;
        nextDisplay = 0;
        profile = value;
        model.configure(profile);
        if (hardware) race.configure(profile);
        if (save && extras.pal !== pal) switchSize();
        if (save && extras.level !== race.level) {
          select(extras.level);
          if (extras.level < 0 && model.pad !== extras.pad) reset(extras.pad);
        } else if (hardware || (save && extras.pad !== model.pad)) reset(extras.pad);
        if (save) {
          instructions = persist(profileKey, JSON.stringify(profile))
            ? '已保存 · ' +
              profile.size +
              ' 英寸 · ' +
              profile.cells +
              'S · ' +
              profile.capacity +
              ' mAh'
            : '设置已应用，浏览器未允许本地保存';
        }
        clear();
        canvas.focus();
      }
    });
    panel.open(profile, race.elapsed > 0 || race.count > 0, { pal, level: race.level, pad: model.pad });
  }
  function switchMode() {
    pause();
    model.level();
    canvas.focus();
  }
  function signalMode() {
    video.mode = (video.mode + 1) % 3;
    persist('video', video.mode);
    canvas.focus();
  }
  function toggle() {
    if (race.flying) {
      pause('已暂停');
      return;
    }
    if (race.crash || race.finish) staticBurst = 0;
    const blocked = race.start(rc ? radio.poll() : null);
    if (blocked) {
      instructions = blocked === 'throttle' ? '请先将油门收到底' : '请先连接并校准遥控器';
      return;
    }
    clear();
    instructions = '';
    audio.unlock();
    canvas.focus();
    hud.classList.add('running');
  }
  function refreshDevice(s) {
    if (race.flying && rc && (!s.ready || lastName !== s.name)) pause('遥控器连接中断，飞行已暂停');
    const { flying, finish, crash, elapsed, level } = race;
    if (!s.connected && lastName && rc) rc = false;
    if (!flying && s.ready && !preferKeys && (!lastReady || lastName !== s.name || wasPanel)) {
      rc = true;
      instructions = '';
    }
    lastName = s.name;
    lastReady = s.ready;
    if (!flying) {
      source.disabled = !s.ready;
      put(
        source,
        rc ? (/pocket/i.test(s.name) ? 'Pocket 遥控器 ⇄' : '遥控器 ⇄') : s.ready ? '键盘 ⇄' : '键盘'
      );
      source.title = s.ready ? '切换键盘和遥控器输入' : '连接遥控器并保存校准后可切换';
      put(
        launch,
        (finish
          ? '再飞一次'
          : crash
            ? '重新试飞'
            : elapsed
              ? '继续飞行'
              : level < 0
                ? '开始飞行'
                : '开始计时') + '　空格'
      );
      put(device, rc ? '● 遥控器' : s.connected && !s.ready ? '校准遥控器' : '遥控器');
      device.title = s.connected ? s.name + ' · J 校准' : 'USB Joystick · J 校准';
    }
  }
  function display(d, s) {
    const { level, track, flying, waiting, finish, crash, notice, count, mah, newBest, best } = race;
    d.elapsed = race.elapsed;
    const { angle, elapsed, thrust, roll, height, dist, heading, speed, tilt } = d;
    const throttle = rc ? s.throttle : thrust;
    const mode = angle ? 'ANGLE' : 'ACRO';
    put(el('style'), angle ? '自稳  ANGLE' : '手动  ACRO');
    put(el('picture'), labels[video.mode] + '  B');
    put(el('flight-time'), two(elapsed / 60) + ':' + two(elapsed % 60));
    put(el('velocity'), round(speed) + ' km/h');
    put(el('agl'), height.toFixed(1) + ' m');
    put(el('range'), dist.toFixed(1) + ' m');
    put(el('power'), round(throttle * 100) + '%');
    put(el('uptilt'), tilt + '°');
    put(el('hdg'), String(round(heading) % 360).padStart(3, '0') + '°');
    put(el('lap'), track ? track.passed + '/' + track.total : '');
    const stress = clamp(
      0.06 +
        0.36 * smooth(32, 550, dist) +
        0.11 * abs(sin(roll)) +
        0.12 * smooth(18, 110, speed) +
        0.12 * (1 - smooth(1, 6, height)) +
        0.036 * sin(video.time * 1.34) +
        staticBurst
    );
    video.noise = clamp(stress + (video.mode === 2 ? 0.28 : 0));
    const signal = clamp(100 - 62 * stress + sin(video.time * 3), 18, 100);
    const voltage = packVoltage(profile, mah, flying ? throttle : 0);
    const hint =
      track && track.behind
        ? 'TURN BACK'
        : track && abs(track.bearing) > 1.18
          ? 'TURN ' + (track.bearing > 0 ? 'RIGHT' : 'LEFT')
          : '';
    // PAL field cadence for the telemetry layer. Camera input, physics and
    // signal interference remain independent and run every animation frame.
    if (video.time >= nextDisplay) {
      nextDisplay = video.time + 1 / 50;
      video.revision++;
      osd.draw(d, {
        course: track,
        mode,
        notice: notices[notice] || '',
        count: waiting ? 0 : count,
        ready: waiting,
        run: flying,
        rc,
        finish,
        signal,
        mah,
        voltage,
        cells: profile.cells,
        throttle,
        hint,
        minimal
      });
    }
    if (flying) return;
    el('next-race').hidden = !finish;
    put(el('next-race'), level === courses.length - 1 ? '返回首关 N' : '下一关 N');
    put(el('best'), best ? '最佳 ' + raceTime(best) : '');
    let msg = finish
      ? (newBest ? '刷新纪录  ' : '完赛  ') + raceTime(elapsed)
      : crash
        ? crash + '，按 R 复位'
        : instructions;
    if (!msg && s.lowRequired) msg = '已找到校准记录，请收低油门以启用遥控器';
    if (!msg && s.connected && !s.ready) msg = '检测到摇杆，请打开「校准遥控器」';
    if (!msg && rc) msg = s.throttle > 0.08 ? '油门收到底再开始' : '遥控器就绪 · 推至半杆悬停';
    if (!msg && level < 0) msg = '选择起飞点，或连接 USB 遥控器后拨杆';
    put(message, msg);
    message.hidden = !msg;
    const aircraft = findAircraft(profile.aircraft);
    const help = rc
      ? (bindings.summary || 'J 校准') + '　K 按键'
      : 'W/S 俯仰　A/D 横滚　Q/E 偏航　Shift/C 升降';
    put(
      el('f-help'),
      (aircraft ? aircraft.brand + ' ' + aircraft.name + '  ' : '') +
        profile.size +
        '″ / ' +
        profile.cells +
        'S / ' +
        profile.capacity +
        ' mAh　·　' +
        help +
        '　滚轮仰角 ' +
        tilt +
        '°　P 设置　空格暂停　H 仪表'
    );
  }
  function adjustTilt(delta) {
    profile = { ...profile, tilt: model.adjust(delta) };
    persist(profileKey, JSON.stringify(profile));
  }
  function remote(id, position) {
    if (panel?.active) return panel.command(id);
    if (id === 'arm') {
      if (position === null || (position === 1) !== race.flying) toggle();
    } else if (id === 'mode') {
      const angle = position === null ? !model.angle : position < 0;
      if (model.angle !== angle) model.level();
    } else if (id === 'settings') openSettings();
    else if (id === 'reset') reset();
    else if (id === 'course' && !race.flying)
      select(race.level === courses.length - 1 ? -1 : race.level + 1);
    else if (id === 'pad' && !race.flying && race.level < 0) reset((model.pad + 1) % pads.length);
    else if (id === 'aspect') {
      const next = position === null ? !pal : position > 0;
      if (pal !== next) switchSize();
    } else if (id === 'up' || id === 'down') adjustTilt(id === 'up' ? 2 : -2);
    else if (id === 'osd') minimal = position === null ? (minimal + 1) % 3 : position + 1;
    else if (id === 'video') {
      if (position === null) signalMode();
      else video.mode = position + 1;
    }
  }
  function frame(dt) {
    if (!active) return;
    video.time += dt;
    staticBurst *= exp(-4.7 * dt);
    config = radio.configuring;
    if (config) {
      wasPanel = true;
      return;
    }
    const s = radio.poll();
    if (wasPanel) {
      preferKeys = false;
      instructions = '';
      canvas.focus();
    }
    refreshDevice(s);
    wasPanel = false;
    const enabled = rc && s.ready && !document.hidden && document.hasFocus();
    bindings.step(radio, enabled, !!panel?.active, remote);
    if (bindings.active) return;
    if (panel?.active) {
      panel.control(enabled ? s : null, performance.now(), bindings.menuHint);
      const info = model.render(camera);
      put(el('uptilt'), info.tilt + '°');
      return;
    }
    if (race.flying) {
      const input = rc ? s : keyboardInput();
      const cue = race.step(dt, input);
      if (!race.flying) {
        if (race.crash) staticBurst = 0.86;
        stopFeedback();
      } else if (race.phase === 'running' && cue !== 'go') {
        audio.rotors(input.throttle, true);
      }
      if (cue) audio.race(cue);
    }
    display(model.render(camera), s);
  }
  function key(e, k) {
    if (panel?.active || bindings.active) return;
    if (k === 'escape' && radio.configuring) {
      radio.close();
      config = false;
      e.preventDefault();
      return;
    }
    if (radio.configuring || k === 'tab' || (e.target.tagName === 'BUTTON' && k === 'enter')) return;
    e.preventDefault();
    if (!e.repeat) {
      if (k === 'g' || k === 'escape') exit();
      else if (k === ' ') toggle();
      else if (k === 'r') reset();
      else if (k === 'n') next();
      else if (k === 't') switchMode();
      else if (k === 'b') signalMode();
      else if (k === 'f') switchSize();
      else if (k === 'h' && race.flying) minimal = (minimal + 1) % 3;
      else if (k === 'j') setup();
      else if (k === 'p') openSettings();
      else if (k === 'k') openBindings();
      else if (!race.flying && /^[0-9]$/.test(k) && +k <= courses.length) select(+k - 1);
    }
    if (race.flying) keys.add(k);
  }
  buttons.forEach((b, i) => (b.onclick = () => reset(i)));
  levels.forEach((b) => (b.onclick = () => select(Number(b.dataset.race))));
  el('bind-radio').onclick = openBindings;
  el('configure').onclick = openSettings;
  device.onclick = setup;
  el('style').onclick = switchMode;
  el('picture').onclick = signalMode;
  el('aspect').onclick = switchSize;
  el('restart').onclick = () => reset();
  el('next-race').onclick = next;
  el('back').onclick = exit;
  launch.onclick = toggle;
  source.onclick = () => {
    if (radio.poll().ready) {
      rc = !rc;
      preferKeys = !rc;
      instructions = '';
      canvas.focus();
    }
  };
  function loseFocus() {
    bindings.reset();
    if (panel?.active) panel.control(null, performance.now());
    if (race.flying) pause('已暂停');
  }
  window.addEventListener('blur', loseFocus);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) loseFocus();
  });
  return {
    get active() {
      return active;
    },
    get video() {
      return active ? video : null;
    },
    enter,
    select,
    frame,
    setup,
    openSettings,
    openBindings,
    key,
    up: (k) => keys.delete(k),
    wheel: (d) => {
      if (!radio.configuring && !panel?.active && !bindings.active) adjustTilt(d > 0 ? -2 : 2);
    }
  };
}
