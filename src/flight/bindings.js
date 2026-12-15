import { createBindingView } from './binding-view.js';
import {
  actions,
  availableInputs,
  conflicts,
  detectMovement,
  isPocket,
  pocketBindings,
  readSwitches,
  SwitchReader,
  validBindings
} from './switches.js';

// Keep each transmitter's switch assignments separate from stick calibration.
// An unplugged device cannot donate its draft or held switches to the next one.
export function createBindings({ stored, persist, finish }) {
  const reader = new SwitchReader();
  const memory = new Map();
  let slot = -1,
    key = '',
    name = '',
    inputs = [],
    map = {},
    draft = {},
    values = {},
    view,
    learning = '',
    start,
    message = '',
    pocket = false;
  const defaults = () => (pocket ? pocketBindings(inputs) : {});
  const ready = () => inputs.length > 0;
  const tip = () =>
    !name
      ? '请连接 USB 摇杆，点击页面后拨一下开关。'
      : !ready()
        ? '没有可用的辅助输入。按 J 校准四轴后再检查。'
        : pocket && JSON.stringify(draft) === JSON.stringify(defaults())
          ? 'Pocket · SA 起飞　SB 仪表　SC 图传　SD 模式　SE 设置。可重新学习。'
          : '点「学习」后拨动一个开关。勾选「跟随」让功能随档位切换。';
  function render() {
    view.render({
      name,
      ready: ready(),
      inputs,
      actions,
      map: draft,
      learning,
      message: message || tip()
    });
    view.live(values);
  }
  function resetDraft(next, notice = '') {
    learning = '';
    draft = validBindings(next, inputs);
    message = notice;
    render();
  }
  function change(id, patch) {
    const action = actions.find((a) => a.id === id);
    if (!action || !ready()) return;
    learning = '';
    const item = { reverse: false, follow: false, ...draft[id], ...patch };
    const removed = actions.filter((a) => conflicts(action, item, a, draft[a.id]));
    for (const a of removed) delete draft[a.id];
    if (item.source) draft[id] = item;
    else delete draft[id];
    const label = inputs.find((i) => i.id === item.source)?.label;
    message =
      action.label +
      (label ? ' → ' + label : ' 已解绑') +
      (removed.length
        ? '，已解除「' + removed.map((a) => a.label).join('、') + '」的重复绑定。'
        : '，保存后生效。');
    render();
  }
  function learn(id) {
    if (!ready()) return;
    learning = learning === id ? '' : id;
    start = { ...values };
    message = learning
      ? '正在学习「' + actions.find((a) => a.id === id).label + '」 · 请按一下按钮或拨到目标档位。'
      : '已停止学习。';
    render();
  }
  function close(save) {
    let notice = '';
    if (save) {
      if (!ready()) return;
      map = validBindings(draft, inputs);
      memory.set(key, map);
      notice = persist(key, JSON.stringify(map))
        ? '已保存这台遥控器的按键配置。'
        : '按键已生效，本次游戏结束后无法保留。';
    }
    learning = '';
    reader.reset();
    view.close();
    finish(notice);
  }
  function open() {
    view ??= createBindingView({
      change,
      learn,
      finish: close,
      reset: () => resetDraft(defaults(), '已载入默认分配，保存后生效。'),
      clear: () => resetDraft({}, '已清空分配，保存后生效。')
    });
    resetDraft(map);
    view.open();
  }
  let lastProfile, lastIdentity, lastButtonCount;
  function sync(radio) {
    const { device, calibration, identity } = radio;
    if (
      lastIdentity === identity &&
      lastProfile === calibration &&
      lastButtonCount === device?.buttons?.length &&
      slot === (device?.index ?? -1)
    ) {
      if (device) readSwitches(device, inputs, values);
      return;
    }
    lastIdentity = identity;
    lastProfile = calibration;
    lastButtonCount = device?.buttons?.length;
    const next = device
      ? 'bindings.v1.' +
        identity +
        '.' +
        (device.buttons?.length ?? 0) +
        '.' +
        (calibration?.axes.map((a) => a.index).join('-') ?? '')
      : '';
    if (next !== key || slot !== (device?.index ?? -1)) {
      slot = device?.index ?? -1;
      reader.reset();
      key = next;
      name = device?.id ?? '';
      inputs = availableInputs(device, calibration);
      values = {};
      pocket = isPocket(device);
      let saved = memory.get(key);
      if (!saved && key)
        try {
          saved = JSON.parse(stored(key, 'null'));
        } catch {}
      map =
        saved && typeof saved === 'object' && !Array.isArray(saved)
          ? validBindings(saved, inputs)
          : defaults();
      if (view?.active) resetDraft(map);
    }
    if (device) readSwitches(device, inputs, values);
  }
  function step(radio, enabled, menu, emit) {
    sync(radio);
    if (view?.active) {
      if (learning) {
        const move = detectMovement(start, values);
        if (move) change(learning, move);
      }
      view.live(values);
      return;
    }
    if (!enabled || !ready()) reader.reset();
    else reader.step(map, values, menu, emit);
  }
  return {
    open,
    step,
    reset: () => reader.reset(),
    get active() {
      return !!view?.active;
    },
    get menuHint() {
      if (
        map.previous?.source === 'a5' &&
        map.next?.source === 'a5' &&
        map.less?.source === 'a6' &&
        map.more?.source === 'a6' &&
        map.save?.source === 'b0' &&
        pocket
      )
        return 'SB 选项 · SC 调值 · SE 保存 · 左偏航到底保持半秒取消';
      return '';
    },
    get armHint() {
      const binding = map.arm;
      const input = inputs.find((i) => i.id === binding?.source);
      if (!input) return '按空格或点击开始解锁';
      const raw = values[input.id];
      const name = input.label.split(' · ')[0];
      const active = binding.reverse ? raw < -0.58 : raw > 0.58;
      const target = binding.reverse ? '低' : '高';
      const other = binding.reverse ? '高' : '低';
      if (input.id[0] === 'b') return (active ? '松开再按' : '按下') + name + '，或按空格解锁';
      return (
        name +
        (active ? ' 已在' + target + '档，先拨' + other + '再拨' + target : ' 拨到' + target + '档') +
        '，或按空格解锁'
      );
    },
    get summary() {
      return ['arm', 'mode', 'settings']
        .map((id) => {
          const input = inputs.find((i) => i.id === map[id]?.source);
          if (!input) return '';
          return input.label.split(' · ')[0] + ' ' + { arm: '起飞', mode: '模式', settings: '设置' }[id];
        })
        .filter(Boolean)
        .join('　');
    }
  };
}
