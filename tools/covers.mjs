// Capture the title screen scenery directly from the game's photo mode.
import { launch, collectErrors } from './browser.mjs';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = collectErrors(page);
  const client = await page.context().newCDPSession(page);
  await page.goto(pathToFileURL('offline/index.html').href + '#explore', { timeout: 90000 });
  await page.waitForFunction(() => performance.getEntriesByName('game-ready').length > 0, null, {
    timeout: 90000
  });
  await page.click('#lens');
  await mkdir('assets/title', { recursive: true });
  for (const [i, name] of [
    [0, 'house'],
    [10, 'lounge'],
    [1, 'road'],
    [20, 'harbor'],
    [6, 'peak']
  ]) {
    await page
      .locator('#nav button')
      .nth(i)
      .evaluate((b) => b.click());
    await page.keyboard.press('h');
    await page.waitForTimeout(600);
    const { data } = await client.send('Page.captureScreenshot', { format: 'webp', quality: 82 });
    await writeFile('assets/title/' + name + '.webp', Buffer.from(data, 'base64'));
    console.log(name, Math.round(data.length * 0.75));
    await page.keyboard.press('h');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
