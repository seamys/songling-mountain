import { screenButton, bindFullscreen } from './fullscreen.js';
import { url } from '../core/resources.js';
import { steps, stamps } from '../player/journey.js';
import { defaults } from '../player/preferences.js';

const paths = {
  way: 'M12 2a10 10 0 1 0 .01 0M16 8l-2.5 5.5L8 16l2.5-5.5Z',
  resume: 'M6 4v16l13-8Z',
  home: 'M2 12 12 3l10 9M5 10v10h14V10M10 20v-6h4v6',
  car: 'M2 17V11l3-1 2-6h10l2 6 3 1v6ZM5 10h14M5 17v3h2v-3m10 0v3h2v-3M6 13h2m8 0h2',
  journal: 'M12 6C9 4 6 4 2 4v14c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2Zm0 0v14',
  guide: 'M2 5h20v14H2ZM6 9h.4M10 9h.4M14 9h.4M18 9h.4M6 12h.4M10 12h.4M14 12h.4M18 12h.4M8 15h8',
  settings: 'M3 5h3m4 0h11M3 12h11m4 0h3M3 19h5m4 0h9M6 3h4v4H6Zm8 7h4v4h-4Zm-6 7h4v4H8Z',
  back: 'M20 12H4m7-7-7 7 7 7',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  pin: 'M19 10c0 5-7 12-7 12s-7-7-7-12a7 7 0 1 1 14 0Zm-5 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  check: 'M5 12l5 5 9-10'
};
const icon = (id) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[id] ? `<path d="${paths[id]}"/>` : `<use href="#${id}-icon"/>`}</svg>`;
const labels = { journal: '山居手记', guide: '操作指南', settings: '系统设置' };
const shortcuts = [
  [
    '山居漫游',
    [
      ['W A S D', '行走，按住 Shift 奔跑'],
      ['鼠标拖动', '环顾四周，滚轮调整视距'],
      ['E', '靠近门、椅子、床或车后互动，再按起身或下车'],
      ['M', '打开地图，选择房间或车旁直接前往'],
      ['V', '切换第一、第三人称'],
      ['G', '进入 FPV，退出后回到原处'],
      ['R', '返回客厅'],
      ['H', '隐藏或恢复界面'],
      ['F11', '切换浏览器全屏，也可点击主菜单的全屏按钮'],
      ['Esc', '暂停并打开菜单'],
      ['触屏', '左杆移动，推到边缘奔跑。拖动画面转向，轻点右下角互动']
    ]
  ],
  [
    '驾驶',
    [
      ['地图', '选择「车旁」，按 E 坐进驾驶席'],
      ['W / S', '前进或倒车，驶出车道时向右转'],
      ['A / D', '转向，右上角小地图显示道路和家的方向'],
      ['空格', '松开油门，按住刹车'],
      ['E', '停稳后下车，驾驶侧需要留出空间'],
      ['R', '人车一起回到车道'],
      ['触屏', '左摇杆控制油门和转向，按住右侧刹车']
    ]
  ],
  [
    'FPV 飞行',
    [
      ['1 – 6 / 0', '计时赛 / 自由飞行。切换会清空本次进度'],
      ['空格', '开始、暂停或继续。首次推荐镜湖和自稳模式'],
      ['W / S', '机头向前压 / 向后抬'],
      ['A / D', '左右横滚'],
      ['Q / E', '左右转向'],
      ['Shift / C', '增加 / 减少油门'],
      ['H / B / F', '切换仪表 / 图传 / 画幅'],
      ['P', '配置机型、电池和镜头'],
      ['J / K', '校准遥控器 / 配置开关'],
      ['R / Esc', '回到起点 / 退出飞行']
    ]
  ],
  [
    '取景',
    [
      ['取景', '只移动镜头，角色留在原处'],
      ['拖动', '旋转镜头，右键平移，滚轮推拉'],
      ['W A S D', '移动镜头，Q 下降、E 上升'],
      ['M', '打开全域地图，点击目的地'],
      ['P', '保存不带界面的照片'],
      ['R / H', '重置机位 / 隐藏界面'],
      ['Esc', '恢复界面、收起地图或返回角色'],
      ['触屏', '单指旋转，双指缩放或平移']
    ]
  ]
];
const pages = ['journal', 'guide', 'settings'];
const pad = (n) => String(n).padStart(2, '0');
const text = (node, value) => {
  if (node.textContent !== value) node.textContent = value;
};

export function createBasecamp({ journey, prefs, apply, launch, stopGuide, previewSound }) {
  bindFullscreen();
  const root = document.getElementById('basecamp');
  const find = (s) => root.querySelector(s);
  let paused = false,
    current = '',
    help = 0,
    summary = false,
    turn = 0;
  const views = {
    house: '松岭别墅',
    lounge: '壁炉客厅',
    road: '山居车道',
    harbor: '东湾船坞',
    peak: '北岭天文台'
  };
  root.innerHTML = `<div class="bc-bg"></div><div class="bc-photo"></div><div class="bc-fade"></div><div class="bc-page"></div>`;
  const page = find('.bc-page');
  function scenery(id) {
    const seq = ++turn;
    const layer = find('.bc-photo');
    text(find('.bc-place'), views[id]);
    if (id === 'house') {
      layer.style.opacity = 0;
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (seq !== turn) return;
      layer.style.backgroundImage = `url("${img.src}")`;
      layer.style.opacity = 1;
    };
    img.src = url('title/' + id + '.webp');
  }
  function menu() {
    current = '';
    root.dataset.panel = 'menu';
    const active = journey.active,
      step = journey.step;
    const guideLabel = journey.done ? '重温引导' : step ? '继续引导' : '初到山居';
    const guideHint = journey.done
      ? '重走新手旅程，保留手记'
      : step
        ? `${pad(step + 1)} / 08 ${steps[step][0]}`
        : '新手引导 · 互动、驾驶与首飞';
    const guide = ['tour', 'way', guideLabel, guideHint, 'house'];
    const rows = [
      ...(paused
        ? [['resume', 'resume', '继续游戏', document.getElementById('place').textContent, 'house']]
        : [guide]),
      ...(paused
        ? [active ? ['stop', 'way', '收起引导', '保留进度，继续自由探索', 'house'] : guide]
        : [['explore', 'home', '山居漫游', '自由探索别墅和山谷', 'lounge']]),
      ['car', 'car', '山路驾驶', '前往越野车旁', 'road'],
      ['flight', 'quad', 'FPV 飞行', '6 条赛道 · 自由飞行', 'harbor'],
      ['photo', 'camera', '自由取景', '游览山谷，保存照片', 'peak']
    ];
    page.innerHTML = `<div class="bc-landing">
    <div class="bc-brand"><div class="bc-kicker"><svg viewBox="0 0 58 40"><use href="#peak-icon"/></svg>SONGLING MOUNTAIN</div>
    <strong>${paused ? '游戏暂停' : '松岭山居'}</strong></div>
    <div class="bc-modes">${rows.map(([id, ic, title, desc, view]) => `<button data-start="${id}" data-scene="${view}">${icon(ic)}<span><b>${title}</b><small>${desc}</small></span>${icon('arrow')}</button>`).join('')}</div>
    <div class="bc-links">${pages.map((key) => `<button data-panel="${key}">${icon(key)}${labels[key]}${key === 'journal' ? ` <small>${journey.journal.size}/${stamps.length}</small>` : ''}</button>`).join('')}</div>
    ${paused ? ' <button id="home" data-start="reset">' + icon('reset') + '复位 · R</button>' : ''}
    </div>
    ${screenButton()}
    <div class="bc-caption">${icon('pin')}<span class="bc-place"></span></div>`;
    const modes = [...root.querySelectorAll('[data-scene]')];
    function activate(b) {
      modes.forEach((el) => el.classList.toggle('selected', el === b));
      scenery(b.dataset.scene);
    }
    modes.forEach((b) => {
      b.onpointerenter = (e) => {
        if (e.pointerType === 'mouse' && document.activeElement !== b) b.focus({ preventScroll: true });
      };
      b.onfocus = () => activate(b);
    });
    modes[0].focus({ preventScroll: true });
    if (!modes[0].classList.contains('selected')) activate(modes[0]);
  }
  function panel(key) {
    current = key;
    root.dataset.panel = key;
    ++turn;
    find('.bc-photo').style.opacity = 0;
    page.innerHTML = `<div class="bc-shell">
     <div class="bc-side"><button class="bc-back" data-back>${icon('back')}返回菜单</button>
     <div class="bc-tabs">${pages.map((id) => `<button data-panel="${id}" aria-pressed="${id === key}">${icon(id)}${labels[id]}</button>`).join('')}</div>
     <div class="bc-mark"><svg viewBox="0 0 58 40"><use href="#peak-icon"/></svg>松岭山居</div></div>
     <div class="bc-main"><h2>${labels[key]}</h2><div id="bc-content"></div></div></div>`;
    if (key === 'guide') manual();
    else if (key === 'journal') journal();
    else settings();
    find('.bc-tabs [aria-pressed=true]').focus({ preventScroll: true });
  }
  function manual() {
    find('#bc-content').innerHTML =
      `<div class="bc-segment">${shortcuts.map(([label], i) => `<button data-help="${i}" aria-pressed="${help === i}">${label}</button>`).join('')}</div>
   <dl class="bc-manual">${shortcuts[help][1].map(([k, v]) => `<div><dt><kbd>${k}</kbd></dt><dd>${v}</dd></div>`).join('')}</dl>`;
  }
  function journal() {
    const done = journey.done;
    find('#bc-content').innerHTML =
      `<div class="bc-trip"><div><span>${summary ? '旅程完成 · ' : ''}新手旅程 ${journey.step} / 8</span>
    <strong>${done ? '从炉边到镜湖，已完成全部引导' : steps[journey.step][0]}</strong></div>
    <button data-start="${journey.active ? 'resume' : 'tour'}">${done ? '重温' : journey.step ? '继续' : '出发'} ${icon('arrow')}</button></div>
    <p>已收集 ${journey.journal.size} / ${stamps.length} 枚印章 · ${journey.persistent ? '保存在此浏览器' : '当前浏览器无法保存'}</p>
    <div class="bc-stamps">${stamps
      .map(([id, label, task, where, action], i) => {
        const earned = journey.journal.has(id);
        return `<button data-start="${where}" class="${earned ? 'earned' : ''}"><span class="bc-seal">${earned ? icon('check') : pad(i + 1)}</span><span><b>${label}${earned ? '<small>已完成</small>' : ''}</b><span>${task}</span><em>${action} ↗</em></span></button>`;
      })
      .join('')}</div>`;
  }
  function settings() {
    const item = (label, desc, control) =>
      `<div class="bc-row"><div><b>${label}</b><small>${desc}</small></div>${control}</div>`;
    const slider = (id, label, min, max) =>
      `<div class="bc-range"><input type="range" aria-label="${label}" min="${min}" max="${max}" step="5" data-pref="${id}"><output></output></div>`;
    const segment = (id, options) =>
      `<div class="bc-segment">${options.map(([value, name]) => `<button data-pref="${id}" data-value="${value}">${name}</button>`).join('')}</div>`;
    const toggle = (id, name) =>
      `<button class="bc-switch" role="switch" aria-label="${name}" data-pref="${id}"></button>`;
    find('#bc-content').innerHTML = `<h3>画面与声音</h3>
   ${item(
     '渲染精度',
     '精细最高支持 2560 × 1440，卡顿时可选流畅',
     segment('quality', [
       ['smooth', '流畅'],
       ['balanced', '均衡'],
       ['high', '精细']
     ])
   )}
   ${item('主音量', '环境声、引擎和飞行提示音', slider('volume', '主音量', 0, 100))}
   <h3>镜头与操作</h3>
   ${item(
     '游戏视角',
     '步行与驾驶时可按 V 切换',
     segment('first', [
       [false, '第三人称'],
       [true, '第一人称']
     ])
   )}
   ${item('环顾灵敏度', '鼠标及触屏拖动速度', slider('sensitivity', '环顾灵敏度', 30, 200))}
   ${item('反转垂直视角', '上下拖动方向对调', toggle('invert', '反转垂直视角'))}
   ${item('显示按键提示', '显示屏幕底部的操作说明', toggle('tips', '显示按键提示'))}
   <div class="bc-bottom"><button id="restore-system">${icon('reset')}恢复默认</button><span id="sys-message" role="status">更改即时生效</span></div>`;
    function sync() {
      for (const b of root.querySelectorAll('[data-pref]')) {
        const value = prefs.value[b.dataset.pref];
        if (b.type === 'range') {
          b.value = value;
          b.nextElementSibling.textContent = value + '%';
          b.style.setProperty('--fill', ((value - b.min) / (b.max - b.min)) * 100 + '%');
        } else if (b.classList.contains('bc-switch')) b.setAttribute('aria-checked', value);
        else b.setAttribute('aria-pressed', String(value) === b.dataset.value);
      }
    }
    function update(change) {
      const persisted = apply({ ...prefs.value, ...change });
      find('#sys-message').textContent = persisted ? '已自动保存' : '仅本次有效';
      sync();
    }
    for (const b of root.querySelectorAll('[data-pref]')) {
      const id = b.dataset.pref;
      if (b.type === 'range') {
        b.oninput = () => update({ [id]: b.valueAsNumber });
        if (id === 'volume') b.onchange = previewSound;
      } else
        b.onclick = () =>
          update({
            [id]: id === 'first' ? b.dataset.value === 'true' : (b.dataset.value ?? !prefs.value[id])
          });
    }
    find('#restore-system').onclick = () => update(defaults);
    sync();
  }
  function close(action) {
    root.close();
    ++turn;
    if (action === 'stop') {
      stopGuide();
      action = 'resume';
    }
    launch(action);
  }
  function back() {
    if (current) {
      const prev = current;
      menu();
      find('[data-panel="' + prev + '"]').focus();
    } else if (paused) close('resume');
  }
  root.addEventListener('cancel', (e) => {
    e.preventDefault();
    back();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.start) close(b.dataset.start);
    if (b.dataset.panel) panel(b.dataset.panel);
    if (b.hasAttribute('data-back')) back();
    if (b.dataset.help != null) {
      help = Number(b.dataset.help);
      manual();
      find('[data-help="' + help + '"]').focus();
    }
  });
  root.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) back();
      return;
    }
    if (e.key === 'F1') {
      e.preventDefault();
      e.stopPropagation();
      if (current === 'guide') back();
      else panel('guide');
      return;
    }
    if (!current && paused && e.key.toLowerCase() === 'r') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) close('reset');
      return;
    }
    if (e.target.type === 'range') return;
    const b = e.target.closest('button');
    if (!b) return;
    const group = b.closest('.bc-segment,.bc-tabs') || (!current ? page : null);
    if (!group || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const buttons = [...group.querySelectorAll('button')],
      d = ['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 1;
    buttons[(buttons.indexOf(b) + d + buttons.length) % buttons.length].focus();
    e.preventDefault();
  });
  return {
    get open() {
      return root.open;
    },
    show({ playing = true, tab = '', completion = false, driving = false } = {}) {
      paused = playing;
      summary = completion;
      help = driving ? 1 : 0;

      root.showModal();
      if (tab) panel(tab);
      else menu();
      page.scrollTop = 0;
    }
  };
}
