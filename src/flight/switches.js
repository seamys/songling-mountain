// Bind physical inputs independently of the four calibrated flight axes.
// Follow reads a switch position. Trigger fires once when entering the high range.
const flight = '飞行与赛道';
const video = '图传与镜头';
const menu = '机体设置内';
export const actions = [
  ['arm', '起飞 / 暂停', flight, '低暂停 · 高起飞'],
  ['mode', '飞行模式', flight, '低自稳 · 高 ACRO'],
  ['settings', '机体设置', flight],
  ['reset', '复位', flight],
  ['course', '切换关卡', flight],
  ['pad', '自由飞行起点', flight],
  ['osd', 'OSD 仪表', video, '低实飞 · 中导航 · 高隐藏'],
  ['video', '图传效果', video, '低清晰 · 中模拟 · 高干扰'],
  ['aspect', '画幅', video, '低宽屏 · 高 4:3'],
  ['up', '增加仰角', video],
  ['down', '减小仰角', video],
  ['previous', '上一项', menu],
  ['next', '下一项', menu],
  ['less', '减小数值', menu],
  ['more', '增大数值', menu],
  ['save', '保存设置', menu],
  ['cancel', '取消修改', menu]
].map(([id, label, group, follow = '']) => ({ id, label, group, follow, menu: group === menu }));

export const isPocket = (pad) =>
  pad?.axes.length === 8 && /radiomaster pocket joystick/i.test(pad.id) && /1209.*4f54/i.test(pad.id);
const switches = { a4: 'SA', a5: 'SB', a6: 'SC', a7: 'SD', b0: 'SE' };
export function availableInputs(pad, calibration) {
  if (!pad || !calibration) return [];
  const inputs = [];
  for (let i = 0; i < pad.axes.length; i++) {
    if (!calibration.axes.some((a) => a.index === i))
      inputs.push({ id: 'a' + i, label: '轴 ' + (i + 1) });
  }
  for (let i = 0; i < (pad.buttons?.length ?? 0); i++)
    inputs.push({ id: 'b' + i, label: '按钮 ' + (i + 1) });
  if (isPocket(pad))
    for (const input of inputs)
      if (switches[input.id]) input.label = switches[input.id] + ' · ' + input.label;
  return inputs;
}

export function readSwitches(pad, inputs, values = {}) {
  for (const { id } of inputs) {
    const index = Number(id.slice(1));
    const button = pad.buttons?.[index];
    let value;
    if (id[0] === 'a') value = pad.axes[index];
    else if (button != null) value = button.pressed || button.value >= 0.5 ? 1 : -1;
    values[id] = Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : NaN;
  }
  return values;
}

// A switch may have a second job inside the tuning dialog. Never dispatch two
// actions on the same input in a single context, including after a recalibration.
export function conflicts(action, binding, candidate, other) {
  if (
    !binding?.source ||
    binding.source !== other?.source ||
    action.menu !== candidate.menu ||
    action.id === candidate.id
  )
    return false;
  // The two extremes of a three-position AUX can be separate momentary commands.
  return (
    binding.source[0] === 'b' || binding.follow || other.follow || binding.reverse === other.reverse
  );
}
export function validBindings(map, inputs) {
  const result = {};
  for (const action of actions) {
    const b = map?.[action.id];
    if (!b || !inputs.some((i) => i.id === b.source)) continue;
    const next = {
      source: b.source,
      reverse: b.reverse === true,
      follow: !!action.follow && b.follow === true
    };
    if (!actions.some((a) => conflicts(action, next, a, result[a.id]))) result[action.id] = next;
  }
  return result;
}

export function detectMovement(start, values) {
  let result;
  for (const [source, baseline] of Object.entries(start)) {
    const delta = values[source] - baseline;
    if (!(Math.abs(delta) > 0.65)) continue;
    if (result) return null;
    result = { source, reverse: delta < 0 };
  }
  return result;
}

// Measured on the Pocket USB joystick. A user binding always has priority.
// Each control is scoped to flight or the paused aircraft setup dialog.
export function pocketBindings(inputs) {
  const assignment = (source, follow = false, reverse = false) => ({ source, follow, reverse });
  return validBindings(
    {
      arm: assignment('a4', true),
      osd: assignment('a5', true),
      video: assignment('a6', true),
      mode: assignment('a7', true),
      settings: assignment('b0'),
      previous: assignment('a5', false, true),
      next: assignment('a5'),
      less: assignment('a6', false, true),
      more: assignment('a6'),
      save: assignment('b0')
    },
    inputs
  );
}

function position(value, prior) {
  if (value > 0.58 || (prior === 1 && value > 0.38)) return 1;
  if (value < -0.58 || (prior === -1 && value < -0.38)) return -1;
  return 0;
}

// New connections, focus changes and modal transitions establish a baseline.
// Held buttons must never arm, reset, confirm or close a dialog on their own.
export class SwitchReader {
  #prior = new Map();
  #context = null;

  reset() {
    this.#prior.clear();
    this.#context = null;
  }

  step(map, values, menu, emit) {
    if (this.#context !== menu) {
      this.reset();
      this.#context = menu;
    }
    for (const action of actions) {
      const { id } = action;
      const binding = map[id];
      if (action.menu !== menu || !binding) continue;
      const raw = values[binding.source];
      if (!Number.isFinite(raw)) {
        this.#prior.delete(id);
        continue;
      }
      const old = this.#prior.get(id);
      const pos = position(binding.reverse ? -raw : raw, old);
      if (pos === old) continue;
      this.#prior.set(id, pos);
      if (binding.follow) {
        if (id === 'arm' && old === undefined) continue;
        if (pos === 0 && id !== 'video' && id !== 'osd' && id !== 'arm') continue;
        emit(id, pos);
      } else if (old !== undefined && pos === 1) emit(id, null);
    }
  }
}
