import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
export async function launch() {
  const candidates = [
    process.env.CHROME_PATH,
    chromium.executablePath(),
    process.env.PROGRAMFILES && process.env.PROGRAMFILES + '/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
  ];
  return chromium.launch({
    executablePath: candidates.find((p) => p && existsSync(p)),
    headless: true,
    args:
      process.platform === 'win32'
        ? ['--enable-gpu', '--use-angle=d3d11']
        : ['--enable-unsafe-swiftshader']
  });
}
export function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 1400));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  return errors;
}
