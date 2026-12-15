import { launch, collectErrors } from './browser.mjs';
import { checkRadio } from './check-radio.mjs';
import { preview } from './preview.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const out = 'artifacts';
await mkdir(out, { recursive: true });
const browser = await launch();
const server = await preview();
async function checkQuadProfile(page, wait) {
  const panel = page.locator('dialog#quad-config[open]');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('songling.fpv.profile.v1')));
  const defaults = { size: 5, cells: 6, capacity: 1400, tilt: 6, fov: 83, rate: 534, expo: 42 };

  await page.click('#configure');
  await panel.locator('button[data-key="size"][data-value="7"]').click();
  await panel.locator('button[data-key="cells"][data-value="8"]').click();
  await panel.locator('#tune-capacity').fill('2800');
  await panel.locator('#tune-tilt').fill('25');
  await panel.locator('#tune-fov').fill('100');
  await panel.locator('#tune-save').click();
  await panel.waitFor({ state: 'hidden' });
  await wait('#uptilt', '25°');
  const custom = { ...defaults, size: 7, cells: 8, capacity: 2800, tilt: 25, fov: 100 };
  assert.deepEqual(await saved(), custom);

  await page.keyboard.press('p');
  assert.equal(await panel.locator('#tune-fov').inputValue(), '100');
  await panel.locator('#tune-tilt').fill('12');
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  await wait('#uptilt', '25°');
  assert.deepEqual(await saved(), custom);

  await page.click('#configure');
  await panel.locator('#tune-brand').selectOption('iFlight');
  await panel.locator('#tune-aircraft').selectOption('chimera7-eco');
  await panel.locator('[data-key="pal"][data-value="true"]').click();
  await panel.locator('[data-key="pad"][data-value="1"]').click();
  await panel.locator('#tune-save').click();
  await page.waitForSelector('body.pal [data-pad="1"][aria-pressed="true"]');
  assert.equal((await saved()).aircraft, 'chimera7-eco');
  await page.click('#configure');
  await panel.locator('[data-key="level"][data-value="0"]').click();
  await panel.locator('[data-key="pal"][data-value="false"]').click();
  await panel.locator('#tune-default').click();
  await panel.locator('#tune-save').click();
  await panel.waitFor({ state: 'hidden' });
  await wait('#uptilt', '6°');
  assert.deepEqual(await saved(), defaults);
}

async function exercise(offline) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const name = offline ? 'offline' : 'pages';
  page.setDefaultTimeout(90000);
  const errors = collectErrors(page);
  const assets = [];
  const external = [];
  page.on('request', (req) => {
    const url = req.url();
    if (/^https?:/.test(url) && !url.startsWith(server.url)) external.push(url.slice(0, 120));
    if (url.includes('/study/room-')) assets.push(url);
  });
  page.on('console', (m) => {
    if (m.text().includes('Terrain worker unavailable')) errors.push(m.text());
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'getGamepads', { value: () => window.testPads || [] })
  );
  const press = (k) => page.keyboard.press(k);
  const wait = (selector, value) =>
    page.waitForFunction(
      ([s, v]) => document.querySelector(s)?.textContent.includes(v),
      [selector, value]
    );
  async function snap(tag) {
    await page.screenshot({ path: out + '/' + tag + '.jpg', quality: 94 });
    assert.deepEqual(errors, []);
  }
  try {
    await page.goto(offline ? pathToFileURL('offline/index.html').href : server.url);
    await page.waitForFunction(
      () =>
        performance.getEntriesByName('game-ready').length > 0 ||
        document.getElementById('state')?.innerText.includes('失败')
    );
    assert.deepEqual(errors, []);
    await page.click('[data-start=explore]');
    async function travel(id) {
      await press('m');
      await page.click('.pl-stop[data-room="' + id + '"]');
    }
    await wait('#verb', '坐下');
    assert.equal(assets.length, 0);
    console.log(name, 'ready. No studio requests at spawn.');
    if (!offline) {
      await snap('home');
      await press('v');
      await wait('#pov', '第三人称');
      await press('v');
      await wait('#pov', '第一人称');
      await press('e');
      await wait('#verb', '起身');
      await press('e');
      await wait('#verb', '坐下');
      await travel('bed');
      await wait('#verb', '躺下休息');
      await press('e');
      await wait('#verb', '起身');
      await press('e');
      await wait('#verb', '躺下休息');
      console.log(name, 'camera, chair and bed OK');
    }
    await travel('office');
    await page.waitForFunction(() => performance.getEntriesByName('studio-ready').length > 0);
    await page.waitForTimeout(450);
    assert.equal(assets.length, offline ? 0 : 4);
    console.log(name, 'studio ready');
    if (offline) {
      await press('g');
      await wait('#lap', '0/10');
      await press('Escape');
    } else {
      await snap('office');
      await travel('car');
      await wait('#verb', '上车驾驶');
      await press('e');
      await wait('#place', '山路驾驶');
      await press('e');
      await wait('#verb', '上车驾驶');
      console.log(name, 'car OK');
      await press('g');
      await page.waitForSelector('#flight:visible');
      await press('1');
      await wait('#lap', '0/10');
      await snap('race');
      await press('f');
      await page.waitForFunction(() => document.getElementById('view').clientWidth === 960);
      await press('f');
      await page.waitForFunction(() => document.getElementById('view').clientWidth === 1280);
      const pictures = new Set();
      for (let i = 0; i < 3; i++) {
        const label = await page.textContent('#picture');
        pictures.add(label);
        await press('b');
        await page.waitForFunction((v) => document.querySelector('#picture').textContent !== v, label);
      }
      assert.equal(pictures.size, 3);
      await checkQuadProfile(page, wait);
      console.log(name, 'aircraft settings saved, cancelled and reset');
      await press('Space');
      await wait('#flight-time', '00:01');
      await snap('lake');
      // F11 belongs to the browser even when the flight controller has focus.
      assert.equal(
        await page.evaluate(() =>
          document.activeElement.dispatchEvent(
            new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'F11', code: 'F11' })
          )
        ),
        true
      );
      await page.keyboard.down('w');
      await wait('#lap', '1/10');
      await page.keyboard.up('w');
      await snap('pass');
      const firstTime = await page.textContent('#flight-time');
      await page.keyboard.down('c');
      await page.waitForFunction(() => parseFloat(document.getElementById('agl').textContent) < 0.3);
      await page.waitForTimeout(450);
      await page.keyboard.up('c');
      await page.keyboard.down('Shift');
      await page.waitForFunction(() => parseFloat(document.getElementById('agl').textContent) > 4);
      await page.keyboard.up('Shift');
      assert.equal(await page.textContent('#lap'), '1/10');
      assert.ok((await page.textContent('#flight-time')) > firstTime);
      console.log(name, 'F11 passed through, water contact and takeoff preserved the race');
      await press('p');
      await page.waitForSelector('dialog#quad-config[open]');
      await page.waitForSelector('#flight:not(.running)', { state: 'attached' });
      const pausedAt = await page.textContent('#flight-time');
      assert.notEqual(pausedAt, '00:00');
      // The timer displays whole seconds. Wait through one complete tick.
      await page.waitForTimeout(1100);
      await press('Escape');
      await page.waitForSelector('dialog#quad-config[open]', { state: 'hidden' });
      await page.waitForSelector('body.airborne #flight:not(.running) #configure:visible');
      assert.equal(await page.textContent('#flight-time'), pausedAt);
      assert.equal(await page.textContent('#lap'), '1/10');
      console.log(name, 'video link, checkpoint and in-flight settings pause OK');
      for (const [level, count, view] of [
        [2, 12, 'treetops'],
        [3, 15, 'dome'],
        [4, 16, 'harbor'],
        [5, 18, 'bridge'],
        [6, 19, 'sawmill']
      ]) {
        await press(String(level));
        await wait('#lap', '0/' + count);
        await press('Space');
        await wait('#flight-time', '00:01');
        await snap(view);
        await press('Space');
      }
      await press('0');
      await page.waitForSelector('.pad-row:visible');
      await checkRadio(page);
      console.log(name, 'Pocket switches, preset selection, cancel, learning and reconnect OK');
      await page.evaluate(() => (window.testPads = []));
      await page.waitForSelector('#flight:not(.running)');
      await wait('#source', '键盘');
      await press('j');
      await page.waitForSelector('#rx-title:visible');
      await press('Escape');
      await page.waitForSelector('#rx-title:visible', { state: 'hidden' });
      await press('Escape');
      await page.waitForSelector('body.play:not(.airborne) #lens:visible');
      await page.click('#lens');
      await page.locator('#nav button').nth(3).click();
      await page.waitForTimeout(600);
      await snap('study');
      await page.click('#resume');
      assert.equal(assets.length, 4);
    }
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log(name, 'PASS');
  } catch (err) {
    console.error(name, errors.slice(0, 3));
    console.error(
      await page
        .evaluate(() =>
          Object.fromEntries(
            ['state', 'place', 'verb', 'lap', 'flight-time', 'source'].map((id) => [
              id,
              document.getElementById(id)?.textContent
            ])
          )
        )
        .catch(() => null)
    );
    await page.screenshot({ path: out + '/failed-' + name + '.jpg' }).catch(() => {});
    throw err;
  } finally {
    await page.close();
  }
}
try {
  await exercise(false);
  await exercise(true);
} finally {
  server.close();
  await browser.close();
}
