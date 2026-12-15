import { launch, collectErrors } from './browser.mjs';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = collectErrors(page);
  page.on('pageerror', (e) => console.error(String(e).slice(0, 160)));
  await page.goto(pathToFileURL('artifacts/bake.html').href, { timeout: 90000 });
  await page.waitForFunction(() => window.bakedFaces?.length === 6, null, { timeout: 90000 });
  const faces = await page.evaluate(() => window.bakedFaces);
  assert.deepEqual(errors, []);
  const data = faces.map((face) => {
    assert.ok(face.startsWith('data:image/webp;base64,'));
    const bytes = Buffer.from(face.split(',')[1], 'base64');
    assert.ok(bytes.length > 1000);
    return bytes;
  });
  await mkdir('assets/reflections', { recursive: true });
  for (const [i, bytes] of data.entries()) {
    await writeFile('assets/reflections/view-' + i + '.webp', bytes);
    console.log('reflection', i, bytes.length);
  }
} finally {
  await browser.close();
}
