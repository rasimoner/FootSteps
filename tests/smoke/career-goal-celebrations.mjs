import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';
import { showPitch } from './match-screen.mjs';

const require = createRequire(import.meta.url);
const { recordedGoalReplayCareer } = require('../support/scene-careers.cjs');
const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const evidence = process.env.CELEBRATION_EVIDENCE;
const errors = [];

async function openScenario(kind) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [
      { name: 'msv4', value: recordedGoalReplayCareer(kind) },
    ] }] } });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.url);
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  await showPitch(page, 'full');
  await page.locator('[data-scene-pause]').click();
  return { page, context };
}

async function pauseAtScene(page, kind) {
  await page.waitForFunction(expected => {
    const scene = document.querySelector('[data-sim-scene]');
    if (scene?.dataset.simGoalCelebration !== expected) return false;
    const now = Number(scene.dataset.simPhysicsTime);
    scene.dataset.testCelebrationStart ??= String(now);
    if (now - Number(scene.dataset.testCelebrationStart) < .54) return false;
    scene.querySelector('[data-scene-pause]').click();
    return true;
  }, kind, { timeout: 60000 });
}

async function verifyScene(kind) {
  const { page, context } = await openScenario(kind);
  try {
    await pauseAtScene(page, kind);
    const field = page.locator('[data-sim-scene]');
    assert.equal(await field.getAttribute('data-sim-goal-celebration'), kind);
    const menu = page.locator('[data-scene-pause-menu]');
    await menu.locator('[data-pause-look]').click();
    if (evidence) await page.screenshot({ path: `${evidence}/${kind}.png` });
    await page.locator('[data-scene-pause]').click();
    await page.waitForFunction(() => {
      const scene = document.querySelector('[data-sim-scene]');
      if (scene?.dataset.simCrowdCutaway !== 'away') return false;
      const skip = scene.querySelector('.sim-celebration-skip');
      if (!skip || skip.hidden) return false;
      skip.click();
      return true;
    });
    await page.getByRole('button', { name: 'Tekrarı atla' }).tap();
    await page.waitForFunction(() => document.querySelector('[data-sim-scene]').dataset.simReplaying === 'false');
    assert.equal(await field.getAttribute('data-sim-goal-celebration'), '');
    assert.equal(await field.getAttribute('data-sim-crowd-cutaway'), '');
    console.log(`ok: ${kind}, correct away crowd and separate skips`);
  } catch (error) {
    console.error(kind, await page.locator('[data-sim-scene]').evaluate(element => ({ ...element.dataset })), errors);
    throw error;
  } finally {
    await context.close();
  }
}

try {
  if (evidence) await mkdir(evidence, { recursive: true });
  for (const kind of ['fist-pump', 'retrieve', 'knee-slide']) await verifyScene(kind);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
