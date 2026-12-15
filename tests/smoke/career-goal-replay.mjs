import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const require = createRequire(import.meta.url);
const { recordedGoalReplayCareer } = require('../support/scene-careers.cjs');
const fixture = recordedGoalReplayCareer();
const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];

async function openMatch(context) {
  const page = await context.newPage();
  page.on('pageerror', error => problems.push(error.message));
  await page.goto(server.url);
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  await page.locator('[data-scene-full]').click();
  await page.locator('[data-scene-pause]').click();
  return page;
}

async function assertReplay(page, skipCelebration) {
  const panel = page.locator('.sim-replay'), root = page.locator('[data-sim-scene]');
  await panel.waitFor({ state: 'visible', timeout: 45000 });
  assert.match(await panel.locator('.sim-replay-heading').textContent(), /GOL TEKRARI/);
  const tick = Number(await root.getAttribute('data-sim-tick'));
  const score = await root.locator('[data-scene-score]').textContent();
  const clock = await root.locator('[data-scene-clock]').textContent();
  assert.equal(await root.getAttribute('data-sim-crowd-cutaway'), '');
  assert.equal(await root.getAttribute('data-sim-replaying'), 'true');
  await page.waitForFunction(() => parseFloat(document.querySelector('.sim-replay-track i').style.width) > 5);
  assert.equal(Number(await root.getAttribute('data-sim-tick')), tick);
  assert.equal(await root.locator('[data-scene-score]').textContent(), score);
  assert.equal(await root.locator('[data-scene-clock]').textContent(), clock);
  if (skipCelebration) await page.getByRole('button', { name: 'Tekrarı atla' }).tap();
  await panel.waitFor({ state: 'hidden', timeout: 15000 });
  await page.waitForFunction(before => Number(document.querySelector('[data-sim-scene]').dataset.simTick) > before, tick);
  assert.equal(await root.locator('[data-scene-score]').textContent(), score);
  assert.equal(await root.getAttribute('data-sim-crowd-cutaway'), '');
}

async function replayScenario(skipCelebration) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: fixture }] }] } });
  try {
    const page = await openMatch(context);
    if (skipCelebration) await page.getByRole('button', { name: 'Gol ve tribün sevincini atla' }).tap({ timeout: 45000 });
    await assertReplay(page, skipCelebration);
    console.log(`ok: ${skipCelebration ? 'separate touch skip buttons' : 'automatic replay and natural return'}`);
  } finally {
    await context.close();
  }
}

try {
  await replayScenario(true);
  await replayScenario(false);
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
  await server.close();
}
