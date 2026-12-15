import { start } from './app.js';

const state = document.getElementById('state');
function reportFailure(error) {
  console.error(error);
  state.textContent = '游戏加载失败，请使用支持 WebGL 2 的浏览器。点击这里重新加载。';
  state.style.pointerEvents = 'auto';
  state.onclick = () => location.reload();
}
function stage(label) {
  state.textContent = label;
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

window.addEventListener(
  'error',
  (e) => {
    if (!document.body.classList.contains('play')) reportFailure(e.error ?? e.message);
  },
  { once: true }
);
start(stage).catch(reportFailure);
