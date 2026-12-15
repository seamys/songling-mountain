import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// A fresh Pages artifact must contain exactly the runtime dependencies listed
// in the entry page. This also keeps source files and private build inputs out.
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const html = await readFile(join(root, 'index.html'), 'utf8');
const expected = new Set(['index.html', '.nojekyll']);
const scripts = html.match(/<script defer src="(\.\/game\.js\?v=[\da-f]{16})"><\/script>/);
const manifest = html.match(/<script type="application\/json" id="assets">(.*?)<\/script>/s);
assert(scripts && manifest, 'Incomplete site entry point');
const resources = JSON.parse(manifest[1]);
async function verify(url, key) {
  const match = /^\.\/(game\.js|assets\/[a-z0-9_-]+\/[a-z0-9_-]+\.(?:webp|bin))\?v=([a-f0-9]{16})$/.exec(
    url
  );
  assert(match && match[1] === key, 'Unexpected site path: ' + key);
  const content = await readFile(join(root, key));
  assert(content.length > 0, 'Empty asset: ' + key);
  assert.equal(createHash('sha256').update(content).digest('hex').slice(0, 16), match[2], key);
  expected.add(key);
}
await verify(scripts[1], 'game.js');
assert(Object.keys(resources).length > 0, 'Empty resource list');
for (const [key, url] of Object.entries(resources)) await verify(url, 'assets/' + key);
const actual = new Set();
for (const path of await readdir(root, { recursive: true, withFileTypes: true })) {
  if (path.isDirectory()) continue;
  assert(path.isFile(), 'Invalid site entry');
  const file = join(path.parentPath, path.name).slice(root.length).replaceAll('\\', '/');
  actual.add(file);
}
assert.deepEqual(actual, expected, 'The Pages folder contains missing or unexpected files');
const offline = await readFile(new URL('../offline/index.html', import.meta.url), 'utf8');
assert(
  offline.includes('data:application/octet-stream;base64,') && !offline.includes('<script defer src='),
  'Offline assets are missing'
);
console.log('Verified ' + expected.size + ' site files and the offline entry point.');
