import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { showPitch } from './match-screen.mjs';

const require = createRequire(import.meta.url);
const { pausedStadiumPossession, pausedStadiumGoal } = require('../support/stadium-player-career.cjs');
const directory = process.env.NECK_PILOT_EVIDENCE || 'test-results/stadium-neck-pilot';
await mkdir(directory, { recursive: true });
const app = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false } });
await app.listen();
const origin = 'http://127.0.0.1:' + app.httpServer.address().port;
const cases = [
  { model: 'before', angle: 'close', fixture: pausedStadiumPossession() },
  { model: 'candidate', angle: 'close', fixture: pausedStadiumPossession() },
  { model: 'before', angle: 'portrait', fixture: pausedStadiumGoal() },
  { model: 'candidate', angle: 'portrait', fixture: pausedStadiumGoal() },
];

async function capture(page, { fixture, model, angle }) {
  const selector = angle === 'portrait' ? '&stadium-angle=portrait' : '';
  await page.goto(origin + '/FootSteps/?stadium-model=' + model + selector);
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  await showPitch(page, 'full');
  const peek = page.locator('[data-pause-look]');
  if (await peek.isVisible()) await peek.click();
  if (angle === 'close') {
    await page.locator('[data-scene-camera=close]').click();
    await page.waitForFunction(() => document.querySelector('[data-sim-scene]')?.dataset.simCameraMode === 'close');
    await page.waitForTimeout(1400);
    assert.equal(await page.locator('[data-scene-camera=close]').getAttribute('aria-pressed'), 'true');
  }
  const result = await page.locator('[data-sim-scene]').evaluate(node => ({
    tick: node.dataset.simTick, physicsTime: node.dataset.simPhysicsTime, camera: node.dataset.simCameraMode,
    fov: node.dataset.simCameraFov,
  }));
  assert.equal(Number(result.tick), fixture.tick);
  await page.screenshot({ path: `${directory}/${angle}-${model}.png` });
  return { model, angle, ...result };
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
    args: JSON.parse(process.env.NECK_PILOT_CHROMIUM_ARGS || '["--use-angle=swiftshader","--enable-unsafe-swiftshader"]') });
  const page = await browser.newPage({ viewport: { width: 1280, height: 590 }, hasTouch: true, isMobile: true });
  const errors = [], results = [];
  await page.addInitScript(saves => {
    const angle = new URLSearchParams(location.search).get('stadium-angle');
    localStorage.setItem('msv4', angle === 'portrait' ? saves.goal : saves.play);
  }, { play: cases[0].fixture.save, goal: cases[2].fixture.save });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  for (const item of cases) results.push(await capture(page, item));
  assert.equal(results[0].physicsTime, results[1].physicsTime);
  assert.equal(results[0].fov, results[1].fov);
  assert.equal(results[2].physicsTime, results[3].physicsTime);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ results, errors }));
} finally { await browser?.close(); await app.close(); }
