import * as T from 'three';

// Boxes, tapered round stock and beams are baked into a handful of static
// instance buffers. A second, independent index keeps collision active at all LODs.
export function structures(scene, name, x0, y0, z0, texture) {
  const root = new T.Group();
  root.name = name;
  root.position.set(x0, y0, z0);
  scene.add(root);
  const unit = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const stock = new T.CylinderGeometry(0.48, 0.5, 1, 8);
  const obj = new T.Object3D(),
    head = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const sets = [new Map(), new Map()];
  const paint = new T.MeshLambertMaterial();
  if (texture) {
    paint.onBeforeCompile = (s) => {
      s.uniforms.weather = { value: texture };
      s.vertexShader =
        'varying vec3 yardPoint;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nyardPoint=(instanceMatrix*vec4(transformed,1.)).xyz;'
        );
      s.fragmentShader =
        'varying vec3 yardPoint;uniform sampler2D weather;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
   vec2 grit=vec2(yardPoint.x+yardPoint.z*.74,yardPoint.y+.47*yardPoint.z);
   float flake=texture2D(weather,grit*.208).r;
   float patina=texture2D(weather,vec2(grit.x*.118,grit.y*.016)).g;
   float base=1.-smoothstep(.04,1.73,yardPoint.y);
   diffuseColor.rgb*=clamp(.77+.56*flake+.39*patina-base*.32,.47,1.39);
  `
        );
    };
  }
  function instance(geo, color, scale, fine) {
    obj.updateMatrix();
    const group = sets[Number(fine)];
    if (!group.has(geo)) group.set(geo, []);
    group.get(geo).push([obj.matrix.clone(), new T.Color(color).multiplyScalar(scale)]);
  }
  function box(x, y, z, w, h, d, color, fine = false, tone = 1, rx = 0, rz = 0, ry = 0) {
    obj.position.set(x, y, z);
    obj.rotation.set(rx, ry, rz, 'YXZ');
    obj.scale.set(w, h, d);
    instance(unit, color, tone, fine);
  }
  function beam(a, b, width, color, fine = false, shape = unit, depth = width, tone = 1) {
    head.fromArray(b);
    obj.position.fromArray(a);
    head.sub(obj.position);
    obj.position.addScaledVector(head, 0.5);
    obj.scale.set(width, head.length(), depth);
    obj.quaternion.setFromUnitVectors(up, head.normalize());
    instance(shape, color, tone, fine);
  }
  function pipe(a, b, width, color, fine = false, tone = 1) {
    beam(a, b, width, color, fine, cylinder, width, tone);
  }
  const grid = new Map();
  const tile = (v) => Math.floor(v / 8);
  function block(x, y, z, w, h, d, round = false) {
    const a = w / 2 + 0.178,
      b = h / 2 + 0.178,
      c = d / 2 + 0.178;
    const dims = { x, y, z, a, b, c, round };
    for (let i = tile(x - a); i <= tile(x + a); i++)
      for (let j = tile(z - c); j <= tile(z + c); j++) {
        const key = i * 65536 + j;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(dims);
      }
  }
  function solid(x, y, z) {
    x -= x0;
    y -= y0;
    z -= z0;
    const cells = grid.get(tile(x) * 65536 + tile(z));
    if (!cells) return false;
    for (const b of cells) {
      const dx = x - b.x,
        dz = z - b.z;
      if (Math.abs(y - b.y) > b.b || Math.abs(dx) > b.a || Math.abs(dz) > b.c) continue;
      if (!b.round || dx * dx + dz * dz <= b.a * b.a) return true;
    }
    return false;
  }
  function finish(distance, details) {
    const fine = new T.Group();
    root.add(fine);
    sets.forEach((set, i) => {
      for (const [shape, items] of set) {
        const mesh = new T.InstancedMesh(shape, paint, items.length);
        items.forEach(([matrix, color], k) => {
          mesh.setMatrixAt(k, matrix);
          mesh.setColorAt(k, color);
        });
        mesh.receiveShadow = true;
        mesh.castShadow = !i;
        mesh.computeBoundingSphere();
        (i ? fine : root).add(mesh);
      }
      set.clear();
    });
    return {
      solid,
      update(p) {
        const d = p.distanceToSquared(root.position);
        root.visible = d < distance * distance;
        fine.visible = d < details * details;
      }
    };
  }
  return { box, beam, pipe, stock, block, root, finish };
}
