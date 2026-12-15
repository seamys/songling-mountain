// Keep the controls mounted while learning. Only the input monitors change every frame.
export function createBindingView(handlers) {
  const dialog = document.createElement('dialog');
  dialog.id = 'radio-bindings';
  dialog.setAttribute('aria-labelledby', 'bind-title');
  dialog.innerHTML = `
    <div class="bind-head">
      <div><small>FPV &nbsp;/&nbsp; RADIO</small><h2 id="bind-title">遥控器按键</h2></div>
      <div id="bind-device"></div>
      <button id="bind-close" aria-label="关闭按键设置" autofocus>×</button>
    </div>
    <div class="bind-monitor" hidden>
      <div class="bind-aux" aria-label="辅助通道"></div>
      <div class="bind-keys"><span>按钮</span><div></div></div>
    </div>
    <div id="bind-message" role="status"></div>
    <div class="bind-scroll"></div>
    <div class="bind-foot">
      <button id="bind-reset">恢复默认</button>
      <button id="bind-clear">清空</button>
      <button id="bind-cancel">取消</button>
      <button id="bind-save">保存按键</button>
    </div>`;
  document.body.append(dialog);
  const find = (s) => dialog.querySelector(s);
  const scroll = find('.bind-scroll');
  const device = find('#bind-device');
  const notice = find('#bind-message');
  const monitors = [];
  const rows = [];
  let layout;

  function build(inputs, actions) {
    const axes = find('.bind-aux');
    const keys = find('.bind-keys > div');
    axes.replaceChildren();
    keys.replaceChildren();
    monitors.length = 0;
    for (const { id, label } of inputs) {
      const button = /^b\d+$/.test(id);
      const node = document.createElement('span');
      node.title = label;
      node.dataset.input = id;
      node.textContent = label;
      if (button) {
        const name = label.split('·');
        node.classList.toggle('bind-wide', name.length > 1);
        node.textContent = (name.length > 1 ? name[0].trim() + ' · ' : '') + (Number(id.slice(1)) + 1);
        node.setAttribute('aria-label', label);
        keys.append(node);
      } else {
        node.append(document.createElement('b'));
        axes.append(node);
      }
      monitors.push({ id, button, node });
    }
    axes.hidden = !axes.childElementCount;
    keys.parentNode.hidden = !keys.childElementCount;
    keys.classList.toggle('has-wide', !!keys.querySelector('.bind-wide'));
    find('.bind-monitor').hidden = !inputs.length;
    const position = scroll.scrollTop;
    rows.length = 0;
    scroll.replaceChildren();
    let group;
    for (const action of actions) {
      if (action.group !== group) {
        group = action.group;
        const title = document.createElement('h3');
        title.textContent = group;
        scroll.append(title);
      }
      const { id, label, follow } = action;
      const row = document.createElement('div');
      row.className = 'bind-row';
      row.dataset.action = id;
      row.innerHTML = `
        <div class="bind-action"><span></span><small></small></div>
        <select></select>
        <button>学习</button>
        <label><input type="checkbox">反向</label>
        <label><input type="checkbox">跟随</label>`;
      row.querySelector('span').textContent = label;
      row.querySelector('small').textContent = follow || '';
      const source = row.querySelector('select');
      source.dataset.source = id;
      source.setAttribute('aria-label', label + '的输入');
      source.add(new Option('未绑定', ''));
      for (const input of inputs) source.add(new Option(input.label, input.id));
      source.onchange = () => handlers.change(id, { source: source.value });
      const learn = row.querySelector('button');
      learn.dataset.learn = id;
      learn.setAttribute('aria-label', '学习' + label);
      learn.onclick = () => handlers.learn(id);
      const [reverse, track] = row.querySelectorAll('input');
      reverse.dataset.reverse = track.dataset.follow = id;
      reverse.setAttribute('aria-label', label + '反向');
      reverse.onchange = () => handlers.change(id, { reverse: reverse.checked });
      track.parentNode.hidden = !follow;
      track.setAttribute('aria-label', label + '跟随');
      track.onchange = () => handlers.change(id, { follow: track.checked });
      rows.push({ id, row, source, reverse, track, learn });
      scroll.append(row);
    }
    scroll.scrollTop = position;
  }

  function render({ name, ready, inputs, actions, map, learning, message }) {
    const next = JSON.stringify([inputs, actions]);
    if (layout !== next) {
      build(inputs, actions);
      layout = next;
    }
    device.classList.toggle('is-ready', ready);
    device.textContent = name || '未连接';
    device.title = device.textContent;
    notice.classList.toggle('is-learning', !!learning);
    notice.textContent =
      message ||
      (ready
        ? '点「学习」后按键或拨动开关。勾选「跟随」让设置随开关位置变化。'
        : name
          ? '请收低油门并完成摇杆校准，再设置按键。'
          : '连接 USB 摇杆后，在本页拨动开关以识别设备。');
    const locked = !ready || !!learning;
    find('#bind-save').disabled = find('#bind-reset').disabled = find('#bind-clear').disabled = locked;
    for (const item of rows) {
      const { id, row, source, reverse, track, learn } = item;
      const binding = map?.[id];
      item.binding = binding;
      const listening = learning === id;
      row.classList.toggle('is-learning', listening);
      source.value = binding?.source || '';
      source.disabled = locked;
      reverse.checked = !!binding?.reverse;
      track.checked = !!binding?.follow;
      reverse.disabled = track.disabled = locked || !source.value;
      learn.textContent = listening ? '停止' : '学习';
      learn.setAttribute('aria-pressed', String(listening));
      learn.disabled = !ready || (!!learning && !listening);
    }
  }

  function live(values) {
    for (const item of monitors) {
      const { id, button, node } = item;
      const value = values[id];
      const level = Number.isFinite(value) ? Math.round(value * 100) : null;
      if (item.last === level) continue;
      item.last = level;
      node.classList.toggle('is-on', level > 50);
      if (!button)
        node.lastChild.textContent = level === null ? '—' : (level > 0 ? '+' : '') + level + '%';
    }
    for (const item of rows) {
      const { binding } = item;
      const active = !!binding && values[binding.source] * (binding.reverse ? -1 : 1) > 0.5;
      if (active === item.active) continue;
      item.active = active;
      item.row.classList.toggle('is-on', active);
    }
  }

  find('#bind-reset').onclick = () => handlers.reset();
  find('#bind-clear').onclick = () => handlers.clear();
  find('#bind-save').onclick = () => handlers.finish(true);
  find('#bind-cancel').onclick = find('#bind-close').onclick = () => handlers.finish(false);
  dialog.oncancel = (e) => {
    e.preventDefault();
    handlers.finish(false);
  };
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key.toLowerCase() === 'k' && !e.repeat) {
      e.preventDefault();
      handlers.finish(false);
    }
  };
  return {
    get active() {
      return dialog.open;
    },
    open() {
      dialog.showModal();
      scroll.scrollTop = 0;
    },
    close: () => dialog.close(),
    render,
    live
  };
}
