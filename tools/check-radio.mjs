import assert from 'node:assert/strict';

// Replay the Pocket USB layout through the browser's Gamepad interface. Wait for
// rendered frames, since headless software rendering can be slower than a timer.
export async function checkRadio(page) {
  const set = (type, index, value) =>
    page.evaluate(
      async ([type, i, v]) => {
        const pad = window.testPads[0];
        if (type === 'a') pad.axes[i] = v;
        else pad.buttons[i] = { pressed: !!v, value: v };
        for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
      },
      [type, index, value]
    );
  const axis = (i, n) => set('a', i, n);
  const button = (i, n) => set('b', i, n);
  const press = async (i) => {
    await button(i, 1);
    await button(i, 0);
  };
  const idle = () => page.waitForSelector('#flight:not(.running)');
  const running = () => page.waitForSelector('#flight.running');
  const dialog = '#quad-config[open]';
  const close = () => page.waitForSelector(dialog, { state: 'hidden' });
  const equals = async (sel, value) => assert.equal(await page.inputValue(sel), value);
  await page.evaluate(() => {
    window.testPads = [
      {
        id: 'Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)',
        connected: true,
        index: 0,
        mapping: '',
        axes: [0.00537, 0.00049, -1, 0.00147, 1, -1, -1, 1],
        buttons: Array.from({ length: 24 }, (_, i) => ({ pressed: i === 1, value: i === 1 ? 1 : 0 }))
      }
    ];
  });
  await page.waitForFunction(() => document.getElementById('source').textContent.includes('Pocket'));
  await idle();
  assert.match(await page.textContent('#style'), /ACRO/);
  await axis(7, -1);
  assert.match(await page.textContent('#style'), /ANGLE/);
  await axis(4, -1);
  await axis(6, 0);
  assert.match(await page.textContent('#picture'), /模拟/);
  await axis(5, 0);
  await press(0);
  await page.waitForSelector(dialog);
  await axis(6, 1);
  await equals('#tune-brand', 'GEPRC');
  await axis(6, 0);
  await axis(5, 1);
  await page.waitForSelector('.tune-current[data-tune="aircraft"]');
  await axis(6, 1);
  await equals('#tune-aircraft', 'cinelog35');
  await axis(6, 0);
  await axis(6, 1);
  await equals('#tune-aircraft', 'vapor-x5');
  assert.match(await page.textContent('#tune-max'), /33\.6/);
  await press(0);
  await close();
  await idle();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('songling.fpv.profile.v1')).aircraft),
    'vapor-x5'
  );
  await press(0);
  await page.waitForSelector(dialog);
  await axis(1, -1);
  await axis(1, 0);
  await page.waitForSelector('.tune-current[data-tune="aircraft"]');
  await axis(0, -1);
  await axis(0, 0);
  await equals('#tune-aircraft', 'cinelog35');
  await axis(3, -1);
  await close();
  await axis(3, 0);
  await page.keyboard.press('k');
  await page.waitForSelector('#radio-bindings[open]');
  assert.equal(await page.locator('[data-input]').count(), 28);
  await equals('[data-source=arm]', 'a4');
  await page.click('[data-learn=up]');
  await axis(0, 1);
  await axis(0, 0);
  await equals('[data-source=up]', '');
  await press(3);
  await equals('[data-source=up]', 'b3');
  await page.click('#bind-save');
  await page.waitForSelector('#radio-bindings[open]', { state: 'hidden' });
  await axis(6, 0);
  await press(3);
  assert.equal(await page.textContent('#uptilt'), '32°');
  await axis(2, 0);
  await axis(4, 1);
  await idle();
  await axis(4, -1);
  await axis(2, -1);
  await axis(4, 1);
  await running();
  await axis(4, -1);
  await idle();
  await axis(4, 1);
  await running();
  await page.evaluate(() => {
    window.savedPad = window.testPads[0];
    window.testPads = [];
  });
  await idle();
  await page.evaluate(() => {
    window.testPads = [window.savedPad];
  });
  await page.waitForFunction(() => document.getElementById('source').textContent.includes('Pocket'));
  await idle();
  await axis(4, -1);
  await axis(4, 1);
  await running();
}
