// The pose index is shared with the number shortcuts and fixed-view captures.
// Filter the original buttons in place so those indices remain stable.
const categories = [
  ['全部', null],
  ['室内', ['工作室', '炉边', '餐桌', '厨房', '主卧', '玄关', '卫浴', '藏书室']],
  ['庭院', ['别墅', '入口', '露台', '林间', '树梢']],
  ['山野', ['松溪村', '天文台', '全域 10 km', '山路', '村口']],
  ['湖岸', ['镜湖', '湖岸']],
  ['赛场', ['东湾', '旧桥', '木场']]
];

const $ = (id) => document.getElementById(id);
const two = (value) => String(value).padStart(2, '0');

function saveFrame(blob, title) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  try {
    const stamp = new Date().toISOString().replace(/[.:]/g, '-');
    link.href = url;
    link.download = '松岭山居-' + title + '-' + stamp + '.png';
    link.hidden = true;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // Allow the browser to begin the download before revoking its URL.
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

function shutter(canvas, draw, getTitle, onSave) {
  const capture = $('capture');
  capture.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true"><use href="#camera-icon"/></svg>');
  const feedback = document.createElement('div');
  feedback.id = 'photo-feedback';
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  document.body.append(feedback);
  let timer;
  function notify(message) {
    clearTimeout(timer);
    feedback.textContent = message;
    feedback.hidden = false;
    timer = setTimeout(() => (feedback.hidden = true), 3000);
  }
  function failed() {
    capture.disabled = false;
    notify('照片生成失败，请重试或使用系统截图');
  }
  capture.onclick = () => {
    if (capture.disabled || document.body.classList.contains('play')) return;
    capture.disabled = true;
    const title = getTitle();
    const resolution = canvas.width + ' × ' + canvas.height;
    try {
      // The WebGL drawing buffer is discarded after compositing. Render and
      // snapshot synchronously, before yielding to the next animation frame.
      draw();
      // The workbench is streamed on first approach. Do not award a photo
      // for a placeholder while detailed geometry is still loading.
      if ($('state')?.textContent) {
        capture.disabled = false;
        notify('请等场景载入完成后再拍照');
        return;
      }
      canvas.toBlob((blob) => {
        if (!blob?.size) return failed();
        try {
          saveFrame(blob, title);
        } catch {
          return failed();
        }
        capture.disabled = false;
        notify('已请求下载 · ' + title + '  ' + resolution + ' PNG');
        onSave?.();
      }, 'image/png');
    } catch {
      failed();
    }
  };
}

export function createPhotoUI({ poses, choose, canvas, draw, onSave }) {
  const ui = $('ui'),
    nav = $('nav'),
    groups = $('photo-groups'),
    guide = $('guide'),
    title = ui.querySelector('h1'),
    label = ui.querySelector('header span'),
    buttons = Array.from(nav.children);
  const all = poses.map((_, index) => index);
  let active = all,
    index = -1;
  const filters = [];
  title.setAttribute('aria-live', 'polite');
  groups.setAttribute('role', 'group');
  groups.setAttribute('aria-label', '机位分类');
  $('mapbox').querySelector('p').textContent = '点击地图移动镜头 · 外圈距山居 10 公里';
  $('zone').textContent = '双击地面移动镜头 · 人物停留在原地';
  shutter(canvas, draw, () => title.textContent, onSave);
  for (const [id, key, description] of [
    ['resume', 'Escape', '返回游戏'],
    ['capture', 'P', '下载无界面的 PNG 照片'],
    ['locate', 'M', '开关取景地图'],
    ['clean', 'H', '隐藏界面，点击画面恢复'],
    ['reset', 'R', '还原机位']
  ]) {
    const button = $(id);
    const short = key === 'Escape' ? 'Esc' : key;
    button.setAttribute('aria-keyshortcuts', key);
    button.title = description + '  ' + short;
    if (id === 'capture' || id === 'resume') {
      const hint = document.createElement('kbd');
      hint.textContent = short;
      hint.setAttribute('aria-hidden', 'true');
      button.append(hint);
    }
  }
  function step(direction) {
    const at = active.indexOf(index);
    const from = at < 0 && direction < 0 ? 0 : at;
    choose(active[(from + direction + active.length) % active.length]);
  }
  function arrow(direction) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'photo-step';
    const previous = direction < 0;
    button.title = previous ? '上一个机位 ←' : '下一个机位 →';
    button.setAttribute('aria-label', previous ? '上一个机位' : '下一个机位');
    button.setAttribute('aria-keyshortcuts', previous ? 'ArrowLeft' : 'ArrowRight');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    button.onclick = () => step(direction);
    return button;
  }
  const strip = document.createElement('div');
  strip.className = 'photo-strip';
  nav.replaceWith(strip);
  strip.append(arrow(-1), nav, arrow(1));
  function filter(items) {
    active = items;
    for (const [button, group] of filters) button.setAttribute('aria-pressed', String(group === active));
    buttons.forEach((button, i) => (button.hidden = !active.includes(i)));
  }
  for (const [name, names] of categories) {
    const items = names ? all.filter((i) => names.includes(poses[i][0])) : all;
    if (!items.length) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-controls', 'nav');
    button.setAttribute('aria-label', name + '，' + items.length + ' 个机位');
    button.onclick = () => {
      filter(items);
      if (items.includes(index)) center();
      else choose(items[0]);
    };
    groups.append(button);
    filters.push([button, items]);
  }
  filter(all);
  function center() {
    const current = buttons[index];
    if (!current) return;
    nav.scrollLeft = current.offsetLeft + (current.offsetWidth - nav.clientWidth) / 2;
  }
  window.addEventListener('resize', () => {
    if (!document.body.classList.contains('play')) center();
  });
  nav.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      nav.scrollLeft += event.deltaY;
    },
    { passive: false }
  );
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (
      document.body.classList.contains('play') ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.repeat ||
      !ui.getClientRects().length
    )
      return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
  function select(i) {
    index = i;
    if (i >= 0 && !active.includes(i)) filter(all);
    title.textContent = poses[i]?.[0] ?? '自由机位';
    label.textContent = i < 0 ? '取景模式' : '取景模式   ·   ' + two(i + 1) + ' / ' + two(poses.length);
    const touch = matchMedia('(pointer: coarse)').matches;
    const turn = poses[i]?.[4] ? '环顾' : '旋转';
    guide.textContent = touch
      ? '仅移动镜头　单指' + turn + '　双指缩放或平移'
      : '仅移动镜头　拖动' + turn + '　滚轮缩放　右键平移　WASD 移动　Q 降 E 升　← → 换机位';
    center();
  }
  return { select };
}
