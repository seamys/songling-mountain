import { BufferAttribute, BufferGeometry } from 'three';
import { buildRows, layout, terrainAxis } from './terrain-data.js';

// The bundle includes the worker code, so file:// and Pages run the same mesh generator.
function dispatch(url, first, last) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(url, { name: 'terrain-' + first });
    const finish = () => {
      clearTimeout(timeout);
      worker.terminate();
    };
    const timeout = setTimeout(() => {
      finish();
      reject(new Error('Worker timeout'));
    }, 30000);
    worker.onmessage = (event) => {
      finish();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      finish();
      reject(new Error(event.message));
    };
    worker.postMessage({ first, last });
  });
}
export async function prepareTerrain() {
  const axis = terrainAxis();
  const size = axis.length;
  const geo = new BufferGeometry();
  const concurrency = Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
  const attrs = Object.entries(layout);
  for (const [key, count] of attrs) {
    geo.setAttribute(key, new BufferAttribute(new Float32Array(size * size * count), count));
  }
  const url =
    typeof Worker === 'function' && concurrency > 1
      ? URL.createObjectURL(new Blob([TERRAIN_SOURCE], { type: 'text/javascript' }))
      : null;
  async function segment(j) {
    const first = Math.floor((size * j) / concurrency);
    const last = Math.floor((size * (j + 1)) / concurrency);
    let rows;
    if (url) {
      try {
        rows = await dispatch(url, first, last);
      } catch (error) {
        console.warn('Terrain worker unavailable. Generating terrain on the main thread.', error);
      }
    }
    if (!rows) rows = buildRows(axis, first, last);
    for (const [key, count] of attrs) geo.getAttribute(key).array.set(rows[key], first * size * count);
  }
  try {
    await Promise.all(Array.from({ length: concurrency }, (_, j) => segment(j)));
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
  performance.mark('terrain-computed');
  return geo;
}
