// The mill occupies a level bench cut into the wooded south side of the valley.
// Shared coordinates keep terrain, building foundations and the flight line aligned.
export const millX = 845,
  millZ = 122,
  millY = 168;
export const millClearance = (x, z) => Math.max(Math.abs(x - millX) - 106, Math.abs(z - millZ) - 67);
export const clearedForWorks = (x, z, r = 0) =>
  millClearance(x, z) < r || (Math.abs(x + 1020) < 9 + r && z > -949 - r && z < -333 + r);

const pos = (x, h, z) => [millX + x, millY + h, millZ + z];
export const millPad = ['木场', millX - 98, millZ + 47, -2.21, 23];
export const millCourse = {
  name: '南坡 · 锯木场',
  desc: '专家 · 19 门 · 穿厂房、翻窑顶，在两座烟囱间压低机头，钻过龙门吊。',
  spawn: [...pos(-99, 5, -22), -Math.PI / 2],
  width: 6.6,
  height: 5.2,
  points: [
    [-80, 5, -22],
    [-53, 5, -22],
    [-28, 5, -22],
    [-4, 6, -22],
    [22, 7, -22],
    [49, 6, -23],
    [74, 5, -17],
    [87, 7, 2],
    [80, 13, 23],
    [62, 20, 36],
    [36, 23, 36],
    [12, 19, 34],
    [-12, 11, 34],
    [-36, 5, 34],
    [-62, 5, 34],
    [-83, 6, 28],
    [-94, 9, 7],
    [-80, 14, -12],
    [-59, 20, -22]
  ].map((p) => pos(...p))
};
