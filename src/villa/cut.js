import * as T from 'three';

// Subtract the doorway from the old joined Blender meshes. Coordinates are
// relative to the imported room, so placing the whole room anywhere is safe.
export function openStudy(model) {
  // The imported desk edge is at z=.018. Pull the wooden chair out
  // 46 cm, including the feet and leather trim in the joined Blender mesh.
  const study = model.children.find((g) => g.name.startsWith('04 '));
  study?.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const g = mesh.geometry,
      p = g.attributes.position;
    let changed = false;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      if (Math.abs(p.getX(i)) < 0.32 && z > -0.35 && z < 0.24) {
        p.setZ(i, z + 0.46);
        changed = true;
      }
    }
    if (changed) {
      p.needsUpdate = true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
  });
  const aperture = new T.Box3(new T.Vector3(-1.137, 0.01, 5.34), new T.Vector3(-0.203, 2.228, 6.03));
  const cuts = [
    ['x', -1.137, 1],
    ['x', -0.203, -1],
    ['y', 0.01, 1],
    ['y', 2.228, -1],
    ['z', 5.34, 1],
    ['z', 6.03, -1]
  ];
  model.updateWorldMatrix(true, true);
  const toRoom = model.matrixWorld.clone().invert(),
    transform = new T.Matrix4();
  const bounds = new T.Box3(),
    tri = new T.Triangle(),
    u = new T.Vector3(),
    v = new T.Vector3();
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const src = mesh.geometry,
      attr = src.attributes,
      xyz = attr.position;
    transform.multiplyMatrices(toRoom, mesh.matrixWorld);
    if (!src.boundingBox) src.computeBoundingBox();
    if (!bounds.copy(src.boundingBox).applyMatrix4(transform).intersectsBox(aperture)) return;
    const vertices = Array.from({ length: xyz.count }, (_, i) =>
      new T.Vector3().fromBufferAttribute(xyz, i).applyMatrix4(transform)
    );
    const index = src.index,
      count = index ? index.count : xyz.count;
    const indices = [],
      extra = [],
      groups = [];
    const original = (i) => (index ? index.getX(i) : i);
    let changed = false;
    function emit(poly) {
      for (let k = 1; k < poly.length - 1; k++) {
        const a = poly[0],
          b = poly[k],
          c = poly[k + 1];
        u.subVectors(vertices[b], vertices[a]);
        v.subVectors(vertices[c], vertices[a]);
        if (u.cross(v).lengthSq() > 1e-22) indices.push(a, b, c);
      }
    }
    const ranges = src.groups.length ? src.groups : [{ start: 0, count, materialIndex: 0 }];
    for (const group of ranges) {
      const offset = indices.length;
      for (let i = group.start; i < group.start + group.count; i += 3) {
        const a = original(i),
          b = original(i + 1),
          c = original(i + 2);
        tri.set(vertices[a], vertices[b], vertices[c]);
        if (!aperture.intersectsTriangle(tri)) {
          indices.push(a, b, c);
          continue;
        }
        // Each pass emits only the piece outside the current half-space.
        // The polygon left after six passes is the part inside the door.
        let poly = [a, b, c];
        for (const [axis, limit, sign] of cuts) {
          if (poly.length < 3) break;
          const inner = [],
            outer = [];
          let l = poly[poly.length - 1];
          let dl = sign * (vertices[l][axis] - limit);
          for (const r of poly) {
            const dr = sign * (vertices[r][axis] - limit);
            if ((dr > 0 && dl < 0) || (dl > 0 && dr < 0)) {
              const t = dl / (dl - dr),
                q = vertices[l].clone().lerp(vertices[r], t);
              q[axis] = limit;
              const id = vertices.length;
              vertices.push(q);
              extra.push([l, r, t]);
              inner.push(id);
              outer.push(id);
            }
            if (dr >= 0) inner.push(r);
            if (dr <= 0) outer.push(r);
            l = r;
            dl = dr;
          }
          if (inner.length === poly.length && outer.length === poly.length) outer.length = 0;
          emit(outer);
          poly = inner;
        }
        changed = true;
      }
      if (indices.length > offset) groups.push([offset, indices.length - offset, group.materialIndex]);
    }
    if (!changed) return;
    if (!indices.length) {
      mesh.visible = false;
      mesh.geometry = new T.BufferGeometry();
      return;
    }
    // Preserve UV islands, normal splits, AO coordinates, tangent orientation
    // and normalized integer colors. No original mesh or material is mutated.
    const replacement = new T.BufferGeometry(),
      unique = Array.from(new Set(indices));
    const remap = new Uint32Array(vertices.length);
    unique.forEach((n, i) => (remap[n] = i));
    replacement.setIndex(indices.map((n) => remap[n]));
    for (const [name, buffer] of Object.entries(attr)) {
      const w = buffer.itemSize,
        Type = buffer.array.constructor;
      const channels = new Float64Array(vertices.length * w);
      for (let k = 0; k < xyz.count; k++)
        for (let p = 0; p < w; p++) channels[k * w + p] = buffer.getComponent(k, p);
      extra.forEach(([l, r, t], k) => {
        const idx = (xyz.count + k) * w;
        for (let p = 0; p < w; p++)
          channels[idx + p] = channels[l * w + p] * (1 - t) + channels[r * w + p] * t;
      });
      const out = new T.BufferAttribute(new Type(unique.length * w), w, buffer.normalized);
      unique.forEach((id, k) => {
        const idx = id * w;
        let len = 1;
        if (name === 'normal' || name === 'tangent')
          len = Math.hypot(channels[idx], channels[idx + 1], channels[idx + 2]) || 1;
        for (let p = 0; p < w; p++) out.setComponent(k, p, channels[idx + p] / (p < 3 ? len : 1));
      });
      replacement.setAttribute(name, out);
    }
    if (src.groups.length) for (const g of groups) replacement.addGroup(...g);
    replacement.computeBoundingBox();
    replacement.computeBoundingSphere();
    mesh.geometry = replacement;
  });
  return model;
}
