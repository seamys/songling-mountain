import { launch, collectErrors } from './browser.mjs';
import { preview } from './preview.mjs';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const remote = process.argv[2];
const server = remote
  ? { url: 'https://seamys.github.io/songling-play/?verify=' + remote, close() {} }
  : await preview();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errors = collectErrors(page);
const path = 'artifacts/' + (remote ? 'public-' : '') + 'journey';
await mkdir(path, { recursive: true });
await page.addInitScript(() => Object.defineProperty(navigator, 'getGamepads', { value: () => [] }));
page.setDefaultTimeout(15000);
const snap = async (name) => {
  await page.waitForTimeout(480);
  await page.screenshot({ path: path + '/' + name + '.jpg', quality: 92 });
  console.log(name);
};
const click = (selector) => page.click(selector);
const press = (k) => page.keyboard.press(k);
const stage = (n) =>
  page.waitForFunction((k) => JSON.parse(localStorage.getItem('songling.journey.v1'))?.step === k, n);
const size = (width, height) => page.setViewportSize({ width, height });
try {
  await page.goto(server.url, { timeout: 90000, waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#basecamp[open]', { timeout: 80000 });
  if (remote)
    assert.equal(await page.locator('meta[name=songling-revision]').getAttribute('content'), remote);
  await snap('title');
  await click('[data-panel=settings]');
  await snap('system');
  await click('button[data-pref=first][data-value=true]');
  await click('button[data-pref=quality][data-value=smooth]');
  await click('#restore-system');
  await size(390, 844);
  await snap('system-phone');
  await click('.bc-tabs [data-panel=guide]');
  await snap('help-phone');
  await press('Escape');
  await snap('title-phone');
  await size(1440, 810);
  await click('[data-start=tour]');
  await snap('home');
  await press('e');
  await stage(1);
  await press('e');
  await stage(2);
  await press('m');
  await snap('map');
  assert.equal(await page.evaluate(() => globalThis.document.activeElement.dataset.room), 'porch');
  await press('Enter');
  await page.waitForSelector('#plan', { state: 'hidden' });
  await press('e');
  await stage(3);
  await page.waitForTimeout(780);
  await snap('porch');
  await page.keyboard.down('w');
  await stage(4);
  await page.keyboard.up('w');
  await click('#objective-go');
  await click('.pl-stop[data-room=car]');
  await press('e');
  await stage(5);
  await snap('car');
  await page.keyboard.down('w');
  await stage(6);
  await page.keyboard.up('w');
  await page.keyboard.down('Space');
  await page.waitForTimeout(600);
  await page.keyboard.up('Space');
  await press('e');
  await stage(7);
  await click('#objective-go');
  await page.waitForSelector('body.airborne #flight:visible');
  await snap('fpv');
  await press('p');
  await snap('tuning');
  await press('Escape');
  await press('Space');
  await page.waitForSelector('#flight.running');
  await page.keyboard.down('w');
  await stage(8);
  await page.keyboard.up('w');
  await snap('first-gate');
  await press('Escape');
  await page.waitForSelector('#basecamp[open] .bc-trip');
  await snap('journal');
  await press('Escape');
  await click('[data-start=photo]');
  await snap('camera');
  const file = page.waitForEvent('download');
  await press('p');
  const photo = await file;
  await photo.saveAs(path + '/photo.png');
  await press('Escape');
  await page.waitForSelector('body.play:not(.airborne) #menu:visible');
  await press('F1');
  await snap('help');
  await press('Escape');
  await press('Escape');
  await page.waitForSelector('#basecamp', { state: 'hidden' });
  assert.deepEqual(errors, []);
  console.log(
    'Full guided journey passed',
    await page.evaluate(() => localStorage.getItem('songling.journey.v1'))
  );
} catch (e) {
  console.log(String(e).slice(0, 340), e.stack?.slice(-240), errors.slice(0, 3));
  console.log(await page.evaluate(() => globalThis.document.body.innerText.slice(0, 520)));
  await snap('failure');
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
