// Only completed simulation events count. Input presses, quick travel, and
// camera motion never award a stamp or advance a driving objective.
export const chapters = ['熟悉山居', '驶上山路', '第一次飞行'];
export const steps = [
  ['在炉边坐下', 'fire', 0],
  ['从沙发起身', 'fire', 0],
  ['打开入户门', 'porch', 0],
  ['走进玄关', 'porch', 0],
  ['坐进驾驶席', 'car', 1],
  ['向前行驶 2 米', 'car', 1],
  ['停车并下车', 'car', 1],
  ['穿过第一道赛门', null, 2]
];
export const stamps = [
  ['fire', '炉边小憩', '在壁炉客厅的沙发坐下。', 'fire', '前往客厅'],
  ['door', '回家的路', '在门廊打开入户门。', 'porch', '前往门廊'],
  ['studio', '山间工位', '坐上工作台旁的木椅。', 'office', '前往工作室'],
  ['rest', '山居一夜', '到主卧的床边躺下休息。', 'bed', '前往床边'],
  ['drive', '林间车辙', '在车道上起步，实际行驶至少 2 米。', 'car', '前往车旁'],
  ['photo', '定格山谷', '进入取景模式，选好构图并保存一张照片。', 'photo', '打开取景'],
  ['gate', '初次穿门', '在任一计时赛中穿过一道亮起的赛门。', 'flight', '进入镜湖'],
  ['finish', '飞越终点', '按顺序通过任一赛道的全部赛门。', 'flight', '选择赛道']
];
const storageKey = 'songling.journey.v1';
export function createJourney({
  read = () => localStorage.getItem(storageKey),
  write = (value) => localStorage.setItem(storageKey, value),
  onChange = () => {}
} = {}) {
  let data;
  try {
    data = JSON.parse(read());
  } catch {
    /* Storage may be disabled or contain an incomplete save. */
  }
  let step = Number.isInteger(data?.step) && data.step >= 0 && data.step <= steps.length ? data.step : 0;
  const journal = new Set(
    stamps.map((s) => s[0]).filter((id) => Array.isArray(data?.journal) && data.journal.includes(id))
  );
  let active = false,
    distance = 0,
    persistent = true;
  function change(stamp = '', advanced = false) {
    try {
      write(JSON.stringify({ step, journal: [...journal] }));
    } catch {
      persistent = false;
    }
    onChange({ stamp, advanced, completed: advanced && step === steps.length });
  }
  function event(kind) {
    const stamp = !journal.has(kind) && stamps.some((s) => s[0] === kind) ? kind : '';
    if (stamp) journal.add(stamp);
    const advanced =
      active && kind === ['fire', 'rise', 'door', 'inside', 'board', 'drive', 'exit', 'gate'][step];
    if (advanced) {
      step++;
      if (step === steps.length) active = false;
    }
    if (stamp || advanced) change(stamp, advanced);
  }
  return {
    get step() {
      return step;
    },
    get active() {
      return active;
    },
    get done() {
      return step === steps.length;
    },
    get persistent() {
      return persistent;
    },
    get distance() {
      return distance;
    },
    get goal() {
      return active ? steps[step][1] : null;
    },
    get journal() {
      return journal;
    },
    start() {
      if (step === steps.length) step = 0;
      active = true;
      distance = 0;
      change();
      return steps[step][1] ?? 'flight';
    },
    stop() {
      active = false;
    },
    event,
    seated(name) {
      const id = { 炉边沙发: 'fire', 工作台木椅: 'studio', 床: 'rest' }[name];
      if (id) event(id);
    },
    board() {
      distance = 0;
      event('board');
    },
    drive(meters) {
      if (distance >= 2 || !Number.isFinite(meters) || meters <= 0) return;
      distance += meters;
      if (distance >= 2) event('drive');
    }
  };
}
