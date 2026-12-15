import * as T from 'three';
import { sunlight, clamp } from '../world/land.js';
const v = (...p) => new T.Vector3(...p),
  dome = v(132, 417, -2150),
  village = v(-1250, -108, -970);
const zones = {
  room: [v(0, 1, 1), 11],
  interior: [v(-12, 1, 2), 19],
  home: [v(-11, 1, 1), 42],
  dome: [v(132, 424, -2150), 112],
  village: [village, 195],
  regatta: [v(-752, -146, -675), 198],
  harbor: [v(-388, -147, -626), 128],
  viaduct: [v(-1020, -129, -643), 314],
  mill: [v(845, 174, 122), 134],
  land: [v(), 195]
};
export function lighting(scene, house, renderer) {
  let shadowKey = '';
  const sun = new T.DirectionalLight(0xffe4b9, 4.63);
  const hemi = new T.HemisphereLight(0xe3edff, 0xb8935f, 1.17);
  scene.add(hemi, sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.026;
  sun.shadow.radius = 2.24;
  const ambient = new T.PointLight(0xffe8bd, 1.51, 4.5);
  ambient.position.set(-1.48, 2.09, -0.41);
  scene.add(ambient);
  for (const [x, y, z, power] of [
    [-22.7, 2.47, -0.71, 13],
    [-9.96, 2.94, -0.4, 19],
    [-11.7, 2.6, 4.6, 14]
  ]) {
    const lamp = new T.PointLight(0xffab58, power, 5.46);
    lamp.position.set(x, y, z);
    house.add(lamp);
  }
  const interiorSpill = new T.Group();
  scene.add(interiorSpill);
  for (const [x, y, z, x1, y1, z1, p, angle] of [
    [1.01, 3.46, -2.01, -1.62, 0.774, 1.8, 127, 0.205],
    [2.24, 3.24, -1.7, 0.975, 1.64, 0.247, 86, 0.212],
    [0.73, 2.61, -1.48, -0.23, 0.72, 0.626, 32, 0.126],
    [1.81, 2.372, -0.52, 0.32, 0, 3.6, 43, 0.241],
    [2.07, 2.852, -1.02, -1.65, 1.7, 0.26, 41, 0.38]
  ]) {
    const light = new T.SpotLight(0xffce83, p, 8, angle, 0.694, 2);
    light.position.set(x, y, z);
    light.target.position.set(x1, y1, z1);
    interiorSpill.add(light, light.target);
  }
  const pools = [
    [-9.68, 1.34, 0.34, 3.1, 0xffae5c],
    [-13.49, 0.73, -1.32, 2.55, 0xff7a31],
    [-11.68, 2.91, -0.79, 10.4, 0xffd9a5],
    [-6.49, 1.707, -1.01, 4.35, 0xffc573],
    [-11.51, 2.08, 3.57, 9, 0xffd392],
    [-11.48, 1.62, 5.52, 3.45, 0xffddba],
    [-25.12, 2.13, 8.36, 3.82, 0xffbc73],
    [-22.09, 2.153, 8.36, 3.87, 0xffc782],
    [-24.87, 3.12, 6.47, 6.91, 0xffd6aa],
    [-21.65, 3.05, 10.35, 8.26, 0xffdfc5],
    [-4.96, 2.242, 6.95, 5.7, 0xffcf8c],
    [-4.96, 2.14, 9.217, 5.53, 0xffc27f],
    [-20.28, 2.46, 5.635, 4.28, 0xffca8a],
    [-0.25, 2.55, 8.89, 5.3, 0xffd3a4],
    [-17, 2.54, 1.38, 7, 0xffc790]
  ];
  const localLights = Array.from({ length: 4 }, () => {
    const l = new T.PointLight(0xffc18b, 0, 5.58);
    scene.add(l);
    return l;
  });
  const options = pools.slice();
  let prevX = Infinity,
    prevZ = Infinity;
  function homeLight(p) {
    if (Math.abs(p.x - prevX) + Math.abs(p.z - prevZ) < 0.08) return;
    prevX = p.x;
    prevZ = p.z;
    const d = (q) => (q[0] - p.x) ** 2 + (q[2] - p.z) ** 2;
    options.sort((a, b) => d(a) - d(b));
    localLights.forEach((l, i) => {
      const q = options[i];
      l.position.set(...q.slice(0, 3));
      l.color.setHex(q[4]);
      l.intensity = q[3] * (1 - clamp((Math.sqrt(d(q)) - 2) / 5));
    });
  }

  function update(p, far, showVilla, inside, hasStudio) {
    ambient.visible = showVilla;
    interiorSpill.visible = inside;
    const indoors = p.x > -26.453 && p.x < 2.37 && p.z > -3.04 && p.z < 12 && p.y < 4.48;
    homeLight(p);
    renderer.toneMappingExposure = inside ? 1.312 : indoors ? 1.366 : 1.18;
    hemi.intensity = inside ? 1.39 : indoors ? 1.47 : 1.248;
    const tag = far
      ? 'all'
      : inside
        ? 'room'
        : indoors
          ? 'interior'
          : p.length() < 90
            ? 'home'
            : p.distanceTo(dome) < 520
              ? 'dome'
              : p.distanceTo(zones.mill[0]) < 345
                ? 'mill'
                : p.distanceTo(zones.harbor[0]) < 310
                  ? 'harbor'
                  : Math.abs(p.x + 1020) < 100 && Math.abs(p.z + 643) < 365 && p.y < 180
                    ? 'viaduct'
                    : p.distanceTo(zones.regatta[0]) < 256
                      ? 'regatta'
                      : p.distanceTo(village) < 480
                        ? 'village'
                        : 'land';
    if (shadowKey !== tag + hasStudio) {
      const [t, r] = zones[tag] ?? zones.land;
      sun.target.position.copy(t);
      sun.position.copy(t).addScaledVector(sunlight, r * 2.6);
      Object.assign(sun.shadow.camera, { left: -r, right: r, bottom: -r, top: r, far: r * 6, near: 1 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = tag === 'room' ? 0.0029 : tag === 'interior' ? 0.0065 : 0.028;
      sun.castShadow = !['all', 'land'].includes(tag);
      renderer.shadowMap.needsUpdate = true;
      shadowKey = tag + hasStudio;
    }
  }
  return { sun, update };
}
