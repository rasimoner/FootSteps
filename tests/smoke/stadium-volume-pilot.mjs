import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { showPitch } from './match-screen.mjs';

const require = createRequire(import.meta.url);
const { pausedStadiumPossession, pausedStadiumGoal } = require('../support/stadium-player-career.cjs');
const directory = process.env.NECK_PILOT_EVIDENCE || 'test-results/stadium-volume-pilot';
await mkdir(directory, { recursive: true });
const app = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false } });
await app.listen();
const origin = 'http://127.0.0.1:' + app.httpServer.address().port;
const comparison = process.env.STADIUM_COMPARE_PROPORTIONS === '1';
const anatomy = process.env.STADIUM_COMPARE_ANATOMY === '1';
const neck = process.env.STADIUM_COMPARE_NECK === '1';
const articulated = process.env.STADIUM_COMPARE_CERVICAL === '1';
const models = articulated ? ['neck-d', 'neck-rig'] : neck ? ['anatomy', 'neck-d'] : anatomy ? ['proportion', 'anatomy'] : comparison ? ['volume', 'proportion'] : ['original', 'candidate', 'volume'];
const play = pausedStadiumPossession(), goal = pausedStadiumGoal();
const cases = [
  ...models.map(model => ({ model, angle: 'close', fixture: play })),
  ...models.map(model => ({ model, angle: 'portrait', fixture: goal })),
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
  }, { play: cases[0].fixture.save, goal: cases[models.length].fixture.save });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  for (const item of cases) results.push(await capture(page, item));
  for (const group of [results.slice(0, models.length), results.slice(models.length)]) {
    assert.ok(group.every(item => item.physicsTime === group[0].physicsTime && item.fov === group[0].fov));
  }
  const geometry = await page.evaluate(async comparison => {
    const { footballerBody } = await import('/FootSteps/core/presentation/santra/footballer-body.js');
    const { preserveSantraBody, athleticProportions } = await import('/FootSteps/core/presentation/sim/santra-face-fit.js');
    const { default: rig } = await import('/FootSteps/core/presentation/santra/rig.json?import');
    return rig.styles.slice(0, -1).map((parts, style) => {
      const original = footballerBody(style, null, true).geometry;
      const updated = preserveSantraBody(original, { rig, style, tone: '#d1a389', proportions: comparison ? athleticProportions : undefined });
      let start = 0, unchanged = true, count = 0;
      for (const id of parts) {
        const part = rig.parts[id], end = start + part.rows.length * (part.segments + 1);
        if (part.bone !== 2) {
          const points = original.attributes.position.array.slice(start * 3, end * 3);
          unchanged &&= points.every((point, index) => point === updated.attributes.position.array[start * 3 + index]);
          count += (part.rows.length - 1) * part.segments * 6;
        }
        start = end;
      }
      return { unchanged, count, updated: updated.index.count, old: original.index.count };
    });
  }, comparison);
  assert.ok(geometry.every(item => item.unchanged && item.updated >= item.count && item.updated < item.old));
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ results, errors }));
} finally { await browser?.close(); await app.close(); }
