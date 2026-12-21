import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const require = createRequire(import.meta.url);
const { loadGame } = require('../support/game.cjs');
const game = loadGame({ quiet: true });
game.run('S=fresh();init();S.matchSalt=73;startMatch()');
for (let n = 0; n < 5000 && !game.api.S.highlights.some(h => h.recording?.scene?.match); n++) {
  if (game.api.M.requiredSubstitution) {
    const incoming = game.api.eligibleSubstitutes()[0];
    if (incoming) game.api.queueExperimentalSubstitution({ outId: game.api.M.requiredSubstitution.playerId, inId: incoming.id });
  }
  if (game.api.M.pause) game.api.resumeLive();
  if (game.api.M.finished) break;
  game.api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
}
const highlight = game.api.S.highlights.find(h => h.recording?.scene?.match);
assert.ok(highlight, 'a natural match produced a real archived event');
game.api.setMatch(null); game.api.save();
const save = game.storage.get('msv4');

const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];

async function openArchive(page) {
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.url + 'manifest.json');
  await page.evaluate(value => localStorage.setItem('msv4', value), save);
  await page.goto(server.url);
  await page.locator('.brand-opening').waitFor({ state: 'hidden', timeout: 20000 });
  await page.locator('.bottomnav [data-action=goMain][data-tab=squad]').click();
  await page.locator('[data-action=showHighlights]').first().click();
  await watch(page);
}

async function watch(page) {
  await page.locator(`[data-action=watchHighlight][data-id="${highlight.id}"]`).click();
}

async function waitForPlayback(page) {
  await page.waitForFunction(() => document.querySelector('[data-recorded-play]')?.textContent === 'Duraklat', null, { timeout: 120000 });
  assert.equal(await page.locator('[data-archive-view]').getAttribute('data-archive-view'), '3d');
  assert.equal(await page.locator('[data-recorded-pitch]').isVisible(), false);
  assert.equal(await page.locator('[data-recorded-speed]').textContent(), '0,35×');
}

async function checkViewport(page, size) {
  await page.setViewportSize(size);
  const canvas = page.locator('[data-recorded-canvas]');
  await page.waitForFunction(({ width, height }) => {
    const c = document.querySelector('[data-recorded-canvas]');
    return c.clientWidth === width && c.clientHeight === height && c.width >= width && c.height >= height;
  }, size);
  assert.deepEqual(await canvas.boundingBox(), { x: 0, y: 0, ...size });
  for (const control of await page.locator('[data-recorded-close],[data-recorded-camera],[data-recorded-seek],[data-recorded-play],[data-recorded-reset],[data-recorded-speed],[data-recorded-3d]').all()) {
    const box = await control.boundingBox();
    assert.ok(box && box.x >= -.5 && box.y >= -.5 && box.x + box.width <= size.width + .5 && box.y + box.height <= size.height + .5);
  }
}

async function scrub(page) {
  const seek = page.locator('[data-recorded-seek]'), rect = await seek.boundingBox();
  const cd = await page.context().newCDPSession(page);
  const y = rect.y + rect.height / 2;
  const touch = (type, fraction) => cd.send('Input.dispatchTouchEvent', {
    type, touchPoints: fraction == null ? [] : [{ x: rect.x + fraction * rect.width, y }],
  });
  await touch('touchStart', .25); await touch('touchMove', .65); await touch('touchEnd');
  const value = Number(await seek.inputValue()), max = Number(await seek.getAttribute('max'));
  assert.ok(value > max * .5 && value < max * .8, 'touch timeline moves to the requested recording time');
  await page.waitForTimeout(250);
  assert.equal(Number(await seek.inputValue()), value, 'scrubbing holds the selected frame');
  const camera = page.locator('[data-recorded-camera=player]');
  await camera.click(); assert.equal(await camera.getAttribute('aria-pressed'), 'true');
  assert.equal(Number(await seek.inputValue()), value, 'camera switching does not advance the recording');
}

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await openArchive(page); await waitForPlayback(page); await page.locator('[data-recorded-play]').click();
  await checkViewport(page, { width: 390, height: 844 }); await scrub(page);
  await checkViewport(page, { width: 844, height: 390 }); await scrub(page);
  await page.locator('[data-recorded-close]').click();
  await page.waitForSelector('#app h1:text("Highlight arşivi")');
  assert.equal(await page.locator('[data-archive-view]').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('hl-replay-lock')), false);
  await watch(page); await waitForPlayback(page); assert.equal(await page.locator('[data-archive-view]').count(), 1);
  await page.locator('[data-recorded-close]').click(); await page.close();

  const fallback = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return /webgl/i.test(kind) ? null : Reflect.apply(original, this, [kind, ...args]);
    };
  });
  await openArchive(fallback);
  await fallback.waitForFunction(() => document.querySelector('[data-archive-view]')?.dataset.archiveView === '2d', null, { timeout: 120000 });
  assert.equal(await fallback.locator('[data-recorded-pitch]').isVisible(), true);
  assert.equal(await fallback.locator('[data-recorded-play]').isEnabled(), true);
  assert.match(await fallback.locator('[data-recorded-scene-status]').textContent(), /3D açılamadı/);
  await fallback.locator('[data-recorded-close]').click(); await fallback.close();
  assert.deepEqual(errors, []);
  console.log('Actual archived replay: default 3D, full portrait/landscape, touch seek, camera, back/reopen, WebGL fallback passed.');
} finally { await browser.close(); await server.close(); }
