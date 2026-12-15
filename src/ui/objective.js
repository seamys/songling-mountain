import { steps, chapters } from '../player/journey.js';
const $ = (id) => document.getElementById(id);
const write = (id, s) => {
  if ($(id).textContent !== s) $(id).textContent = s;
};
export function objective(journey, openMap, fly, stop) {
  const el = $('objective'),
    button = $('objective-go'),
    touch = matchMedia('(pointer: coarse)');
  let lastStep = -1,
    lastMessage = '';
  $('hide-journey').onclick = stop;
  button.onclick = () => (journey.goal ? openMap() : fly());
  return function update(mode, choice, seat, driving, entry, player) {
    if (el.hidden === journey.active) el.hidden = !journey.active;
    if (el.hidden) return;
    const step = journey.step,
      coarse = touch.matches;
    if (step !== lastStep) {
      lastStep = step;
      const [title, , chapter] = steps[step];
      write('chapter', `${chapters[chapter]} · ${step + 1} / ${steps.length}`);
      write('objective-name', title);
      $('obj-bars').innerHTML = steps
        .map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`)
        .join('');
    }
    const key = coarse ? '轻点' : '按 E ',
      mapLabel = coarse ? '打开地图' : '打开地图 M';
    let message,
      link = '';
    const travelling = !['walk', 'rest', 'drive'].includes(mode);
    if (travelling)
      message =
        mode === 'boarding'
          ? '等车门关好再起步。'
          : mode === 'alight'
            ? '正在离开驾驶席。'
            : '动作进行中，稍等片刻。';
    else if (step <= 1) {
      if (mode === 'rest' && seat?.[0] === '炉边沙发') message = key + '起身，准备去门廊。';
      else if (choice?.seat?.[0] === '炉边沙发') message = key + '坐下，拖动画面环顾房间。';
      else {
        message = '在地图上选择「壁炉客厅」，回到沙发旁。';
        link = mapLabel;
      }
    } else if (step <= 3) {
      const near = choice?.door === entry;
      if (
        mode !== 'walk' ||
        (!near && (step === 2 || Math.hypot(player.x - entry.x, player.z - entry.z) > 2.2))
      ) {
        message = '在地图上选择标金的「门廊」。';
        link = mapLabel;
      } else if (!entry.open) {
        if (near) message = key + '打开面前的入户门。';
        else {
          message = '回到门廊，重新打开入户门。';
          link = mapLabel;
        }
      } else if (entry.t < 0.94) message = '等门完全滑开。';
      else {
        message = coarse ? '向上推左侧摇杆，穿过门口。' : '按住 W 穿过门口，走进玄关。';
        link = mapLabel;
      }
    } else if (step < 7) {
      if (mode === 'drive') {
        if (step < 6)
          message = coarse ? '轻推左摇杆向前，起步后松手。' : '按住 W 约 1 秒，车辆起步后松开。';
        else if (Math.abs(driving.speed) > 0.56)
          message = coarse ? '松开摇杆，按住刹车。' : '松开 W，按住空格刹车。';
        else message = key + '下车。车门被挡时可在菜单复位。';
      } else if (choice?.type === 'car') message = key + '上车，等车门关好。';
      else {
        message = '在地图上选择「越野车旁」。';
        link = mapLabel;
      }
    } else {
      message = '进入镜湖，跟随起飞提示穿过发光赛门。';
      link = coarse ? '进入镜湖' : '进入镜湖 G';
    }
    // Preserve the saved step while explaining prerequisites after detours.
    if (!travelling && step === 1 && seat?.[0] !== '炉边沙发' && choice?.seat?.[0] === '炉边沙发')
      message = key + '先回到沙发上，再起身。';
    if (lastMessage !== message) {
      lastMessage = message;
      write('objective-tip', message);
    }
    if (button.hidden === !!link) button.hidden = !link;
    if (link) write('objective-go', link);
  };
}
