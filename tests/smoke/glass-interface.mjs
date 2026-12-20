import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const server = await pagesServer('dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined });

async function touchDriver(context, page) {
  const client = await context.newCDPSession(page);
  return (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
}

async function center(button) {
  const box = await button.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
}

async function checkNavigation(context, page) {
  const nav = page.locator('.bottomnav');
  const tab = name => nav.locator(`button[data-tab="${name}"]`);
  const start = await center(tab('home')), end = await center(tab('transfer'));
  const touch = await touchDriver(context, page);
  await touch('touchStart', [start]);
  await touch('touchMove', [end]);
  assert.equal(await tab('home').getAttribute('aria-current'), 'page');
  assert.ok(await nav.getAttribute('data-glass-press') !== null);
  assert.ok(await tab('transfer').getAttribute('data-glass-hover') !== null);
  await touch('touchEnd', []);
  await page.waitForSelector('[data-tab=transfer][aria-current=page]');
  await tab('league').tap();
  await page.waitForSelector('[data-tab=league][aria-current=page]');
  await touch('touchStart', [await center(tab('league'))]);
  await touch('touchMove', [await center(tab('squad'))]);
  await touch('touchCancel', []);
  assert.equal(await tab('league').getAttribute('aria-current'), 'page');
  await tab('squad').press('Enter');
  await page.waitForSelector('[data-tab=squad][aria-current=page]');
}

async function checkConfirmation(page) {
  await page.getByRole('button', { name: 'Ayarlar', exact: true }).tap();
  await page.getByRole('button', { name: 'Kariyeri Sıfırla', exact: true }).tap();
  const popup = page.getByRole('dialog', { name: 'Kariyeri sıfırla', exact: true });
  assert.ok(await popup.isVisible());
  assert.match(await popup.innerText(), /kalıcı olarak silinecek/);
  await popup.getByRole('button', { name: 'Vazgeç' }).tap();
  await popup.waitFor({ state: 'hidden' });
  assert.ok(await page.evaluate(() => !!localStorage.getItem('msv4')));
  await page.getByRole('button', { name: 'Kariyeri Sıfırla', exact: true }).tap();
  await popup.getByRole('button', { name: 'Kariyeri sıfırla', exact: true }).tap();
  await page.getByRole('button', { name: 'Yeni Kariyer' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('msv4')), null);
}

try {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.url);
    await page.getByRole('button', { name: 'Yeni Kariyer' }).tap();
    await page.locator('.bottomnav[data-glass-ready]').waitFor();
    await checkNavigation(context, page);
    await checkConfirmation(page);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`ok   ${viewport.width}px: touch, drag release, cancellation, keyboard, and career confirmation`);
  }
} finally {
  await browser.close();
  await server.close();
}
