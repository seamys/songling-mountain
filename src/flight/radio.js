// Flight sticks use Gamepad.axes. Unused axes and buttons are available for bindings.
// Axis numbers in the UI begin at 1. No order or direction is trusted until
// the player verifies the preview and saves a profile.
import {
  axis,
  presets,
  preset,
  copy,
  identity,
  chooseDevice,
  normalizeAxes,
  read,
  zero,
  sampleControls,
  calibrationIssue,
  resolveProfile,
  beginLearning,
  learn
} from './calibration.js';
const directSetup = globalThis.location?.hash === '#radio';
const labels = ['横滚', '俯仰', '偏航', '油门'];
const positive = ['向右', '向前', '向右', '推高'];
const negative = ['向左', '向后', '向左', '拉低'];
const prefix = 'songling.fpv.joystick.1.';
const set = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};
const errors = {
  missing: '轴数据不可用，请重新选择。',
  conflict: '通道冲突，每项须用不同的轴。',
  throttle: '请先收低油门。若方向相反，请勾选油门反向。'
};
function learningPrompt({ k, index }, prompt) {
  const label = k + 1 + ' / 4　' + labels[k] + '　';
  switch (prompt) {
    case 'unstable':
      return '等待稳定的摇杆数据。';
    case 'baseline':
      return '请保持油门最低，其他杆回中。正在测量零点…';
    case 'conflict':
      return label + '多个轴同时变化，请只动一个杆。';
    case 'duplicate':
      return label + '这根轴已经用过。请先回到原位。';
    case 'positive':
      return label + positive[k] + '到最大位置，短暂停留。';
    case 'negative':
      return label + '已识别轴 ' + (index + 1) + '。请' + negative[k] + '到底，短暂停留。';
    case 'release':
      return label + (k === 3 ? '请将油门拉回最低。' : '请松杆回中。');
    default:
      return '';
  }
}

export function createRadio() {
  let panel = null,
    frame = 0,
    ui = null,
    signature = '',
    profile = null,
    draft = null,
    guide = null;
  let preferred = '',
    slot = -1,
    active = '',
    latched = false,
    reason = '',
    devices = [],
    pad = null;
  let rendered = '',
    message = '',
    stored = true,
    lastStamp = -Infinity,
    confirming = 0;
  const memory = new Map();
  try {
    preferred = localStorage.getItem(prefix + 'selected') || '';
  } catch {
    stored = false;
  }
  function load(key, count) {
    let c = memory.get(key);
    if (!c)
      try {
        c = JSON.parse(localStorage.getItem(prefix + key));
      } catch {}
    return resolveProfile(key, count, c);
  }
  function scan() {
    reason = '';
    try {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
        reason = '此页面无法读取游戏控制器，请在支持 Gamepad 的浏览器中打开。';
        return [];
      }
      return Array.from(navigator.getGamepads() || []).filter(
        (p) => p && p.connected !== false && p.axes
      );
    } catch {
      reason = '浏览器未允许访问游戏控制器。请在独立页面中打开游戏。';
      return [];
    }
  }
  function attach(p, force = false) {
    const next = p ? identity(p) : '';
    pad = p;
    if (!force && next === active && (!p || slot === p.index)) return;
    active = next;
    latched = false;
    guide = null;
    confirming = 0;
    message = '';
    rendered = '';
    signature = '';
    profile = p ? load(next, p.axes.length) : null;
    draft = profile ? copy(profile) : preset(p?.mapping === 'standard' ? 'pad' : 'AETR');
    if (p) {
      slot = p.index;
      preferred = next;
    }
  }
  function poll() {
    devices = scan();
    attach(chooseDevice(devices, preferred, slot, !!panel));
    if (panel) {
      const now = performance.now();
      if (now - lastStamp >= 24 || !signature) {
        lastStamp = now;
        display(pad ? normalizeAxes(pad.axes) : [], now);
      }
      return zero(pad);
    }
    const result = sampleControls(pad, profile, latched);
    latched = result.ready;
    return result;
  }
  function close() {
    if (!panel) return;
    cancelAnimationFrame(frame);
    panel.remove();
    panel = null;
    ui = null;
    guide = null;
    signature = '';
    rendered = '';
    latched = false;
    message = '';
  }
  function open() {
    if (panel) return;
    attach(null, true);
    lastStamp = -Infinity;
    panel = document.createElement('div');
    panel.id = 'fpvRadio';
    confirming = 0;
    panel.innerHTML = markup;
    document.body.appendChild(panel);
    const q = (s) => panel.querySelector(s);
    ui = {
      pick: q('.rx-device'),
      link: q('.rx-link'),
      raw: q('.rx-inputs'),
      state: q('.rx-state'),
      prompt: q('.rx-prompt'),
      learn: q('.rx-learn'),
      save: q('.rx-save'),
      preset: q('.rx-preset'),
      dead: q('.rx-dead'),
      value: q('.rx-value'),
      note: q('.rx-note'),
      rows: Array.from(panel.querySelectorAll('.rx-row'), (r) => ({
        r,
        select: r.querySelector('select'),
        flip: r.querySelector('input'),
        meter: r.querySelector('i'),
        out: r.querySelector('output')
      })),
      meters: []
    };
    q('.rx-close').onclick = close;
    q('.rx-cancel').onclick = close;
    panel.addEventListener('input', () => {
      confirming = 0;
    });
    ui.pick.onchange = () => {
      const p = devices.find((x) => String(x.index) === ui.pick.value);
      if (p) {
        attach(p, true);
        poll();
      }
    };
    ui.preset.onchange = () => {
      if (!presets[ui.preset.value]) return;
      draft = preset(ui.preset.value, draft.dead);
      setForm();
      message = '请核对每根杆的方向和幅度后保存。';
    };
    ui.rows.forEach(({ select, flip }, i) => {
      select.onchange = () => {
        draft.axes[i] = axis((Number(select.value) + 1) * (flip.checked ? -1 : 1));
        message = '';
      };
      flip.onchange = () => {
        draft.axes[i].sign = flip.checked ? -1 : 1;
        message = '';
      };
    });
    ui.dead.oninput = () => {
      draft.dead = Number(ui.dead.value) / 100;
      set(ui.value, ui.dead.value + '%');
    };
    ui.learn.onclick = () => {
      confirming = 0;
      if (guide) {
        draft = guide.before;
        guide = null;
        message = '已取消识别，保留原设置。';
        setForm();
        return;
      }
      if (!pad) return;
      guide = beginLearning(draft);
      message = '';
      setForm();
    };
    ui.save.onclick = () => {
      const old = active,
        oldSlot = slot;
      poll();
      if (!pad || active !== old || oldSlot !== slot || guide || calibrationIssue(draft, pad.axes))
        return;
      profile = copy(draft);
      memory.set(active, profile);
      try {
        localStorage.setItem(prefix + active, JSON.stringify(profile));
        localStorage.setItem(prefix + 'selected', active);
      } catch {
        stored = false;
      }
      close();
    };
    function tick() {
      if (panel) {
        poll();
        frame = requestAnimationFrame(tick);
      }
    }
    tick();
  }
  function setForm() {
    ui.preset.value = '';
    ui.preset.disabled = !!guide || !pad || pad.axes.length < 4;
    ui.dead.value = Math.round(draft.dead * 100);
    set(ui.value, ui.dead.value + '%');
    ui.rows.forEach(({ select, flip }, i) => {
      select.value = String(draft.axes[i].index);
      flip.checked = draft.axes[i].sign < 0;
      select.disabled = flip.disabled = !!guide || !pad;
    });
    set(ui.learn, guide ? '取消识别' : directSetup ? '识别并自动保存' : '开始识别');
  }
  function buildRows(n) {
    ui.raw.replaceChildren();
    ui.meters = [];
    ui.rows.forEach(({ select }) => select.replaceChildren());
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.innerHTML =
        '<span>轴 ' + (i + 1) + '</span><div class="rx-track"><i></i></div><output></output>';
      ui.raw.appendChild(el);
      ui.meters.push({ meter: el.querySelector('i'), out: el.querySelector('output') });
      for (const { select } of ui.rows) select.add(new Option('轴 ' + (i + 1), String(i)));
    }
    setForm();
  }
  function display(raw, now) {
    const n = raw.length;
    const sig = JSON.stringify(devices.map((d) => [d.index, identity(d)]));
    if (signature !== sig) {
      signature = sig;
      ui.pick.replaceChildren();
      if (!pad) ui.pick.add(new Option(devices.length ? '选择其他设备' : '等待连接', ''));
      for (const d of devices)
        ui.pick.add(new Option(d.index + 1 + ' · ' + (d.id || 'USB Joystick'), String(d.index)));
      ui.pick.value = pad ? String(pad.index) : '';
      ui.pick.disabled = !devices.length;
    }
    if (rendered !== (active || '-')) {
      rendered = active || '-';
      buildRows(n);
    }
    const enough = n >= 4;
    set(ui.link, pad ? n + ' 轴 · ' + (pad.buttons?.length ?? 0) + ' 键' : '未连接');
    ui.link.classList.toggle('is-live', !!pad);
    set(
      ui.state,
      reason ||
        (!pad
          ? devices.length
            ? '原设备已断开，可重新连接或手动选择其他设备。'
            : '等待 USB 摇杆。Pocket 请接顶部 USB-C 数据口，选择 USB Joystick。点击本页后拨动摇杆。'
          : !enough
            ? '设备输出不足四个模拟轴，请检查 USB 模式或更换输入设备。'
            : '将油门拉到最低，其余三杆回中，再开始识别。也可直接在下方手选通道。')
    );
    ui.learn.disabled = !enough;
    ui.dead.disabled = !enough;
    ui.raw.hidden = !n;
    ui.prompt.hidden = !guide;
    if (guide) {
      const k = guide.k;
      const next = learn(guide, raw, draft, now);
      guide = next.guide;
      draft = next.profile;
      const text = learningPrompt(guide, next.prompt);
      if (guide.k === 4) {
        guide = null;
        message = '四根轴已校准。核对输出方向后保存。';
        ui.prompt.hidden = true;
        if (directSetup) confirming = now;
      }
      if (!guide || guide.k !== k) setForm();
      set(ui.prompt, text);
    }
    const output = read(raw, draft);
    ui.meters.forEach(({ meter, out }, i) => {
      const v = raw[i];
      bar(meter, v || 0, false);
      set(out, Number.isFinite(v) ? (v > 0 ? '+' : '') + v.toFixed(2) : '—');
    });
    ui.rows.forEach(({ r, meter, out }, i) => {
      const v = output[i];
      bar(meter, v, i === 3);
      set(out, !Number.isFinite(raw[draft.axes[i].index]) ? '—' : Math.round(100 * v) + '%');
      r.classList.toggle(
        'is-bad',
        !guide && enough && draft.axes.some((a, j) => i !== j && a.index === draft.axes[i].index)
      );
      r.classList.toggle('is-learning', guide?.k === i);
    });
    const error = !enough || guide ? '' : errors[calibrationIssue(draft, raw, output)] || '';
    ui.save.disabled = !enough || !!guide || !!error;
    if (confirming) {
      if (ui.save.disabled || output.slice(0, 3).some((t) => Math.abs(t) > 0.05)) {
        confirming = now;
        message = '请保持油门最低，其他杆回中，稳定后自动保存。';
      } else {
        message = '四轴回中检查通过，即将保存。';
        if (now - confirming > 900) {
          confirming = 0;
          queueMicrotask(() => {
            if (panel && ui) ui.save.click();
          });
        }
      }
    }
    ui.note.classList.toggle('is-error', !!error);
    set(
      ui.note,
      error ||
        (guide
          ? '识别时请勿拨动其他开关。'
          : !enough
            ? '仍可用键盘飞行。'
            : message ||
              (!stored
                ? '当前浏览器仅在本次游戏中保留设置。'
                : profile
                  ? '已载入摇杆配置。请检查四轴方向。'
                  : '保存后即可使用遥控器。'))
    );
  }
  return {
    poll,
    open,
    close,
    get device() {
      return pad;
    },
    get identity() {
      return active;
    },
    get calibration() {
      return profile;
    },
    get configuring() {
      return !!panel;
    }
  };
}

function bar(el, v, throttle) {
  el.style.left = (throttle ? 0 : 50 + Math.min(0, v) * 50) + '%';
  el.style.width = Math.abs(v) * (throttle ? 100 : 50) + '%';
}

const markup = `
<style>
#fpvRadio{position:fixed;inset:0;z-index:150;display:grid;place-items:center;padding:clamp(8px,3vw,28px);background:#0914119c;color:#f3e6c9;color-scheme:dark;font:14px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;overscroll-behavior:contain;touch-action:auto;pointer-events:auto}
#fpvRadio *{box-sizing:border-box}
#fpvRadio{grid-template:minmax(0,1fr)/minmax(0,1fr)}
#fpvRadio [hidden]{display:none!important}
#fpvRadio .rx-panel{width:min(680px,100%);max-height:100%;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden;border:1px solid #e5dbba47;border-radius:18px;background:#14221dfc;box-shadow:0 22px 70px #0008}
#fpvRadio .rx-top,#fpvRadio .rx-actions,#fpvRadio .rx-foot,#fpvRadio .rx-pair,#fpvRadio .rx-group{display:flex;align-items:center;gap:10px}
#fpvRadio .rx-top,#fpvRadio .rx-foot{padding:15px 22px;flex-shrink:0}
#fpvRadio .rx-top{border-bottom:1px solid #f3e6c924}
#fpvRadio .rx-group{min-width:0;justify-content:space-between;margin:16px 0 8px}
#fpvRadio .rx-top strong{font-size:19px;letter-spacing:.09em}
#fpvRadio .rx-link{border-radius:22px;background:#3d4135;color:#e8d8b8;padding:3px 10px;font-size:12px}
#fpvRadio .rx-link.is-live{background:#264535;color:#b9e8ba}
#fpvRadio .rx-scroll{overflow:auto;overscroll-behavior:contain;padding:16px 22px 18px;scrollbar-width:thin;scrollbar-color:#617263 #192e26}
#fpvRadio .rx-foot{border-top:1px solid #f3e6c924;justify-content:space-between}
#fpvRadio button,#fpvRadio select{appearance:auto;min-height:34px;min-width:0;margin:0;border:1px solid #e5dbba42;border-radius:7px;padding:6px 10px;background:#24382f;color:inherit;font:inherit;cursor:pointer;white-space:nowrap}
#fpvRadio select{max-width:100%;text-overflow:ellipsis;font-size:13px}
#fpvRadio .rx-device{flex:1;width:0}
#fpvRadio .rx-pair>label{white-space:nowrap}
#fpvRadio button:hover{background:#385247}
#fpvRadio button:focus-visible,#fpvRadio select:focus-visible,#fpvRadio input:focus-visible{outline:2px solid #f3e6c9;outline-offset:2px}
#fpvRadio button:disabled,#fpvRadio select:disabled,#fpvRadio input:disabled{opacity:.46;cursor:default}
#fpvRadio .rx-close{margin-left:auto;border:0;border-radius:50%;font-size:21px;line-height:1;width:34px;height:34px;padding:0}
#fpvRadio .rx-save{background:#f3e6c9;color:#14221d;font-weight:600;padding:8px 16px}
#fpvRadio .rx-save:hover{background:#fff3d7}
#fpvRadio .rx-state,#fpvRadio .rx-note{font-size:13px;color:#c9cdbb}
#fpvRadio .rx-state{margin-top:8px}
#fpvRadio .rx-error,#fpvRadio .is-error,#fpvRadio .rx-row.is-bad{color:#ffb495}
#fpvRadio .rx-prompt{margin:8px 0;padding:11px 12px;border-radius:7px;background:#e2b46b22;color:#ffe1a5;line-height:1.7}
#fpvRadio .rx-inputs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 26px;border-radius:8px;background:#0f1a16;padding:12px}
#fpvRadio .rx-inputs>div{display:grid;grid-template-columns:38px minmax(32px,1fr) 46px;align-items:center;color:#c4cdbc;font-size:12px}
#fpvRadio .rx-track{position:relative;height:8px;background:#364941;border-radius:3px;overflow:hidden;min-width:20px}
#fpvRadio .rx-track:after{content:"";position:absolute;left:50%;top:0;bottom:0;width:1px;background:#fbf5e37a}
#fpvRadio .rx-track i{position:absolute;display:block;top:0;height:100%;left:50%;width:0;background:#9fceb1}
#fpvRadio output{text-align:right;color:#edebd4;font:13px/1.5 Consolas,monospace;font-variant-numeric:tabular-nums}
#fpvRadio .rx-row{display:grid;grid-template-columns:114px minmax(72px,104px) 70px minmax(40px,1fr) 48px;align-items:center;gap:11px;padding:6px 0;border-top:1px solid #f3e6c915}
#fpvRadio .rx-row label{font-size:13px;display:flex;align-items:center;gap:5px;white-space:nowrap}
#fpvRadio .rx-row label input{width:16px;height:16px;margin:0}
#fpvRadio input{accent-color:#eed092}
#fpvRadio .rx-row small{font-size:12px;color:#a8baaa;margin-left:10px}
#fpvRadio .rx-row.is-learning{color:#ffce86}
#fpvRadio .rx-row.is-bad select{border-color:#ffb495}
#fpvRadio .rx-row .rx-track{height:10px}
#fpvRadio .rx-row .rx-track i{background:#f0cf96}
#fpvRadio .rx-row output{font-size:15px;color:#ffdfae}
#fpvRadio .rx-trim{margin-top:12px;border-top:1px solid #f3e6c924;padding-top:10px}
#fpvRadio .rx-dead{min-width:48px;flex:1;margin:0}
#fpvRadio .rx-value{min-width:36px}
@media(max-width:540px){
#fpvRadio{grid-template-columns:minmax(0,1fr);font-size:13px}
#fpvRadio .rx-top,#fpvRadio .rx-foot{padding:10px 14px}
#fpvRadio .rx-scroll{padding:12px 14px}
#fpvRadio .rx-row{grid-template-columns:78px minmax(70px,1fr) 60px 46px;gap:6px}
#fpvRadio .rx-row small{margin-left:5px;font-size:11px}
#fpvRadio .rx-row .rx-track{grid-row:2;grid-column:1/-1}
#fpvRadio .rx-inputs{grid-template-columns:minmax(0,1fr)}
#fpvRadio .rx-foot{flex-wrap:wrap;gap:6px}
#fpvRadio .rx-actions{margin-left:auto}
#fpvRadio .rx-top strong{font-size:16px}
#fpvRadio .rx-presets{flex-wrap:wrap}
#fpvRadio button,#fpvRadio select{padding:5px 7px}
}
</style>
<div class="rx-panel" role="dialog" aria-labelledby="rx-title" aria-modal="true">
  <div class="rx-top"><strong id="rx-title">遥控器校准</strong><span class="rx-link"></span><button type="button" aria-label="关闭遥控器校准" class="rx-close">×</button></div>
  <div class="rx-scroll">
    <div class="rx-pair"><label for="rx-device">输入设备</label><select id="rx-device" class="rx-device"></select></div>
    <div class="rx-state"></div>
    <div class="rx-group"><strong>原始轴输入</strong><button type="button" class="rx-learn">开始识别</button></div>
    <div class="rx-prompt" role="status" hidden></div>
    <div class="rx-inputs"></div>
    <div class="rx-group rx-presets"><strong>通道与输出</strong>
      <select class="rx-preset" aria-label="通道预设"><option value="">选择预设</option><option value="AETR">AETR</option><option value="TAER">TAER</option><option value="pad">双摇杆手柄</option></select>
    </div>
    <div>
      ${labels
        .map(
          (name, i) => `<div class="rx-row">
        <span>${name}<small>${positive[i]}</small></span>
        <select aria-label="${name}输入轴"></select>
        <label><input type="checkbox" aria-label="${name}反向">反向</label>
        <div class="rx-track"><i></i></div><output aria-label="${name}输出">—</output>
      </div>`
        )
        .join('')}
    </div>
    <div class="rx-pair rx-trim"><label for="rx-dead">中位死区</label><input id="rx-dead" type="range" min="0" max="12" step="1" class="rx-dead"><output class="rx-value">3%</output></div>
  </div>
  <div class="rx-foot"><div class="rx-note" role="status"></div><div class="rx-actions"><button type="button" class="rx-cancel">取消</button><button type="button" class="rx-save">保存并返回</button></div></div>
</div>`;
