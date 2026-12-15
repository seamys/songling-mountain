import * as T from 'three';
import data from '../../assets/player/resident.json';
import { url } from '../core/resources.js';
const { abs, min, max, sqrt } = Math;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const Q = () => new T.Quaternion(),
  forward = V(0, 0, 1),
  up = V(0, 1, 0);
const angles = (x = 0, y = 0, z = 0) => Q().setFromEuler(new T.Euler(x, y, z, 'YXZ'));
const get = (v, C) =>
  new C(
    Uint8Array.fromBase64
      ? Uint8Array.fromBase64(v).buffer
      : Uint8Array.from(atob(v), (c) => c.charCodeAt(0)).buffer
  );
const basis = (d, side) => {
  const a = d.clone().normalize(),
    b = V().crossVectors(a, side).normalize(),
    c = V().crossVectors(a, b);
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(a, b, c));
};
const move = (p, o, q, h) => p.clone().sub(o).applyQuaternion(q).add(h);
const dir = (p, q) => p.clone().sub(q);

const sat = (x) => min(1, max(0, x));
export function createPerson() {
  const root = new T.Group();
  root.name = '松岭 · 林业记录员';
  const names = Object.keys(data.joints),
    P = {},
    tail = {},
    B = {},
    skins = {},
    tex = {};
  const joints = names.map((n) => {
    P[n] = V(...data.joints[n][0]);
    tail[n] = V(...data.joints[n][1]);
    const bone = new T.Bone();
    bone.position.copy(P[n]);
    bone.name = n;
    B[n] = bone;
    root.add(bone);
    return bone;
  });
  const skeleton = new T.Skeleton(
    joints,
    joints.map((o, i) => new T.Matrix4().makeTranslation(...P[names[i]].clone().negate().toArray()))
  );
  const loader = new T.TextureLoader();
  function texture(name, linear = false) {
    if (tex[name]) return tex[name];
    const t = loader.load(url('player/' + name + '.webp'));
    t.anisotropy = 8;
    if (!linear) t.colorSpace = T.SRGBColorSpace;
    tex[name] = t;
    return t;
  }
  const fabric = {
    normalMap: texture('weave', true),
    normalScale: new T.Vector2(0.65, 0.65),
    aoMap: texture('pockets', true),
    aoMapIntensity: 0.6
  };
  let shoeless = null;
  for (const part of data.parts) {
    const n = part.name,
      g = new T.BufferGeometry();
    const attr = (k, id, w, c = Float32Array, normalized = false) =>
      g.setAttribute(k, new T.BufferAttribute(get(part[id], c), w, normalized));
    attr('position', 'p', 3);
    attr('uv', 'u', 2);
    attr('skinIndex', 'b', 4, Uint8Array);
    attr('skinWeight', 'w', 4, Uint8Array, true);
    g.setIndex(new T.BufferAttribute(get(part.i, Uint16Array), 1));
    const isHair = n === 'hair' || n === 'brows',
      pos = g.attributes.position;
    if (n === 'shoes') {
      for (let j = 0; j < pos.count; j++) {
        const y = pos.getY(j),
          x = pos.getX(j),
          z = pos.getZ(j),
          s = Math.sign(x);
        if (y > 0.082)
          pos.setXYZ(
            j,
            0.194 * s + (x - 0.194 * s) * 0.81,
            0.082 + (y - 0.082) * 0.26,
            0.016 + (z - 0.016) * 0.866
          );
      }
    }
    if (n === 'skin') {
      // Eye aperture morph, expressed in bind space to follow the neck.
      const blink = pos.clone();
      const ix = [];
      let ids = g.index.array;
      for (let k = 0; k < ids.length; k += 3)
        if (pos.getY(ids[k]) > 0.285) ix.push(ids[k], ids[k + 1], ids[k + 2]);
      g.setIndex(ix);
      for (let j = 0; j < pos.count; j++) {
        const dx = abs(pos.getX(j)) - 0.031,
          y = pos.getY(j),
          z = pos.getZ(j),
          dy = y - 1.642;
        if (abs(dx) < 0.021 && abs(dy) < 0.0145 && z > 0.136) {
          const k = sat((0.022 - abs(dx)) / 0.009) * sat((0.0145 - abs(dy)) / 0.007);
          blink.setY(j, y + (-0.001 - dy) * k);
          blink.setZ(j, z + 0.0022 * k);
        }
      }
      g.morphAttributes.position = [blink];
    }
    if (n === 'outfit') {
      const col = [];
      for (let j = 0; j < pos.count; j++) {
        const y = pos.getY(j);
        let r = 1,
          gc = 1,
          b = 1;
        if (y > 0.993) {
          r = 1.15;
          gc = 1.05;
          b = 0.897;
        } else if (y < 0.96) {
          r = 0.74;
          gc = 0.711;
          b = 0.652;
        }
        col.push(r, gc, b);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    }
    g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({
      color:
        { hair: 0x8e7d6e, brows: 0x846858, skin: 0xead4c8, shoes: 0x846d54, eyes: 0xada99e }[n] ||
        0xffffff,
      roughness: n === 'eyes' ? 0.32 : n === 'skin' ? 0.715 : n === 'shoes' ? 0.64 : 0.9,
      side: T.DoubleSide,
      alphaTest: isHair ? 0.28 : n === 'outfit' ? 0.34 : 0,
      alphaToCoverage: isHair,
      map: texture(part.file),
      vertexColors: n === 'outfit',
      envMapIntensity: 0.39,
      ...(n === 'outfit' ? fabric : {})
    });
    const o = new T.SkinnedMesh(g, m);
    o.name = n;
    o.frustumCulled = false;
    o.castShadow = true;
    o.receiveShadow = true;
    o.bind(skeleton, new T.Matrix4());
    o.normalizeSkinWeights();
    root.add(o);
    skins[n] = o;
    if (n === 'shoes') {
      const sock = new T.MeshStandardMaterial({ color: 0x444238, roughness: 0.938 });
      const v = pos.clone();
      for (let j = 0; j < v.count; j++) {
        const x = v.getX(j),
          s = Math.sign(x);
        v.setXYZ(j, s * 0.194 + (x - 0.194 * s) * 0.83, v.getY(j) * 0.91, v.getZ(j) * 0.9);
      }
      const h = g.clone();
      h.setAttribute('position', v);
      h.computeVertexNormals();
      shoeless = new T.SkinnedMesh(h, sock);
      shoeless.bind(skeleton, new T.Matrix4());
      shoeless.frustumCulled = false;
      shoeless.name = '棉袜';
      shoeless.visible = false;
      shoeless.receiveShadow = true;
      root.add(shoeless);
    }
  }
  // Reuse both unskinned boots at exactly the ankle transforms where
  // they leave the moving feet. The socks can then lift out independently.
  function spareShoes() {
    const pair = new T.Group();
    for (const s of [1, -1]) {
      const g = skins.shoes.geometry.clone(),
        p = g.attributes.position;
      const ids = g.index.array,
        keep = [];
      for (let i = 0; i < ids.length; i += 3)
        if (p.getX(ids[i]) * s > 0) keep.push(ids[i], ids[i + 1], ids[i + 2]);
      g.setIndex(keep);
      const boot = new T.Mesh(g, skins.shoes.material);
      boot.receiveShadow = boot.castShadow = true;
      pair.add(boot);
      const a = P[s > 0 ? 'foot.L' : 'foot.R'];
      g.translate(-a.x, -a.y, -a.z);
    }
    return pair;
  }
  const hip = V(0, P['upperleg01.L'].y, P['upperleg01.L'].z);
  function set(n, o, q) {
    B[n].position.copy(o);
    B[n].quaternion.copy(q);
  }
  const limbs = [];
  for (const arm of [false, true])
    for (const side of [1, -1]) {
      const key = side > 0 ? '.L' : '.R',
        upper = arm ? 'upperarm' : 'upperleg',
        lower = arm ? 'lowerarm' : 'lowerleg';
      const a = upper + '01' + key,
        b = lower + '01' + key,
        c = (arm ? 'wrist' : 'foot') + key;
      const d = dir(P[b], P[a]),
        e = dir(P[c], P[b]),
        line = dir(P[c], P[a]);
      const pole = d
        .clone()
        .addScaledVector(line, -d.dot(line) / line.lengthSq())
        .normalize();
      const mask = arm ? pole : forward;
      limbs.push({
        arm,
        side,
        key,
        a,
        b,
        c,
        a2: upper + '02' + key,
        b2: lower + '02' + key,
        l: d.length(),
        k: e.length(),
        invA: basis(d, mask).invert(),
        invB: basis(e, mask).invert()
      });
    }
  function solve(limb, origin, desired, pole, frame) {
    const { a, a2, b, b2, c, l, k, arm, key, side, invA, invB } = limb;
    const delta = dir(desired, origin),
      reach = min(l + k - 0.00004, max(abs(l - k) + 0.012, delta.length()));
    delta.normalize();
    const mid = (l * l - k * k + reach * reach) / (2 * reach),
      lift = sqrt(max(0.0000001, l * l - mid * mid));
    const hint = pole.clone().addScaledVector(delta, -delta.dot(pole));
    if (hint.lengthSq() < 0.00001) hint.set(0, 0, 1).addScaledVector(delta, -delta.z);
    hint.normalize();
    const elbow = origin.clone().addScaledVector(delta, mid).addScaledVector(hint, lift),
      end = origin.clone().addScaledVector(delta, reach);
    const u = basis(dir(elbow, origin), hint).multiply(invA),
      w = basis(dir(end, elbow), hint).multiply(invB);
    set(a, origin, u);
    set(a2, move(P[a2], P[a], u, origin), u);
    set(b, elbow, w);
    set(b2, move(P[b2], P[b], w, elbow), w);
    if (!arm) {
      set(c, end, angles(...frame.slice(3, 6)));
      return;
    }
    const curl = frame[3] ?? 0.22;
    const hand = w.clone().multiply(angles(frame[4] || 0, frame[5] || 0, frame[6] || 0));
    if (frame[7] > 0) {
      const across = dir(P['finger2-1' + key], P['finger5-1' + key]);
      const palm = dir(P['finger3-1' + key], P[c]);
      const grip = angles(0.29, 0, 0)
        .multiply(angles(0, 0, frame[8]))
        .multiply(basis(V(-0.165 * side, 0.025, 1), up))
        .multiply(basis(palm, across).invert());
      hand.slerp(grip, frame[7]);
    }
    set(c, end, hand);
    const swing = V(0.39 * side, 0.674, 0.62).normalize();
    for (let f = 1; f <= 5; f++) {
      let prev = c,
        prevQ = hand;
      for (let j = 1; j <= 3; j++) {
        const finger = 'finger' + f + '-' + j + key;
        const p = move(P[finger], P[prev], prevQ, B[prev].position);
        const r = prevQ
          .clone()
          .multiply(
            Q().setFromAxisAngle(
              swing,
              -side * curl * (f === 1 ? 0.31 : 0.46 + 0.087 * f) * (j === 3 ? 0.75 : 1)
            )
          );
        if (j === 1 && f > 1)
          r.multiply(
            Q().setFromAxisAngle(V(0.83 * side, -0.29, -0.48).normalize(), side * (3.28 - f) * 0.094)
          );
        set(finger, p, r);
        prev = finger;
        prevQ = r;
      }
    }
  }
  function pose(F) {
    const p = V(...F.hip),
      pelvis = angles(...F.pelvis),
      spine = angles(...F.chest),
      neck = angles(...F.head);
    const at = (n, h, R, x) => move(P[n], h, R, x);
    let h = hip,
      o = p;
    set('root', at('root', hip, pelvis, p), pelvis);
    for (const [n, t] of [
      ['spine05', 0.13],
      ['spine04', 0.37],
      ['spine03', 0.61],
      ['spine02', 0.87],
      ['spine01', 1]
    ]) {
      const q = pelvis.clone().slerp(spine, t);
      o = at(n, h, q, o);
      set(n, o, q);
      h = P[n];
    }
    const upper = o.clone(),
      H = h;
    for (const [n, t] of [
      ['neck01', 0.35],
      ['neck02', 0.55],
      ['neck03', 0.76],
      ['head', 1]
    ]) {
      const q = spine.clone().slerp(neck, t);
      o = at(n, h, q, o);
      set(n, o, q);
      h = P[n];
    }
    for (const l of limbs) {
      const id = l.side > 0 ? 0 : 1,
        arm = l.arm;
      let from;
      if (arm) {
        const clav = 'clavicle' + l.key,
          shoulder = 'shoulder01' + l.key;
        const aim = V(...F.hands[id].slice(0, 3)),
          base = at(clav, H, spine, upper);
        const want = dir(aim, base).applyQuaternion(spine.clone().invert());
        const swing = spine
          .clone()
          .multiply(
            angles(
              0,
              -l.side * min(0.345, max(-0.129, 0.44 * want.z)),
              l.side * Math.min(0.23, 0.044 + 0.142 * want.y)
            )
          );
        set(clav, base, swing);
        set(shoulder, at(shoulder, P[clav], swing, base), swing);
        from = at(l.a, P[clav], swing, base);
      } else from = at(l.a, hip, pelvis, p);
      const f = (arm ? F.hands : F.feet)[id];
      const target = V(...f.slice(0, 3)),
        hint = (arm ? F.elbows : F.knees)?.[id];
      const pole = hint
        ? V(...hint)
        : arm
          ? V(l.side * 0.45, -0.83, -0.99).applyQuaternion(spine)
          : V(0, 0.15, 1).applyQuaternion(pelvis);
      if (arm && F.run) {
        const [dx, dy, dz] = F.run.arms[id];
        target.lerp(V(from.x + dx, from.y + dy, from.z + dz), F.run.blend);
      }
      solve(l, from, target, pole, f);
    }
    skins.skin.morphTargetInfluences[0] = F.blink || 0;
    skins.shoes.visible = !F.socks;
    shoeless.visible = !!F.socks;
  }
  // Exclude just the face from the eyes' view. The shadow pass still
  // sees the complete character and the player can see sleeves and hands.
  const inside = { value: 0 };
  skins.skin.material.onBeforeCompile = (shader) => {
    shader.uniforms.insideHead = inside;
    shader.vertexShader =
      'varying float restHeight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nrestHeight=position.y;'
      );
    shader.fragmentShader =
      'varying float restHeight;uniform float insideHead;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif(insideHead>.5 && restHeight>1.48) discard;'
      );
  };
  function firstPerson(active) {
    inside.value = active ? 1 : 0;
    for (const n of ['brows', 'hair', 'eyes']) {
      const m = skins[n].material;
      m.depthWrite = m.colorWrite = !active;
    }
  }
  return { root, pose, spareShoes, B, firstPerson };
}
