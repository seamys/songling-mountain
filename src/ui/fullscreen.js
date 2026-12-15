// Keep the entire document, including dialogs and the flight overlay, in view.
// Browser fullscreen (F11) is independent of the document Fullscreen API.
export function screenButton() {
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) return '';
  return `<button type="button" data-screen aria-label="全屏" aria-pressed="${!!document.fullscreenElement}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><path d="M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6"/></svg>
    <span>${document.fullscreenElement ? '退出全屏' : '全屏'}</span><kbd>F11</kbd></button>`;
}

export function bindFullscreen() {
  let changing = false;
  function sync() {
    const active = !!document.fullscreenElement;
    for (const b of document.querySelectorAll('[data-screen]')) {
      b.setAttribute('aria-pressed', String(active));
      b.querySelector('span').textContent = active ? '退出全屏' : '全屏';
    }
  }
  async function toggle() {
    if (changing) return;
    changing = true;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      const notice = document.createElement('div');
      notice.className = 'screen-notice';
      notice.setAttribute('role', 'status');
      notice.textContent = '浏览器未允许全屏，请尝试 F11 或在独立标签页打开游戏';
      (document.querySelector('dialog[open]') || document.body).append(notice);
      setTimeout(() => notice.remove(), 4200);
    } finally {
      changing = false;
      sync();
    }
  }
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('click', (event) => {
    if (event.target.closest?.('[data-screen]')) toggle();
  });
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'F11' || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
        return;
      if (!document.fullscreenElement) return;
      // Leave API fullscreen before attempting a browser-level toggle.
      event.preventDefault();
      if (!event.repeat) toggle();
    },
    true
  );
}
