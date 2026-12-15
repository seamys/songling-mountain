import { defaults, normalizeProfile, packVoltage, sizes, counts } from './profile.js';
import { courses } from './gates.js';
import { pads } from './quad.js';
import { TuneNav } from './tune-nav.js';
import { aircraft } from './aircraft.js';

// The live view previews the camera. Only Apply can replace the current pack.
const options = {
  size: sizes,
  cells: counts,
  pal: [false, true],
  level: [...courses.keys(), -1],
  pad: [...pads.keys()]
};
const choices = (key, label, names) => `
<div class="tune-options" data-tune="${key}" role="group" aria-label="${label}">
 <span>${label}</span>
 <div>${options[key].map((n, i) => `<button type="button" data-key="${key}" data-value="${n}">${names[i]}</button>`).join('')}</div>
</div>`;
const slider = (name, label, min, max, unit, step = 1) => `
<div class="tune-slider" data-tune="${name}">
 <label for="tune-${name}">${label}</label>
 <input id="tune-${name}" type="range" min="${min}" max="${max}" step="${step}" data-range="${name}">
 <div class="tune-number"><input type="number" aria-label="${label}数值" data-field="${name}" min="${min}" max="${max}" step="${step}"><span>${unit}</span></div>
</div>`;

// Side elevation with a moving camera and a lens cone. The sketch is illustrative.
const diagram = `<svg class="tune-sketch" aria-hidden="true" viewBox="0 0 200 94" fill="none" stroke-linejoin="round">
 <defs>
  <pattern id="tune-grid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 12V0H12" stroke="#94b6a5" stroke-opacity=".12" stroke-width=".7"/></pattern>
  <linearGradient id="tune-ray"><stop stop-color="#aefada" stop-opacity=".48"/><stop offset="1" stop-color="#65e8bf" stop-opacity=".03"/></linearGradient>
 </defs>
 <rect width="200" height="94" fill="url(#tune-grid)"/>
 <path d="M4 52H199" stroke="#bce7d6" stroke-opacity=".45" stroke-dasharray="3 4"/>
 <g id="tune-lens" stroke="#96eed0">
  <path id="tune-cone" fill="url(#tune-ray)" stroke-opacity=".32"/>
  <path d="M123 52H200" stroke-width="1.4"/>
  <rect x="109" y="45" width="17" height="14" rx="3" fill="#183932"/>
  <path d="M125 47h5v10h-5" fill="#5c9884"/>
 </g>
 <g stroke="#bdc9bc" stroke-width="1.15" fill="#22312d">
  <path d="M57 52 36 34H23m37 21L29 47" fill="none"/>
  <path d="M23 56h17l15 5 39-1 32-3h19v6h-18l-23 6H53L38 62H23Z"/>
  <path d="M47 58V44h51l8-5h10v22H51Z"/>
  <path d="M56 48h29v7H56zm33 0h6v7h-6z"/>
  <path d="M57 69v4h8v-4m27 0v4h8v-4M47 42h50M58 43V30h30v13"/>
  <g stroke="#ebc180" fill="#483e29">
   <rect x="54" y="25" width="42" height="17" rx="3"/>
   <path d="M62 25v17m26-17v17" stroke-width="3.2"/>
   <path d="M55 29h-5v8h-7" fill="none"/>
  </g>
  <g id="tune-props">
  ${[31, 137]
    .map(
      (x) => `<g transform="translate(${x} 0)">
     <rect x="-7" y="48" width="14" height="9" rx="2"/>
     <path d="M-5 53H5M0 48V41" />
     <path d="M-26 43 0 42 25 45 1 45Z" stroke="#d9e2d3" fill="#90a496"/>
   </g>`
    )
    .join('')}
  </g>
  <path d="M31 76v7m0-3h106m0-4v7" stroke-opacity=".45" fill="none"/>
 </g>
 <circle cx="113" cy="52" r="5" fill="#092222" stroke="#b7ffe7"/>
 <circle cx="113" cy="52" r="2" fill="#89e6bb"/>
</svg>`;

// The ACRO roll and pitch targets in quad.js blend a linear response with
// a cubic. The cubic Bezier below traces that function exactly from 0 to 1.
export function stickResponse({ expo, rate }) {
  const linear = 1 - expo / 100;
  // The half-stick fraction is (400 - 3 * expo) / 800. Multiply the
  // integers before dividing so e.g. 294.5 rounds to 295 on the display.
  const halfUnits = 400 - 3 * expo;
  const unit = (68 * linear) / 3;
  return {
    path: `M8 75C52 ${75 - unit} 96 ${75 - 2 * unit} 140 7`,
    y: 75 - (68 * halfUnits) / 800,
    mid: Math.round((rate * halfUnits) / 800)
  };
}

export function createSettings({ preview, finish }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'quad-config';
  dialog.setAttribute('aria-labelledby', 'tune-title');
  dialog.innerHTML = `
  <form novalidate>
   <div class="tune-head">
    <svg viewBox="0 0 24 24" aria-hidden="true">
     <path d="M3 5h5m4 0h9M3 12h10m4 0h4M3 19h3m4 0h11"/>
     <circle cx="10" cy="5" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="19" r="2"/>
    </svg>
    <h2 id="tune-title">机体设置</h2>
    <small id="tune-state"></small>
    <button type="button" id="tune-close" aria-label="取消并关闭机体设置">
     <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>
    </button>
   </div>
   <div class="tune-nav" role="group" aria-label="跳转到设置分区">
     <button type="button" aria-controls="tune-frame" autofocus>机型与电池</button>
     <button type="button" aria-controls="tune-optics">镜头与操控</button>
     <button type="button" aria-controls="tune-route">画面与航线</button>
   </div>
   <div class="tune-scroll">
    <div class="tune-section" id="tune-frame">
     <div class="tune-spec">${diagram}
      <div><small id="tune-brand-name"></small><strong id="tune-model"></strong>
       <div id="tune-pack"></div>
       <div class="tune-volts"><span class="tune-cells" aria-hidden="true"></span><span id="tune-max"></span></div>
      </div>
     </div>
     <div class="tune-group">
      <h3>机型预设<small>切换机型会载入全套模拟参数</small></h3>
      <div class="tune-presets">
        <div class="tune-options" data-tune="brand">
         <label for="tune-brand">品牌</label>
         <select id="tune-brand"><option value="">自定义</option></select>
        </div>
        <div class="tune-options" data-tune="aircraft">
         <label for="tune-aircraft">机型</label>
         <select id="tune-aircraft"></select>
        </div>
      </div>
     </div>
     <div class="tune-group">
      <h3>动力系统<small>更改桨径或串数后转为自定义</small></h3>
      ${choices(
        'size',
        '桨叶尺寸',
        sizes.map((n) => n + '″')
      )}
      ${choices(
        'cells',
        '电池串数',
        counts.map((n) => n + 'S')
      )}
      ${slider('capacity', '电池容量', 450, 6000, 'mAh', 50)}
     </div>
    </div>
    <div class="tune-section" id="tune-optics">
     <div class="tune-group">
      <h3>镜头<small>实景同步预览</small></h3>
      ${slider('tilt', '镜头仰角', -20, 55, '°')}
      ${slider('fov', '垂直视角', 65, 115, '°')}
      <p>练习平飞时可降低仰角，高速前倾时可调高仰角。</p>
     </div>
     <div class="tune-group">
      <h3>操控响应<small>手动模式 · ACRO</small></h3>
      ${slider('rate', '满杆速率', 200, 1000, '°/s')}
      ${slider('expo', '摇杆曲线', 0, 80, '%')}
      <div class="tune-curve">
       <svg viewBox="0 0 148 82" aria-hidden="true">
         <path d="M8 7v68h132" stroke="#8bafa0" stroke-width=".8"/>
         <path d="M8 75 140 7M8 41h132M74 75V7" stroke="#8bafa0" stroke-dasharray="3 4" stroke-width=".6"/>
         <path id="tune-response" stroke="#ffcf82" stroke-width="2"/>
         <circle id="tune-midpoint" cx="74" r="3" fill="#ffcf82" stroke="none"/>
       </svg>
       <div><small>遥控器半杆 · 横滚 / 俯仰</small><strong id="tune-output"></strong>
       <p>曲线越高，中段越柔和，满杆速率不变。</p></div>
      </div>
     </div>
    </div>
    <div class="tune-section" id="tune-route">
     <div class="tune-group">
      <h3>图传画面</h3>
      ${choices('pal', '画幅', ['宽屏', '4 : 3'])}
     </div>
     <div class="tune-group">
      <h3>飞行地点<small>选择起飞点即切换至自由飞行</small></h3>
      ${choices('level', '赛道', [...courses.map((c) => c.name.split(' · ')[0]), '自由'])}
      ${choices(
        'pad',
        '起飞点',
        pads.map(([name]) => name)
      )}
      <div class="tune-itinerary"><strong id="tune-destination"></strong><p id="tune-briefing"></p></div>
     </div>
    </div>
   </div>
   <div class="tune-foot">
    <div id="tune-control" hidden></div>
    <div id="tune-feedback" role="status"></div>
    <div><button type="button" id="tune-default" title="恢复默认机型、镜头和操控，保留画幅与航线">重置机体</button>
    <button type="button" id="tune-cancel">取消</button>
    <button type="submit" id="tune-save">保存设置</button></div>
   </div>
  </form>`;
  document.body.append(dialog);
  const find = (sel) => dialog.querySelector(sel);
  const pickers = dialog.querySelectorAll('[data-key]');
  const sliders = dialog.querySelectorAll('[data-range]');
  const fields = dialog.querySelectorAll('[data-field]');
  const rows = Array.from(dialog.querySelectorAll('[data-tune]'));
  const hint = find('#tune-control');
  const feedback = find('#tune-feedback');
  const brand = find('#tune-brand');
  const model = find('#tune-aircraft');
  const byBrand = new Map();
  for (const preset of aircraft) {
    if (!byBrand.has(preset.brand)) {
      byBrand.set(preset.brand, []);
      brand.add(new Option(preset.brand, preset.brand));
    }
    byBrand.get(preset.brand).push(preset);
  }
  const nav = new TuneNav();
  let index = 0;
  // Sections stay in one document so keyboard, touch scrolling and the
  // transmitter can always step through the same ordered set of rows.
  const scroll = find('.tune-scroll');
  const links = Array.from(dialog.querySelectorAll('.tune-nav button'));
  const sections = links.map((link) => find('#' + link.getAttribute('aria-controls')));
  function mark(page) {
    for (let i = 0; i < links.length; i++) {
      if (i === page) links[i].setAttribute('aria-current', 'location');
      else links[i].removeAttribute('aria-current');
    }
  }
  function navigate(page) {
    const section = sections[page];
    highlight(rows.indexOf(section.querySelector('[data-tune]')));
    scroll.scrollTop = section.offsetTop;
    mark(page);
  }
  links.forEach((link, i) => {
    link.onclick = (e) => {
      navigate(i);
      if (!e.detail) {
        const row = rows[index];
        (row.querySelector('select,input,[aria-pressed="true"]') ?? row.querySelector('button')).focus({
          preventScroll: true
        });
      }
    };
    link.onkeydown = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const next = (i + (e.key === 'ArrowLeft' ? -1 : 1) + links.length) % links.length;
      links[next].focus();
      navigate(next);
    };
  });
  scroll.onscroll = () => {
    const center = scroll.scrollTop + scroll.clientHeight / 2;
    const page = sections.findLastIndex((section) => section.offsetTop <= center);
    mark(Math.max(0, page));
  };
  const types = {
    3: '灵巧穿越',
    3.5: '轻型穿越',
    5: '自由花飞',
    7: '山谷巡航',
    7.5: '长航巡游',
    10: '长航探索'
  };
  let initial, draft, inProgress, initialExtras, extras;
  const hardwareChanged = () =>
    ['aircraft', 'cells', 'size', 'capacity'].some((key) => initial[key] !== draft[key]);
  const routeChanged = () => initialExtras.level !== extras.level || initialExtras.pad !== extras.pad;
  const selected = (key) =>
    key === 'pad' && extras.level >= 0 ? undefined : (extras[key] ?? draft[key]);
  function update(keepField) {
    const preset = aircraft.find((item) => item.id === draft.aircraft);
    brand.value = preset?.brand ?? '';
    if (model.dataset.brand !== brand.value) {
      model.dataset.brand = brand.value;
      model.disabled = !preset;
      model.replaceChildren();
      if (!preset) model.add(new Option('手动配置', ''));
      else for (const item of byBrand.get(brand.value)) model.add(new Option(item.name, item.id));
    }
    model.value = preset?.id ?? '';
    if (model.disabled && rows[index].dataset.tune === 'aircraft') highlight(0);
    for (const b of pickers)
      b.setAttribute('aria-pressed', String(selected(b.dataset.key)) === b.dataset.value);
    for (const track of sliders) {
      const value = draft[track.dataset.range];
      track.value = value;
      track.style.setProperty(
        '--fill',
        (100 * (value - Number(track.min))) / (Number(track.max) - Number(track.min)) + '%'
      );
    }
    for (const field of fields) if (field !== keepField) field.value = draft[field.dataset.field];
    find('#tune-model').textContent = preset?.name ?? draft.size + '″  ' + types[draft.size];
    find('#tune-pack').textContent =
      (preset ? draft.size + '″ · ' : '') + draft.cells + 'S · ' + draft.capacity + ' mAh';
    find('#tune-max').textContent = '满电 ' + packVoltage(draft, 0, 0).toFixed(1) + ' V';
    find('.tune-cells').innerHTML = '<i></i>'.repeat(draft.cells);
    find('#tune-lens').setAttribute('transform', 'rotate(' + -draft.tilt + ' 113 52)');
    const h = 90 * Math.tan((draft.fov * Math.PI) / 360);
    find('#tune-cone').setAttribute('d', 'M113 52L203 ' + (52 - h) + 'V' + (52 + h) + 'Z');
    const profileChanged =
      hardwareChanged() || ['tilt', 'fov', 'rate', 'expo'].some((key) => draft[key] !== initial[key]);
    const changed = profileChanged || routeChanged() || extras.pal !== initialExtras.pal;
    find('#tune-state').textContent = changed ? '未保存' : '';
    find('#tune-brand-name').textContent = preset?.brand ?? '自定义机型';
    const response = stickResponse(draft);
    find('#tune-response').setAttribute('d', response.path);
    find('#tune-midpoint').setAttribute('cy', response.y);
    find('#tune-output').textContent = response.mid + ' °/s';
    find('#tune-destination').textContent =
      courses[extras.level]?.name ?? '自由飞行 · ' + pads[extras.pad][0];
    find('#tune-briefing').textContent =
      courses[extras.level]?.desc ?? '从所选地点起飞，随时探索山谷，无需穿门。';
    const restart = inProgress && (hardwareChanged() || routeChanged());
    feedback.classList.toggle('tune-warning', restart);
    feedback.textContent = restart
      ? routeChanged()
        ? '切换关卡或起飞点会从新起点重新开始。'
        : '更换机型或电池会从起点重新开始。'
      : changed
        ? '保存后生效，取消将还原本次修改。'
        : '选择分区调整参数，也可以直接输入数值。';
    find('#tune-save').textContent = restart ? '保存并复位' : '保存设置';
    preview(draft);
  }
  function change(key, value, keep) {
    if (key === 'brand' || key === 'aircraft') {
      const id = key === 'brand' ? byBrand.get(value)?.[0].id : value;
      if (id) draft = normalizeProfile({ aircraft: id });
      else delete draft.aircraft;
    } else if (key === 'pal') extras.pal = String(value) === 'true';
    else if (key === 'level') {
      extras.level = Number(value);
      if (extras.level >= 0) extras.pad = 0;
    } else if (key === 'pad') {
      extras.pad = Number(value);
      extras.level = -1;
    } else {
      if ((key === 'size' || key === 'cells') && Number(value) !== draft[key]) delete draft.aircraft;
      draft = normalizeProfile({ ...draft, [key]: value });
    }
    update(keep);
  }
  function highlight(next) {
    rows[index].classList.remove('tune-current');
    index = next;
    if (!hint.hidden) rows[index].classList.add('tune-current');
  }
  dialog.addEventListener('focusin', (event) => {
    const row = event.target.closest('[data-tune]');
    if (row) highlight(rows.indexOf(row));
  });
  function control(sample, now, menuHint = '') {
    if (!dialog.open) return;
    const action = nav.step(sample, now);
    if (!sample?.ready) {
      if (!hint.hidden) {
        hint.hidden = true;
        highlight(index);
      }
      return;
    }
    if (hint.hidden) {
      hint.hidden = false;
      highlight(index);
    }
    const text = !nav.centered
      ? '请将俯仰、横滚和偏航杆回中，再调节参数。'
      : nav.hold
        ? (nav.hold === 'save' ? '保持右偏航保存' : '保持左偏航取消') + '　' + nav.percent + '%'
        : menuHint || '俯仰选项 · 横滚调值 · 偏航到底保持半秒，左取消 / 右保存';
    if (hint.textContent !== text) hint.textContent = text;
    if (action) command(action, nav.repeating);
  }
  function command(action, repeating = false) {
    if (!dialog.open) return;
    if (action === 'cancel' || action === 'save') return close(action === 'save');
    if (!['previous', 'next', 'less', 'more'].includes(action)) return;
    if (hint.hidden) {
      hint.textContent = '遥控器按键调节中';
      hint.hidden = false;
      highlight(index);
    }
    if (action === 'previous' || action === 'next') {
      const dir = action === 'next' ? 1 : -1;
      let next = (index + dir + rows.length) % rows.length;
      if (rows[next].dataset.tune === 'aircraft' && model.disabled) next += dir;
      const section = rows[next].closest('.tune-section');
      if (section !== rows[index].closest('.tune-section')) scroll.scrollTop = section.offsetTop;
      highlight(next);
    } else {
      const key = rows[index].dataset.tune;
      const dir = action === 'more' ? 1 : -1;
      const list = options[key];
      const select = rows[index].querySelector('select');
      if (select) {
        const n = select.options.length;
        if (n > 1) change(key, select.options[(select.selectedIndex + dir + n) % n].value);
      } else if (list) {
        const current = list.indexOf(selected(key));
        const value = list[current < 0 ? (dir > 0 ? 0 : list.length - 1) : current + dir];
        if (value !== undefined) change(key, value);
      } else {
        const step = key === 'rate' && repeating ? 10 : Number(find('#tune-' + key).step);
        change(key, draft[key] + dir * step);
      }
    }
    rows[index].scrollIntoView({ block: 'nearest' });
  }
  brand.onchange = () => change('brand', brand.value);
  model.onchange = () => change('aircraft', model.value);
  for (const b of pickers) b.onclick = () => change(b.dataset.key, b.dataset.value);
  for (const track of sliders) track.oninput = () => change(track.dataset.range, track.value);
  for (const field of fields) {
    field.oninput = () => {
      if (field.value !== '' && field.validity.valid) change(field.dataset.field, field.value, field);
    };
    field.onchange = () => {
      if (field.value === '') field.value = draft[field.dataset.field];
      else change(field.dataset.field, field.value);
    };
  }
  function close(save) {
    if (!dialog.open) return;
    dialog.close();
    finish(save ? draft : initial, save, save && hardwareChanged(), save ? extras : initialExtras);
  }
  find('form').onsubmit = (e) => {
    e.preventDefault();
    close(true);
  };
  find('#tune-default').onclick = () => {
    draft = { ...defaults };
    update();
  };
  find('#tune-cancel').onclick = find('#tune-close').onclick = () => close(false);
  dialog.oncancel = (e) => {
    e.preventDefault();
    close(false);
  };
  dialog.onkeydown = (e) => {
    if (e.target.tagName !== 'SELECT' && e.key.toLowerCase() === 'p' && !e.repeat) {
      e.preventDefault();
      close(false);
    }
    e.stopPropagation();
  };
  return {
    get active() {
      return dialog.open;
    },
    control,
    command,
    cancel: () => close(false),
    save: () => close(true),
    open(value, started, flight = { pal: false, level: 0, pad: 0 }) {
      nav.reset();
      hint.hidden = true;
      highlight(0);
      initial = value;
      draft = { ...initial };
      initialExtras = flight;
      extras = { ...flight };
      inProgress = started;
      update();
      dialog.showModal();
      navigate(0);
    }
  };
}
