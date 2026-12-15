import { createBriefing, coaching, put } from './briefing.js';
import { touchInput } from './touch-input.js';
import { createBindings } from './bindings.js';
import { createSettings } from './settings.js';
import { normalizeProfile, packVoltage } from './profile.js';
import { createRadio } from './radio.js';
import { quad, pads } from './quad.js';
import { createCourse, courses } from './gates.js';
import { Race } from './race.js';
import { makeOSD, two } from './osd.js';
import { clamp, smooth } from '../world/land.js';

const { abs, round, sin, exp } = Math;
const labels = ['清晰图传', '模拟图传', '强干扰'];
const notices = {
  go: 'GO!',
  gate: 'GATE +1',
  miss: 'MISSED',
  rail: 'GATE HIT',
  boundary: 'TURN BACK',
  ground: 'PULL UP',
  obstacle: 'IMPACT'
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
export function createFlight({
  scene,
  canvas,
  camera,
  audio,
  sample,
  nearTrees,
  car,
  solidAt,
  leave,
  onProgress
}) {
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
    osd: null
  };
  let pal = stored('aspect', 'wide') === 'pal';
  const { hud, el, levels, buttons, selection, records, preflight, disclosure } = createBriefing();
  const touch = touchInput(el);
  const launch = el('start'),
    source = el('source'),
    device = el('device');
  const keys = new Set(),
    clear = () => {
      keys.clear();
      touch.clear();
    };
  const keyboard = {},
    axis = (a, b, channel) => clamp(+keys.has(a) - +keys.has(b) + touch.input[channel], -1, 1);
  function keyboardInput() {
    keyboard.pitch = axis('w', 's', 'pitch');
    keyboard.roll = axis('d', 'a', 'roll');
    keyboard.yaw = axis('e', 'q', 'yaw');
    keyboard.throttle = 0.5 + 0.5 * axis('shift', 'c', 'throttle');
    return keyboard;
  }
  let active = false,
    rc = false,
    preferKeys = false,
    lastName = '',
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
    video.osd = null;
    hud.classList.remove('running');
  }
  function pause(why = '') {
    race.pause();
    stopFeedback(why);
  }
  function showSelection() {
    stopFeedback();
    staticBurst = 0;
    selection(race, model.pad);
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
    el('f-aspect').textContent = pal ? '画幅 4:3' : '画幅 宽屏';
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
    panel ??= createSettings({
      preview: (draft) => model.configure(draft),
      finish: (value, save, hardware, extras) => {
        hud.classList.remove('tuning');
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
      pause();
      return;
    }
    // A first stick movement or the start click can expose a new gamepad
    // between animation frames. Never start a keyboard run by accident.
    const previous = rc;
    const sample = radio.poll();
    refreshDevice(sample);
    if (previous && !rc) {
      instructions = '遥控器连接中断，请确认输入设备再起飞。';
      return;
    }
    const blocked = race.start(rc ? sample : null);
    if (blocked) {
      instructions = blocked === 'throttle' ? '' : '请先连接并校准遥控器';
      return;
    }
    clear();
    staticBurst = 0;
    instructions = '';
    audio.unlock();
    canvas.focus();
    disclosure();
    video.osd = osd.canvas;
    nextDisplay = 0;
    hud.classList.add('running');
  }
  function refreshDevice(s) {
    // A calibrated device belongs to the radio even before the first low
    // throttle sample. Pause on handover so a held switch cannot launch it.
    const available = s.ready || !!s.lowRequired;
    const useRadio = available && !preferKeys;
    if (race.flying && rc && (!s.ready || lastName !== s.name)) {
      pause('遥控器连接中断，飞行已暂停');
    } else if (race.flying && !rc && useRadio) {
      pause('已切换至遥控器，保留当前进度。');
    } else if (useRadio && (!rc || lastName !== s.name || wasPanel)) {
      instructions = '';
    }
    if (rc !== useRadio) bindings.reset();
    rc = useRadio;
    lastName = s.name;
    if (!race.flying) {
      if (source.disabled !== !available) source.disabled = !available;
      put(
        source,
        rc
          ? /pocket/i.test(s.name)
            ? 'Pocket 遥控器 ⇄'
            : '遥控器 ⇄'
          : (touch.enabled ? '触屏' : '键盘') + (available ? ' ⇄' : '')
      );
      const title = available ? '切换控制方式' : '连接遥控器并保存校准后可切换';
      if (source.title !== title) source.title = title;
      put(el('f-device'), rc ? '● 遥控器校准' : '遥控器校准');
      const deviceTitle = s.connected ? s.name + ' · J 校准' : 'USB Joystick · J 校准';
      if (device.title !== deviceTitle) device.title = deviceTitle;
    }
  }
  function display(d, s) {
    const { track, flying, waiting, finish, notice, count, mah } = race;
    d.elapsed = race.elapsed;
    const { angle, elapsed, thrust, roll, height, dist, heading, speed, tilt } = d;
    const throttle = rc ? s.throttle : thrust;
    const mode = angle ? 'ANGLE' : 'ACRO';
    put(el('f-mode'), angle ? '自稳  ANGLE' : '手动  ACRO');
    put(el('f-picture'), labels[video.mode]);
    if (flying) put(el('flight-time'), two(elapsed / 60) + ':' + two(elapsed % 60));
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
    if (flying && video.time >= nextDisplay) {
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
    if (flying) {
      const coach = el('f-coach');
      const cue = coaching(race, track, angle, rc, touch.enabled, minimal, throttle);
      put(coach, cue);
      if (coach.hidden !== !cue) coach.hidden = !cue;
      if (el('f-touch').hidden !== (rc || !touch.enabled)) el('f-touch').hidden = rc || !touch.enabled;
      hud.classList.toggle('navigation', minimal === 1);
      return;
    }
    let msg = instructions;
    if (!msg && s.connected && !s.ready && !s.lowRequired)
      msg = '检测到摇杆，请打开「遥控器校准」或按 J。';
    if (!msg && !rc && preferKeys && (s.ready || s.lowRequired))
      msg = '已选择' + (touch.enabled ? '触屏' : '键盘') + '，点击输入设备按钮切换至遥控器。';
    preflight(
      race,
      track,
      profile,
      angle,
      rc,
      touch.enabled,
      msg,
      rc ? bindings.summary : '',
      rc ? bindings.armHint : '',
      s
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
        stopFeedback();
      } else if (race.phase === 'running' && cue !== 'go') {
        audio.rotors(input.throttle, true);
      }
      if (cue === 'hit') staticBurst = Math.min(0.81, 0.14 + model.impact * 0.051);
      if (cue) audio.race(cue);
      if (cue === 'gate' || cue === 'finish') onProgress?.('gate');
      if (cue === 'finish') {
        records(race);
        onProgress?.('finish');
      }
    }
    display(model.render(camera), s);
  }
  // Only consume controls that the simulator actually uses. F11 and other
  // browser shortcuts must keep their native behavior during a race.
  const controls = new Set([
    'escape',
    'g',
    ' ',
    'r',
    'n',
    't',
    'b',
    'f',
    'h',
    'j',
    'p',
    'k',
    'w',
    's',
    'a',
    'd',
    'q',
    'e',
    'shift',
    'c'
  ]);
  function key(e, k) {
    if (panel?.active || bindings.active) return;
    if (k === 'escape' && radio.configuring) {
      radio.close();
      config = false;
      e.preventDefault();
      return;
    }
    if (
      radio.configuring ||
      (!controls.has(k) && !(/^[0-9]$/.test(k) && +k <= courses.length)) ||
      (e.target.tagName === 'BUTTON' && (k === 'enter' || k === ' '))
    )
      return;
    e.preventDefault();
    if (!e.repeat) {
      if (k === 'escape' && el('f-more').getAttribute('aria-expanded') === 'true') {
        disclosure();
        el('f-more').focus();
      } else if (k === 'g' || k === 'escape') exit();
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
  el('f-pause').onclick = () => {
    pause();
    canvas.focus();
  };
  source.onclick = () => {
    const sample = radio.poll();
    if (sample.ready || sample.lowRequired) {
      preferKeys = rc;
      instructions = '';
      refreshDevice(sample);
      canvas.focus();
    }
  };
  function loseFocus() {
    bindings.reset();
    if (panel?.active) panel.control(null, performance.now());
    if (race.flying) pause();
  }
  window.addEventListener('blur', loseFocus);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) loseFocus();
  });
  return {
    get active() {
      return active;
    },
    get guide() {
      return { level: race.level, phase: race.phase, passed: race.track?.passed ?? 0 };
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
