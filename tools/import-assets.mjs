// One-time importer for the static Blender export. The runtime and normal
// builds only need the compact resource set under assets/.
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const [folder, room] = process.argv.slice(2);
if (!folder || !room) throw new Error('Usage: node tools/import-assets.mjs <art-directory> <room.glb>');
const out = fileURLToPath(new URL('../assets/', import.meta.url));
const read = (name) => fs.readFileSync(path.join(folder, name));
function save(name, bytes) {
  const target = path.join(out, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
}
function compress(input, q = 89) {
  return execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-quality',
      String(q),
      '-compression_level',
      '5',
      '-f',
      'webp',
      'pipe:1'
    ],
    { input, maxBuffer: 24 * 1024 * 1024 }
  );
}
for (const key of ['granite', 'granite-sierra', 'conifers', 'bough', 'juniper', 'walnut'])
  save('world/' + key + '.webp', compress(read(key + '.png'), 92));
for (const key of ['skin', 'hair', 'eyes', 'brows', 'weave', 'pockets', 'shoes', 'outfit'])
  save('player/' + key + '.webp', read(key + '.webp'));
save('player/resident.json', read('actor.data'));

const input = fs.readFileSync(room);
assert.equal(input.readUInt32LE(0), 0x46546c67);
const size = input.readUInt32LE(12),
  src = JSON.parse(input.subarray(20, 20 + size));
const data = input.subarray(28 + size);
const doc = {
  asset: src.asset,
  scene: 0,
  scenes: [{ nodes: [] }],
  extensionsUsed: src.extensionsUsed,
  nodes: [],
  meshes: [],
  materials: [],
  images: [],
  textures: [],
  samplers: src.samplers,
  accessors: [],
  bufferViews: [],
  buffers: [{ byteLength: 0 }]
};
const bin = [];
function pad(buf, fill = 0) {
  return buf.length % 4 ? Buffer.concat([buf, Buffer.alloc(4 - (buf.length % 4), fill)]) : buf;
}
function once(map) {
  const ids = new Map();
  return (i) => {
    if (!ids.has(i)) ids.set(i, map(i));
    return ids.get(i);
  };
}
function viewData(i) {
  const v = src.bufferViews[i];
  assert.equal(v.buffer, 0);
  return data.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
}
function push(buf, v = {}) {
  const view = { ...v, buffer: 0, byteOffset: doc.buffers[0].byteLength, byteLength: buf.length };
  const part = pad(buf);
  doc.buffers[0].byteLength += part.length;
  bin.push(part);
  return doc.bufferViews.push(view) - 1;
}
const view = once((i) => push(viewData(i), src.bufferViews[i]));
const accessor = once(
  (i) => doc.accessors.push({ ...src.accessors[i], bufferView: view(src.accessors[i].bufferView) }) - 1
);
const image = once((i) => {
  const item = src.images[i];
  let bytes = viewData(item.bufferView),
    mimeType = item.mimeType;
  if (mimeType === 'image/png' && bytes.length > 1048576) {
    const encoded = compress(bytes, 93);
    if (encoded.length < bytes.length) {
      bytes = encoded;
      mimeType = 'image/webp';
    }
  }
  return doc.images.push({ ...item, mimeType, bufferView: push(bytes) }) - 1;
});
const texture = once((i) => {
  const original = src.textures[i];
  assert.equal(typeof original.source, 'number');
  return doc.textures.push({ ...original, source: image(original.source) }) - 1;
});
const material = once((i) => {
  const m = structuredClone(src.materials[i]);
  function refs(o) {
    for (const [key, value] of Object.entries(o)) {
      if (!value || typeof value !== 'object') continue;
      if (key.endsWith('Texture') && Number.isInteger(value.index)) value.index = texture(value.index);
      else refs(value);
    }
  }
  refs(m);
  return doc.materials.push(m) - 1;
});
for (const i of src.scenes[src.scene ?? 0].nodes) {
  const n = src.nodes[i];
  assert(!n.children && !n.skin, 'Only flat static room exports are supported');
  if (/^(Views|Pine|Glass)|窗外木檐/.test(n.name)) continue;
  const mesh = src.meshes[n.mesh];
  const primitives = mesh.primitives.map((p) => ({
    ...p,
    material: material(p.material),
    indices: accessor(p.indices),
    attributes: Object.fromEntries(Object.entries(p.attributes).map(([key, i]) => [key, accessor(i)]))
  }));
  doc.scenes[0].nodes.push(
    doc.nodes.push({ ...n, mesh: doc.meshes.push({ ...mesh, primitives }) - 1 }) - 1
  );
}
const json = pad(Buffer.from(JSON.stringify(doc)), 32),
  head = Buffer.alloc(20),
  tail = Buffer.alloc(8);
head.writeUInt32LE(0x46546c67);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + json.length + doc.buffers[0].byteLength, 8);
head.writeUInt32LE(json.length, 12);
head.writeUInt32LE(0x4e4f534a, 16);
tail.writeUInt32LE(doc.buffers[0].byteLength);
tail.writeUInt32LE(0x004e4942, 4);
const packed = gzipSync(Buffer.concat([head, json, tail, ...bin]), { level: 9 });
const block = 8 * 1024 * 1024,
  parts = [];
for (let i = 0; i < packed.length; i += block) {
  const file = 'study/room-' + parts.length + '.bin';
  save(file, packed.subarray(i, i + block));
  parts.push(file);
}
save('study/parts.json', JSON.stringify({ parts, decodedBytes: head.readUInt32LE(8) }) + '\n');
console.log({
  nodes: doc.nodes.length,
  images: doc.images.length,
  originalBytes: input.length,
  packedBytes: packed.length,
  parts: parts.length
});
