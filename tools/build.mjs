import { build } from 'esbuild';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
async function save(name, bytes) {
  await mkdir(dirname(name), { recursive: true });
  await writeFile(name, bytes);
}
const baking = process.argv.includes('--bake');
const worker = await build({
  entryPoints: ['src/world/terrain-worker.js'],
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
  format: 'iife',
  legalComments: 'none'
});
const [result, template, style, settingsStyle, bindingStyle, gameStyle, interfaceStyles, license] =
  await Promise.all([
    build({
      entryPoints: ['src/main.js'],
      define: {
        BAKE_REFLECTION: String(baking),
        TERRAIN_SOURCE: JSON.stringify(worker.outputFiles[0].text)
      },
      bundle: true,
      write: false,
      minify: true,
      target: 'es2022',
      format: 'iife',
      legalComments: 'none',
      charset: 'utf8'
    }),
    readFile('src/ui/template.html', 'utf8'),
    readFile('src/ui/flight.css', 'utf8'),
    readFile('src/ui/settings.css', 'utf8'),
    readFile('src/ui/binding.css', 'utf8'),
    readFile('src/ui/game.css', 'utf8'),
    Promise.all(
      ['basecamp', 'plan', 'photo'].map((name) => readFile('src/ui/' + name + '.css', 'utf8'))
    ),
    readFile('node_modules/three/LICENSE', 'utf8')
  ]);
const code = result.outputFiles[0].text;
const base =
  template
    .trim()
    .replace(
      '%%STYLES%%',
      () =>
        gameStyle +
        '\n' +
        style +
        '\n' +
        settingsStyle +
        '\n' +
        bindingStyle +
        '\n' +
        interfaceStyles.join('\n')
    ) +
  '\n<!--\nThree.js\n' +
  license +
  '\n-->\n';
const web = {},
  inline = {};
let bytes = 0,
  late = 0;
for (const key of (await readdir('assets', { recursive: true }))
  .map((s) => s.replaceAll('\\', '/'))
  .sort()) {
  if (!/\.(webp|bin)$/.test(key)) continue;
  const path = 'assets/' + key;
  const content = await readFile(path);
  assert(content.length > 0 && content.length <= 20 * 1024 * 1024, 'Invalid asset size for ' + path);
  if (key.startsWith('study/')) late += content.length;
  else bytes += content.length;
  web[key] = './' + path + '?v=' + hash(content);
  inline[key] =
    'data:' +
    (key.endsWith('.webp') ? 'image/webp' : 'application/octet-stream') +
    ';base64,' +
    content.toString('base64');
  if (!baking) await save('dist/' + path, content);
}
const study = JSON.parse(await readFile('assets/study/parts.json', 'utf8'));
for (const key of study.parts) assert(web[key], 'Missing ' + key);
function render(manifest, entry) {
  const { 'title/house.webp': poster, ...other } = manifest;
  assert(poster, 'Missing title scenery');
  const page = base
    .replace('%%POSTER%%', () => poster)
    .replace('%%ASSETS%%', () => JSON.stringify(manifest === inline ? other : manifest))
    .replace('%%ENTRY%%', () => entry);
  assert(!/%%[A-Z_]+%%/.test(page));
  return page;
}
if (!baking)
  for (let i = 0; i < 6; i++) assert(web['reflections/view-' + i + '.webp'], 'Run npm run bake first');
const revision = process.env.SONGLING_REVISION;
if (revision) assert(/^[0-9a-f]{40}$/.test(revision), 'Invalid source revision');
const entry = render(web, '<script defer src="./game.js?v=' + hash(code) + '"></script>');
const online = revision
  ? entry.replace('</head>', '<meta name="songling-revision" content="' + revision + '"></head>')
  : entry;
const standalone = render(
  inline,
  '<script>' + code.replaceAll(/<\/script/gi, '<\\/script') + '</script>'
);
if (baking) {
  await save('artifacts/bake.html', standalone);
} else
  await Promise.all([
    save('dist/game.js', code),
    save('dist/index.html', online),
    save('dist/.nojekyll', ''),
    save('offline/index.html', standalone)
  ]);
console.log({
  initialBytes: bytes + Buffer.byteLength(code) + Buffer.byteLength(online),
  studioBytes: late,
  offlineBytes: Buffer.byteLength(standalone),
  bundle: hash(code)
});
