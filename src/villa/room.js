import * as T from 'three';

// The model is a static, uncompressed, Y-up, self-contained Blender GLB.
export async function loadModel(buffer) {
  const length = new DataView(buffer).getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const base = length + 28;
  const types = {
    5120: Int8Array,
    5121: Uint8Array,
    5122: Int16Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array
  };
  const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const attributes = new Map();
  function attribute(i) {
    if (attributes.has(i)) return attributes.get(i);
    const a = doc.accessors[i],
      view = doc.bufferViews[a.bufferView],
      Type = types[a.componentType];
    const offset = base + (view.byteOffset || 0) + (a.byteOffset || 0),
      n = widths[a.type];
    const stride = (view.byteStride || 0) / Type.BYTES_PER_ELEMENT;
    let arr;
    if (stride && stride !== n) {
      arr = new Type(a.count * n);
      const src = new Type(buffer, offset, (a.count - 1) * stride + n);
      for (let j = 0; j < a.count; j++) arr.set(src.subarray(j * stride, j * stride + n), j * n);
    } else arr = new Type(buffer, offset, a.count * n);
    const out = new T.BufferAttribute(arr, n, !!a.normalized);
    attributes.set(i, out);
    return out;
  }
  const images = await Promise.all(
    (doc.images || []).map((img) => {
      const view = doc.bufferViews[img.bufferView];
      const data = new Uint8Array(buffer, base + (view.byteOffset || 0), view.byteLength);
      return createImageBitmap(new Blob([data], { type: img.mimeType }), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none'
      });
    })
  );
  const textures = new Map();
  function texture(info, srgb = false) {
    if (!info) return null;
    const key = JSON.stringify([info, srgb]);
    if (textures.has(key)) return textures.get(key);
    const spec = doc.textures[info.index],
      sam = doc.samplers?.[spec.sampler];
    const src = spec.extensions?.EXT_texture_webp?.source ?? spec.source;
    const tex = new T.Texture(images[src]);
    tex.flipY = false;
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = T.SRGBColorSpace;
    const wrap = { 33071: T.ClampToEdgeWrapping, 33648: T.MirroredRepeatWrapping };
    tex.wrapS = wrap[sam?.wrapS] || T.RepeatWrapping;
    tex.wrapT = wrap[sam?.wrapT] || T.RepeatWrapping;
    const transform = info.extensions?.KHR_texture_transform;
    // Blender can leave a -1 active-UV sentinel on joined objects with one UV set.
    tex.channel = Math.max(0, transform?.texCoord ?? info.texCoord ?? 0);
    if (transform?.offset) tex.offset.fromArray(transform.offset);
    if (transform?.scale) tex.repeat.fromArray(transform.scale);
    if (transform?.rotation) tex.rotation = transform.rotation;
    tex.needsUpdate = true;
    textures.set(key, tex);
    return tex;
  }
  function material(spec) {
    const pbr = spec.pbrMetallicRoughness || {},
      ext = spec.extensions || {};
    const c = pbr.baseColorFactor || [1, 1, 1, 1],
      t = ext.KHR_materials_transmission?.transmissionFactor || 0;
    const options = {
      name: spec.name || '',
      color: new T.Color().fromArray(c),
      map: texture(pbr.baseColorTexture, true),
      side: spec.doubleSided ? T.DoubleSide : T.FrontSide,
      transparent: spec.alphaMode === 'BLEND' || t > 0,
      opacity: c[3] * (1 - 0.72 * t),
      alphaTest: spec.alphaMode === 'MASK' ? (spec.alphaCutoff ?? 0.5) : 0,
      depthWrite: !(t || spec.alphaMode === 'BLEND')
    };
    if (ext.KHR_materials_unlit) return new T.MeshBasicMaterial(options);
    const rough = texture(pbr.metallicRoughnessTexture),
      scale = spec.normalTexture?.scale ?? 1;
    return new T.MeshStandardMaterial({
      ...options,
      metalness: pbr.metallicFactor ?? 1,
      roughness: pbr.roughnessFactor ?? 1,
      metalnessMap: rough,
      roughnessMap: rough,
      emissive: new T.Color().fromArray(spec.emissiveFactor || [0, 0, 0]),
      emissiveIntensity: ext.KHR_materials_emissive_strength?.emissiveStrength ?? 1,
      emissiveMap: texture(spec.emissiveTexture, true),
      normalMap: texture(spec.normalTexture),
      normalScale: new T.Vector2(scale, scale),
      aoMap: texture(spec.occlusionTexture),
      aoMapIntensity: spec.occlusionTexture?.strength ?? 1
    });
  }
  const mats = (doc.materials || []).map(material),
    fallback = new T.MeshStandardMaterial();
  const semantics = {
    POSITION: 'position',
    NORMAL: 'normal',
    TANGENT: 'tangent',
    COLOR_0: 'color',
    TEXCOORD_0: 'uv',
    TEXCOORD_1: 'uv1',
    TEXCOORD_2: 'uv2'
  };
  const vertexMats = new Map();
  const meshes = doc.meshes.map((m) =>
    m.primitives
      .map((p) => {
        if ((p.mode ?? 4) !== 4) return null;
        const geo = new T.BufferGeometry();
        for (const [k, i] of Object.entries(p.attributes))
          if (semantics[k]) geo.setAttribute(semantics[k], attribute(i));
        if (p.indices != null) geo.setIndex(attribute(p.indices));
        if (!geo.attributes.normal) geo.computeVertexNormals();
        let mat = mats[p.material] || fallback;
        if (geo.attributes.color) {
          if (!vertexMats.has(mat)) {
            const copy = mat.clone();
            copy.vertexColors = true;
            vertexMats.set(mat, copy);
          }
          mat = vertexMats.get(mat);
        }
        return { geo, mat };
      })
      .filter(Boolean)
  );
  const nodes = doc.nodes.map((n) => {
    const g = new T.Group();
    g.name = n.name || '';
    if (n.matrix) new T.Matrix4().fromArray(n.matrix).decompose(g.position, g.quaternion, g.scale);
    else {
      if (n.translation) g.position.fromArray(n.translation);
      if (n.rotation) g.quaternion.fromArray(n.rotation);
      if (n.scale) g.scale.fromArray(n.scale);
    }
    for (const { geo, mat } of meshes[n.mesh] || []) {
      const mesh = new T.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = !mat.transparent;
      g.add(mesh);
    }
    return g;
  });
  doc.nodes.forEach((n, i) => n.children?.forEach((j) => nodes[i].add(nodes[j])));
  const root = new T.Group();
  for (const i of doc.scenes[doc.scene ?? 0].nodes) root.add(nodes[i]);
  root.updateMatrixWorld(true);
  return root;
}
