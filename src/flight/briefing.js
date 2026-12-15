import { screenButton } from '../ui/fullscreen.js';
import { findAircraft } from './aircraft.js';
import { courses } from './gates.js';
import { raceTime, two } from './osd.js';
import { pads } from './quad.js';

export const put = (node, text) => {
  if (node.textContent !== text) node.textContent = text;
};

export function launchTip({ phase, level }, angle, rc, touch) {
  if (phase === 'finished')
    return level === courses.length - 1
      ? '选择另一条航线，或再次挑战个人最佳。'
      : '可以挑战下一关，或重飞本关刷新纪录。';
  if (phase === 'paused') return '可从当前位置继续。换关或回起点会清空本轮进度。';
  if (rc) return '先把油门拉到最低，解锁后缓推至半杆。';
  if (!angle) return '手动模式不会自动回平。初次飞行建议切换到「自稳」。';
  if (level === 0)
    return touch
      ? '倒数结束，右杆前推穿过第一道亮门。松杆减速并保持高度。'
      : '倒数结束，按住 W 飞过第一道亮门。松开 W 减速并保持高度。';
  if (level < 0) return '没有赛门限制。松开控制即可减速并保持高度。';
  return '按顺序穿过青色亮门，橙色门是终点。';
}

export function coaching(race, track, angle, rc, touch, minimal, throttle = 0) {
  if (race.waiting) return '已解锁 · 油门 ' + Math.round(throttle * 100) + '% · 缓推至半杆';
  if (minimal === 2) return '';
  if (race.notice === 'rail') return '擦到门框 · 减速，重新对准第 ' + (track.passed + 1) + ' 门';
  if (race.notice === 'ground')
    return '触地 · ' + (rc ? '缓推油门' : touch ? '左杆上推' : '按 Shift 抬升') + '，继续飞行';
  if (race.notice === 'obstacle') return '碰到障碍物 · 调整方向继续飞行';
  if (race.notice === 'boundary') return '已到山谷边界 · 请转向';
  if (track?.behind) return '漏门了 · 绕回第 ' + (track.passed + 1) + ' 门前，再正向穿过';
  if (race.notice === 'miss') return '方向反了 · 从亮门正面穿过';
  if (!track || race.level !== 0 || race.best || !angle) return '';
  if (track.passed === 0) {
    if (Math.abs(track.bearing) > 0.55) return '转回亮门方向，再向前飞';
    if (rc) return '保持高度，微推俯仰穿过第一道门';
    if (race.phase === 'countdown') return '倒数结束后，对准青色亮门';
    return touch ? '右杆向前推，穿过第一道亮门' : '按住 W 前进，穿过第一道亮门';
  }
  if (track.passed === 1 && race.notice === 'gate') return '首门通过 · 继续瞄准下一道亮门';
  if (track.passed >= 2 && track.passed < 4 && Math.abs(track.bearing) > 0.16) {
    const right = track.bearing > 0;
    return (
      (rc ? '轻打偏航' : touch ? '左杆轻拨' : right ? '轻按 E' : '轻按 Q') +
      (right ? ' 向右转' : ' 向左转') +
      '，对准下一道门'
    );
  }
  return '';
}

function gateStrip(total) {
  return Array.from({ length: total }, () => '<i></i>').join('');
}

export function createBriefing() {
  const hud = document.createElement('section');
  hud.id = 'flight';
  hud.hidden = true;
  hud.setAttribute('aria-label', 'FPV 飞行');
  hud.innerHTML = `
    <div class="flight-head">
      <button id="back" title="Esc 返回人物" aria-keyshortcuts="Escape"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>退出飞行 <kbd>Esc</kbd></button>
      <div class="flight-rig"><strong>FPV</strong><span id="f-rig"></span></div>
      <div class="flight-tools" role="group" aria-label="飞行设置">
        <button id="configure" title="P 机体设置" aria-keyshortcuts="P" aria-haspopup="dialog"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1 5H6M10 5H19M1 14H11M15 14H19"/><circle cx="8" cy="5" r="2.3"/><circle cx="13" cy="14" r="2.3"/></svg>机体设置 <kbd>P</kbd></button>
        <button id="style" title="T 切换自稳与手动模式" aria-keyshortcuts="T"><span id="f-mode"></span><kbd>T</kbd></button>
        <button id="f-more" aria-controls="f-options" aria-expanded="false"><span class="f-long">图传与遥控器</span><span class="f-short">更多</span> <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7L10 13 16 7"/></svg></button>
        <div id="f-options">
          ${screenButton()}
          <button id="device" title="J 遥控器校准" aria-keyshortcuts="J"><span id="f-device">遥控器</span><kbd>J</kbd></button>
          <button id="bind-radio" title="K 遥控器按键" aria-keyshortcuts="K" aria-haspopup="dialog">按键映射 <kbd>K</kbd></button>
          <button id="aspect" title="F 切换画幅" aria-keyshortcuts="F"><span id="f-aspect"></span><kbd>F</kbd></button>
          <button id="picture" title="B 图传效果" aria-keyshortcuts="B"><span id="f-picture"></span><kbd>B</kbd></button>
        </div>
      </div>
    </div>
    <div class="telemetry" aria-label="飞行数据">
      <span id="hdg"></span><span id="velocity"></span><span id="agl"></span><span id="range"></span>
      <span id="power"></span><span id="lap"></span><span id="uptilt"></span>
    </div>
    <div class="flight-index">
      <div class="f-overview">赛道选择 <span id="f-count"></span></div>
      <div class="race-row" role="group" aria-label="选择赛道">
        ${courses.map((c, i) => '<button data-race="' + i + '" aria-keyshortcuts="' + (i + 1) + '"><b>' + two(i + 1) + '</b><span>' + c.name + '</span><small></small></button>').join('')}
        <button data-race="-1" aria-keyshortcuts="0"><b>0</b><span>自由飞行</span><small>不限时</small></button>
      </div>
    </div>
    <div class="flight-bottom">
      <div class="standby">
        <div class="f-brief">
          <div class="f-score"><strong id="f-phase" role="status"></strong><span id="f-gates"></span><span id="flight-time"></span><span id="best"></span></div>
          <h2 id="f-title"></h2>
          <div class="track-line" aria-hidden="true"></div>
          <div id="f-desc"></div>
          <div class="pad-row" role="group" aria-label="选择起飞点">${pads.map(([n], i) => '<button data-pad="' + i + '">' + n + '</button>').join('')}</div>
          <div id="f-radio" hidden></div>
          <div id="f-tip"></div>
          <div class="flight-msg" role="status" hidden></div>
        </div>
        <div class="run-row">
          <button id="source"></button>
          <button id="restart" aria-keyshortcuts="R">回起点 <kbd>R</kbd></button>
          <button id="start" aria-keyshortcuts="Space"><span id="f-start"></span><kbd>空格</kbd></button>
          <button id="next-race" aria-keyshortcuts="N" hidden><span id="f-next"></span><kbd>N</kbd></button>
        </div>
      </div>
      <div id="f-help"></div>
    </div>
    <div id="f-coach" role="status" hidden></div>
    <div id="f-touch" hidden>
      <div class="f-stick" id="f-left"><i></i><span>升降 / 转向</span></div>
      <div class="f-stick" id="f-right"><i></i><span>俯仰 / 横滚</span></div>
    </div>
    <button id="f-pause" aria-keyshortcuts="Space" title="空格 暂停">Ⅱ 暂停</button>`;
  document.body.appendChild(hud);
  const refs = new Map([...hud.querySelectorAll('[id]')].map((node) => [node.id, node]));
  const el = (id) => refs.get(id);
  const levels = [...hud.querySelectorAll('[data-race]')];
  const buttons = [...hud.querySelectorAll('[data-pad]')];
  const message = hud.querySelector('.flight-msg');
  const strip = hud.querySelector('.track-line');
  const more = el('f-more');
  function disclosure(open = false) {
    more.setAttribute('aria-expanded', String(open));
  }
  more.onclick = () => disclosure(more.getAttribute('aria-expanded') !== 'true');
  hud.addEventListener('click', (e) => {
    if (!more.contains(e.target)) disclosure();
  });
  hud.addEventListener('focusout', (e) => {
    if (!e.relatedTarget?.closest('.flight-tools')) disclosure();
  });

  function records(race) {
    let completed = 0;
    courses.forEach((c, i) => {
      const best = race.bestFor(i);
      if (best) completed++;
      const label = best ? raceTime(best) : c.desc.split(' · ')[0];
      put(levels[i].querySelector('small'), label);
      levels[i].classList.toggle('f-complete', !!best);
      levels[i].setAttribute('aria-label', i + 1 + ' ' + c.name + (best ? ' 最佳 ' : ' ') + label);
    });
    put(el('f-count'), completed + ' / ' + courses.length + ' 已完赛');
  }

  function selection(race, pad) {
    const { level } = race;
    levels.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.race) === level)));
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === pad)));
    hud.querySelector('.pad-row').hidden = level >= 0;
    strip.hidden = el('f-desc').hidden = level < 0;
    el('f-gates').hidden = level < 0;
    strip.innerHTML = gateStrip(courses[level]?.points.length ?? 0);
    put(el('f-title'), level < 0 ? '自由飞行 · ' + pads[pad][0] : courses[level].name);
    put(el('f-desc'), level < 0 ? '' : courses[level].desc.split(' · ').slice(2).join(' · '));
    disclosure();
    records(race);
    lastCount = -1;
  }

  let lastCount = -1;
  function preflight(race, track, profile, angle, rc, touch, notice, summary, armHint, signal) {
    const { level, phase, finish, newBest, elapsed, best } = race;
    const paused = phase === 'paused';
    const status = finish
      ? newBest
        ? '新纪录'
        : '已完赛'
      : paused
        ? '已暂停'
        : level < 0
          ? '选择起飞点'
          : '准备起飞';
    put(el('f-phase'), status);
    const phaseChange = hud.dataset.phase !== phase;
    if (phaseChange) hud.dataset.phase = phase;
    if (track && (phaseChange || track.passed !== lastCount)) {
      lastCount = track.passed;
      put(
        el('f-gates'),
        phase === 'ready'
          ? courses[level].desc.split(' · ').slice(0, 2).join(' · ')
          : '已通过 ' + track.passed + ' / ' + track.total + ' 门'
      );
      [...strip.children].forEach((node, i) => {
        node.className = i < track.passed ? 'passed' : i === track.passed ? 'target' : '';
      });
    }
    put(el('best'), best ? '最佳 ' + raceTime(best) : '');
    put(el('flight-time'), finish ? raceTime(elapsed) : two(elapsed / 60) + ':' + two(elapsed % 60));
    const meter = el('f-radio');
    const throttle = signal.previewThrottle ?? signal.throttle;
    const lower = rc && (signal.lowRequired || throttle > 0.08);
    if (meter.hidden !== !rc) meter.hidden = !rc;
    if (rc) {
      const percent = (n) => Math.round(n * 100) + '%';
      const axes = signal.ready
        ? '　横滚 ' +
          percent(signal.roll) +
          '　俯仰 ' +
          percent(signal.pitch) +
          '　偏航 ' +
          percent(signal.yaw)
        : '';
      put(meter, '油门 ' + percent(throttle) + axes);
    }
    put(
      el('f-tip'),
      rc ? (lower ? '请先将油门拉到最低，再解锁。' : armHint) : launchTip(race, angle, rc, touch)
    );
    if (el('next-race').hidden !== !finish) el('next-race').hidden = !finish;
    put(el('f-next'), level === courses.length - 1 ? '返回首关' : '下一关');
    const action = finish ? '再飞一次' : paused ? '继续飞行' : level < 0 ? '开始飞行' : '开始竞速';
    put(el('f-start'), lower ? '收低油门' : rc && !finish ? (paused ? '解锁续飞' : '解锁起飞') : action);
    const aircraft = findAircraft(profile.aircraft);
    put(
      el('f-rig'),
      (aircraft ? aircraft.brand + ' ' + aircraft.name + '  ' : '') +
        profile.size +
        '″ / ' +
        profile.cells +
        'S / ' +
        profile.capacity +
        ' mAh · ' +
        profile.tilt +
        '°'
    );
    put(message, notice);
    if (message.hidden !== !notice) message.hidden = !notice;
    const controls = rc
      ? (summary || 'J 校准') + '　K 按键映射'
      : touch
        ? '左杆 升降与转向　右杆 俯仰与横滚'
        : (angle ? 'W/S 前进后退　A/D 左右倾斜' : 'W/S 俯仰　A/D 横滚') + '　Q/E 转向　Shift/C 升降';
    put(
      el('f-help'),
      controls + (touch ? '　轻触暂停' : '　·　空格 暂停　H 切换仪表　滚轮 调仰角　Esc 退出')
    );
  }
  return { hud, el, levels, buttons, selection, records, preflight, disclosure };
}
