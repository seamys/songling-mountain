import { launch, collectErrors } from './browser.mjs';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const name = process.argv[2] || 'current';
assert.match(name, /^[a-z0-9-]+$/);
const folder = 'artifacts/' + name;
await mkdir(folder, { recursive: true });
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  const errors = collectErrors(page);
  await page.goto(pathToFileURL('offline/index.html').href, { timeout: 90000 });
  await page.waitForFunction(() => performance.getEntriesByName('game-ready').length > 0, null, {
    timeout: 60000
  });
  await page.click('[data-start=explore]');
  await page.click('#lens');
  async function snap(tag, delay = 360) {
    await page.waitForTimeout(delay);
    await page.screenshot({ path: folder + '/' + tag + '.jpg', quality: 96 });
    console.log(tag);
    assert.deepEqual(errors, []);
  }
  for (const [i, tag] of [
    [5, 'village'],
    [4, 'shore'],
    [6, 'summit'],
    [0, 'house'],
    [1, 'drive'],
    [8, 'woods'],
    [11, 'dining'],
    [16, 'desk'],
    [17, 'road'],
    [18, 'lane'],
    [19, 'landing']
  ]) {
    await page.locator('#nav button').nth(i).click();
    await page.keyboard.press('h');
    await snap(tag);
    await page.keyboard.press('h');
  }
  await page.click('#resume');
  await page.keyboard.press('g');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.getElementById('flight-time').textContent === '00:01');
  await snap('osd', 60);
  await page.keyboard.press('h');
  await snap('navigation');
  await page.keyboard.press('f');
  await snap('pal');
  await page.keyboard.press('f');
  await page.keyboard.press('h');
  await snap('clean');
} finally {
  await browser.close();
}
