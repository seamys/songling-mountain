import { launch, collectErrors } from './browser.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const browser = await launch();
async function run() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = collectErrors(page);
  page.on('pageerror', (e) => console.error(e.message.slice(0, 180)));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('Terrain worker unavailable'))
      console.error(m.text().slice(0, 160));
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    window.framesBench = [];
    let last;
    const loop = (t) => {
      if (document.body?.classList.contains('play') && last) {
        window.startMark ??= performance.now();
        window.framesBench.push(t - last);
      }
      last = t;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const url = process.argv.slice(2).find((v) => !v.startsWith('--')) || 'offline/index.html';
  await page.goto(/^http/.test(url) ? url : pathToFileURL(url).href, { timeout: 90000 });
  await page.waitForFunction(() => window.startMark, {}, { timeout: 90000 });
  if (await page.locator('#basecamp[open]').count()) await page.click('[data-start=explore]');
  if (!process.argv.includes('--startup')) await page.waitForTimeout(4200);
  const timing = await page.evaluate(() => ({
    marks: Object.fromEntries(
      performance.getEntriesByType('mark').map((m) => [m.name, Math.round(m.startTime)])
    ),
    firstActiveFrame: Math.round(window.startMark),
    terrain: Math.round(performance.getEntriesByName('terrain-ready')[0]?.startTime || 0),
    renderer: document.getElementById('view').getContext('webgl2').getParameter(0x1f01)
  }));
  console.log(timing);
  if (process.argv.includes('--startup')) {
    assert.deepEqual(errors, []);
    return;
  }
  async function measure(name) {
    await page.evaluate(() => {
      window.framesBench = [];
    });
    await page.waitForTimeout(4300);
    console.log(
      name,
      await page.evaluate(() => {
        const a = window.framesBench.sort((a, b) => a - b);
        return {
          frames: a.length,
          avgFps: +((a.length * 1000) / a.reduce((s, t) => s + t, 0)).toFixed(1),
          p50Ms: +a[Math.floor(a.length * 0.5)].toFixed(1),
          p95Ms: +a[Math.floor(a.length * 0.95)].toFixed(1)
        };
      })
    );
  }
  await measure('living room');
  await page.keyboard.press('g');
  await page.waitForTimeout(400);
  await page.keyboard.press('1');
  await page.keyboard.press('Space');
  await page.waitForTimeout(3900);
  await measure('lake');
  if (process.argv.includes('--courses')) {
    for (const n of ['4', '5', '6']) {
      await page.keyboard.press('r');
      await page.keyboard.press(n);
      await page.keyboard.press('Space');
      await page.waitForSelector('body.airborne #flight.running');
      await page.waitForTimeout(3500);
      await measure('course ' + n);
    }
  }
  assert.deepEqual(errors, []);
}
try {
  await run();
} finally {
  await browser.close();
}
