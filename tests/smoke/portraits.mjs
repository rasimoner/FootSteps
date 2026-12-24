/* The portraits of the career screens in a real browser: whoever can be seen is photographed in the game's own studio,
   the pictures are kept on the device, and a device that cannot draw shows ready-made ones.
   node --experimental-vm-modules tests/smoke/portraits.mjs [folder=dist] */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');

function newCareer() {
  const storage = new Map(), g = loadGame({ storage, quiet: true });
  g.run('S=fresh();S.matchSalt=424242;init();save()');
  return storage.get('msv4');
}

const server = await pagesServer(process.argv[2] || 'dist', { port: 0 }), save = newCareer(), launch = { executablePath: process.env.SMOKE_CHROMIUM || undefined };
const drawing = await chromium.launch({ ...launch, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function openCareer(browser, options) {
  const context = await browser.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, ...options }), page = await context.newPage();
  page.setDefaultTimeout(120000);
  page.errors = [];
  page.on('pageerror', error => page.errors.push(error.message));
  await page.addInitScript(career => localStorage.setItem('msv4', career), save);
  return page;
}

async function openTransfers(page) {
  await page.goto(server.url);
  await page.locator('.brand-opening').waitFor({ state: 'hidden' });
  await page.locator('.bottomnav [data-tab=transfer]').click();
  await page.locator('[data-action=showMarketProfile]').first().waitFor();
}

const inSight = page => page.locator('face-picture').evaluateAll(pictures => pictures.filter(picture => {
  const { top, bottom } = picture.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
}).map(picture => ({ face: picture.getAttribute('face'), source: picture.querySelector('img')?.src ?? null })));

async function untilAllAreThere(page) {
  await page.waitForFunction(() => [...document.querySelectorAll('face-picture')].every(picture => {
    const { top, bottom } = picture.getBoundingClientRect();
    return bottom <= 0 || top >= innerHeight || picture.querySelector('img')?.complete;
  }));
  return inSight(page);
}

const studioOpened = () => server.requests.some(url => url.includes('portrait-studio'));

async function takesAndKeepsThem() {
  const page = await openCareer(drawing);
  await openTransfers(page);
  assert.ok(await page.locator('face-picture').count() > 20);
  const taken = await untilAllAreThere(page);
  assert.ok(taken.length >= 2 && taken.every(({ source }) => source.startsWith('blob:')), JSON.stringify(taken));
  const waiting = await page.locator('face-picture:empty').count();
  assert.ok(waiting > 10, `${waiting} further down the list wait until they are looked at`);
  await page.locator('face-picture').last().scrollIntoViewIfNeeded();
  await untilAllAreThere(page);
  assert.ok(studioOpened());
  server.requests.length = 0;
  await openTransfers(page);
  const kept = await untilAllAreThere(page);
  assert.deepEqual(kept.map(({ face }) => face), taken.map(({ face }) => face));
  assert.ok(!studioOpened(), 'the next time the game opens the pictures are there already');
  await page.locator('.bottomnav [data-tab=squad]').click();
  assert.ok((await inSight(page)).every(({ source }) => /portraits\/face-\d\d\.webp$/.test(source)), 'the starting squad needs no studio');
  assert.deepEqual(page.errors, []);
}

async function doesWithoutOne() {
  const page = await openCareer(drawing);
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
    apply: (get, canvas, [kind, ...rest]) => (/webgl/.test(kind) ? null : Reflect.apply(get, canvas, [kind, ...rest])) }); });
  await openTransfers(page);
  assert.ok((await untilAllAreThere(page)).every(({ source }) => /portraits\/face-\d\d\.webp$/.test(source)));
  assert.deepEqual(page.errors, []);
}

try {
  await takesAndKeepsThem();
  await doesWithoutOne();
  console.log('ok   portraits: photographed when they are seen, kept on the device, ready-made without WebGL');
} finally {
  await drawing.close();
  await server.close();
}
