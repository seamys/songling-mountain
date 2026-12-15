import * as T from 'three';
import { loadStudioBytes } from '../core/resources.js';
import { loadModel } from './room.js';
import { finishTimber } from './finishes.js';
import { openStudy } from './cut.js';
function finishes(house, wood, stone) {
  for (const tex of [stone, wood])
    if (tex) {
      tex.flipY = false;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.needsUpdate = true;
    }
  house.traverse((o) => {
    if (!o.isMesh || !o.material.userData.substrate) return;
    if (o.material.userData.substrate === 'wood') {
      if (wood) finishTimber(o.material, wood);
      return;
    }
    if (!stone) return;
    const geo = o.geometry,
      n = geo.attributes.normal,
      p = geo.attributes.position,
      uv = [];
    for (let j = 0; j < p.count; j++) {
      const a = Math.abs(n.getX(j)),
        b = Math.abs(n.getY(j)),
        c = Math.abs(n.getZ(j));
      const x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j);
      uv.push((a > c ? z : x) * 0.543, (b > 0.6 ? (a > c ? x : z) : y) * 0.563);
    }
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const m = o.material;
    m.bumpMap = stone;
    m.bumpScale = 0.16;
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float grain=dot(texture2D(bumpMap,vBumpMapUv).rgb,vec3(.32,.48,.20));
        diffuseColor.rgb*=clamp(.646+grain*1.62,.52,1.47);`
      );
    };
    m.needsUpdate = true;
  });
}
// Exterior glass and the proxy stay usable during streaming and on a failed
// connection. Only one load may be in flight. A retry returns to this state.
export function createStudio({ scene, house, assets, request, status }) {
  const proxy = house.getObjectByName('proxy'),
    pane = house.getObjectByName('studyGlass');
  finishes(house, assets.walnut, assets.granite.clone());
  let room = null,
    loading = false,
    failed = false;
  async function enter() {
    if (room || loading || failed) return;
    loading = true;
    try {
      const model = await loadModel(await loadStudioBytes());
      openStudy(model);
      for (const o of model.children) {
        if (/^(Views|Pine|Glass)|窗外木檐/.test(o.name)) o.visible = false;
        o.traverse((ob) => {
          if (!ob.isMesh) return;
          const m = ob.material;
          if (m.name.includes('荧光屏')) {
            m.roughness = 0.118;
            m.envMapIntensity = 0.31;
          }
          if (m.name.startsWith('花岗石')) m.color.multiplyScalar(0.61);
        });
      }

      room = model;
      scene.add(model);
      performance.mark('studio-ready');
    } catch (error) {
      failed = true;
      console.error(error);
    } finally {
      loading = false;
      request();
    }
  }
  function update(p, inside, airborne, player) {
    const close = !airborne && p.lengthSq() < 52 * 52;
    // A solid partition hides the workbench from the western living area.
    const occluded = p.x < -4.75 && p.z > -3 && p.z < 12 && p.y < 4.4;
    const preload =
      close &&
      ((!occluded && p.lengthSq() < 24 * 24) ||
        inside ||
        (player && player.x > -6.5 && player.z < 7 && player.z > -3 && player.x < 7));
    if (preload && !room) enter();
    if (room) room.visible = close && !occluded;
    proxy.visible = !room?.visible;
    pane.visible = !inside;
    const hint =
      failed && preload ? '工作室载入失败，点击重试' : loading && inside ? '正在载入工作室…' : '';
    if (status.textContent === hint) return;
    status.textContent = hint;
    status.style.pointerEvents = failed && preload ? 'auto' : 'none';
  }
  status.onclick = () => {
    if (failed) {
      failed = false;
      enter();
    }
  };
  return {
    update,
    get room() {
      return room;
    },
    get visible() {
      return Boolean(room?.visible);
    }
  };
}
