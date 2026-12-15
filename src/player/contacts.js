import * as T from 'three';
import { bootHeight } from './run.js';
import { smooth } from '../world/land.js';

// One radial mask for all contact shadows, individual opacity per contact.
export function createContacts(scene, actor, ground) {
  const human = actor.root;
  const c = document.createElement('canvas');
  c.width = c.height = 80;
  const g = c.getContext('2d'),
    f = g.createRadialGradient(40, 40, 0, 40, 40, 40);
  f.addColorStop(0, '#130e09ca');
  f.addColorStop(0.48, '#19161174');
  f.addColorStop(1, '#11110a00');
  g.fillStyle = f;
  g.fillRect(0, 0, 80, 80);
  const map = new T.CanvasTexture(c);
  function shade(w, d) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      })
    );
    scene.add(m);
    return m;
  }
  const foot = shade(1.26, 0.843),
    tires = shade(3.99, 6.92);
  const shoePair = actor.spareShoes();
  scene.add(shoePair);
  shoePair.visible = false;
  const footprints = [shade(0.34, 0.49), shade(0.34, 0.49)],
    cushion = shade(0.76, 0.72);
  const toe = new T.Vector3();
  function hide() {
    human.visible = foot.visible = shoePair.visible = cushion.visible = false;
    for (const footprint of footprints) footprint.visible = false;
  }
  function update(F, player, mode, heading, restSeat, seatYaw, amount) {
    const drive = mode === 'drive',
      loading = mode === 'boarding' || mode === 'alight';
    foot.visible =
      human.visible && !drive && (!restSeat || amount < 0.38) && (!loading || amount < 0.437);
    shoePair.visible = !!F.socks;
    if (F.socks) {
      shoePair.position.set(restSeat[1], 0, restSeat[2]);
      shoePair.rotation.y = seatYaw;
      for (let j = 0; j < shoePair.children.length; j++) {
        const boot = shoePair.children[j];
        const [x, y, z, p, a] = F.boots[j];
        boot.position.set(x, y, z);
        boot.rotation.set(p, a, 0, 'YXZ');
      }
    }
    foot.position.copy(human.position);
    foot.position.y = player.y + 0.026;
    for (let j = 0; j < footprints.length; j++) {
      const k = footprints[j];
      if (!human.visible || drive) {
        k.visible = false;
        continue;
      }
      const f = F.feet[j];
      if (F.run) {
        const boot = actor.B[j === 0 ? 'foot.L' : 'foot.R'];
        // Follow the skinned boot in toe-off and recovery, not its IK hint.
        toe
          .set(0, 0, 0.06 + 0.066 * Math.sin(f[3]))
          .applyQuaternion(boot.quaternion)
          .add(boot.position);
        toe.y = boot.position.y - bootHeight(f[3]) + 0.089;
      } else toe.set(f[0], f[1], f[2] + 0.049);
      toe.applyQuaternion(human.quaternion).add(human.position);
      const h = ground(toe.x, toe.z);
      k.position.set(toe.x, h + 0.032, toe.z);
      k.rotation.y = heading;
      k.material.opacity = 0.82 * (1 - smooth(0.11, 0.245, toe.y - h));
      k.visible = k.material.opacity > 0.02;
    }
    cushion.visible = !!restSeat && amount > 0.35;
    if (cushion.visible) {
      const bed = restSeat[0] === '床';
      cushion.position.copy(human.position);
      cushion.position.y = restSeat[3] + (bed ? 0.041 : 0.013);
      cushion.rotation.y = seatYaw;
      cushion.scale.set(1, 1, bed ? 2.89 : 1);
      cushion.material.opacity = smooth(0.34, 0.85, amount) * 0.81;
    }
  }
  return { tires, hide, update };
}
