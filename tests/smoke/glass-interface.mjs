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

async function paintFrame(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
}

async function sampleDrag({ page, nav, lens, touch }) {
  const errors = [];
  for (const name of ['league', 'plan', 'transfer', 'squad', 'plan', 'league']) {
    const tab = nav.locator(`button[data-tab="${name}"]`);
    const point = await center(tab);
    await touch('touchMove', [point]);
    await paintFrame(page);
    const box = await lens.boundingBox();
    errors.push(Math.abs(box.x + box.width / 2 - point.x));
    assert.equal(await nav.locator('[data-tab=home]').getAttribute('aria-current'), 'page');
    assert.notEqual(await tab.getAttribute('data-glass-hover'), null);
    assert.ok(await tab.evaluate(button => Number(button.style.getPropertyValue('--glass-tab-energy')) > 0.98));
    if (process.env.GLASS_SHOT && name === 'plan') await page.screenshot({ path: '/tmp/glass-pressed-' + page.viewportSize().width + '.png' });
  }
  return Math.max(...errors);
}

async function checkDirectTracking(context, page) {
  const nav = page.locator('.bottomnav');
  const lens = nav.locator('.glass-nav-lens');
  const tab = name => nav.locator(`button[data-tab="${name}"]`);
  const touch = await touchDriver(context, page);
  await touch('touchStart', [await center(tab('home'))]);
  const peak = await sampleDrag({ page, nav, lens, touch });
  await touch('touchEnd', []);
  await page.waitForSelector('[data-tab=league][aria-current=page]');
  await paintFrame(page);
  const release = await lens.boundingBox(), target = await center(tab('league'));
  const releaseError = Math.abs(release.x + release.width / 2 - target.x);
  console.log(`  peak direct drag error: ${peak.toFixed(2)} CSS px; release error: ${releaseError.toFixed(2)} CSS px`);
  assert.ok(releaseError <= 3, 'No recoil to previous tab after release');
  assert.ok(peak <= 3, 'The lens must track the finger within one painted frame');
  if (process.env.GLASS_SHOT) await page.screenshot({ path: '/tmp/glass-release-' + page.viewportSize().width + '.png' });
  await tab('home').tap();
  await page.waitForSelector('[data-tab=home][aria-current=page]');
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
    await page.locator('.brand-opening').waitFor({ state: 'hidden' });
    await page.locator('.bottomnav[data-glass-ready]').waitFor();
    await checkDirectTracking(context, page);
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
