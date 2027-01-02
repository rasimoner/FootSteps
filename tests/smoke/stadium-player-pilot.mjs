import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { showPitch } from './match-screen.mjs';

const require = createRequire(import.meta.url);
const fixture = require('../support/stadium-player-career.cjs').pausedStadiumGoal();
const directory = process.env.STADIUM_PILOT_EVIDENCE || 'test-results/stadium-player-pilot';
await mkdir(directory, { recursive: true });
const app = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false } });
await app.listen();
const origin = 'http://127.0.0.1:' + app.httpServer.address().port;
const variants = [{ angle: 'tv', model: 'candidate' }, { angle: 'goal', model: 'candidate' }, { angle: 'goal', model: 'released' }];
const args = process.env.STADIUM_PILOT_CHROMIUM_ARGS
  ? JSON.parse(process.env.STADIUM_PILOT_CHROMIUM_ARGS)
  : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function stageStill(page, { angle, model }) {
  await page.goto(origin + '/FootSteps/?stadium-angle=' + angle + '&stadium-model=' + model);
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  await showPitch(page, 'full');
  const peek = page.locator('[data-pause-look]');
  if (angle === 'goal') await pauseOnCelebration(page);
  if (await peek.isVisible()) await peek.click();
  const screenshot = await page.screenshot({ path: `${directory}/${angle}-${model}.png` });
  const football = await page.locator('[data-sim-scene]').evaluate(node => ({
    tick: node.dataset.simTick, physicsTime: node.dataset.simPhysicsTime, fov: node.dataset.simCameraFov,
    score: node.querySelector('[data-scene-score]').textContent, celebration: node.dataset.simGoalCelebration,
  }));
  assert.equal(football.celebration !== '', angle === 'goal');
  assert.equal(Number(football.tick), fixture.tick);
  assert.ok(screenshot.length > 10000);
  return football;
}

// The match waits while a goal is celebrated: the picture moves on, the tick does not.
async function pauseOnCelebration(page) {
  await page.evaluate(() => document.querySelector('[data-action="resumeLive"]').click());
  await page.waitForFunction(() => {
    if (document.querySelector('[data-sim-scene]')?.dataset.goalShow !== 'celebration') return false;
    document.querySelector('[data-action="pauseLive"]').click();
    return true;
  });
}

function assertSameFootball([tv, goal, released]) {
  for (const row of [goal, released]) {
    assert.equal(row.tick, tv.tick);
    assert.equal(row.score, tv.score);
  }
  assert.notEqual(tv.fov, goal.fov);
}

async function openStage(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 590 }, hasTouch: true, isMobile: true });
  const errors = [], modelRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => {
    if (/fictional-head-pilot\.json(?:\?|$)/.test(request.url())) modelRequests.push(request.url());
  });
  await page.addInitScript(saved => localStorage.setItem('msv4', saved), fixture.save);
  return { page, errors, modelRequests };
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined, args });
  const { page, errors, modelRequests } = await openStage(browser);
  const evidence = [];
  for (const variant of variants) {
    const previous = modelRequests.length;
    evidence.push(await stageStill(page, variant));
    assert.equal(modelRequests.length > previous, variant.model === 'candidate');
  }
  assertSameFootball(evidence);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ evidence, errors }));
} finally { await browser?.close(); await app.close(); }
