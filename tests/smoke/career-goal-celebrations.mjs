import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';
import { showPitch } from './match-screen.mjs';

/* After a goal: one we concede is cheered without asking anybody and passed with the button on the screen; after the player's own he says
   with a swipe how his scorer celebrates, and passes the rest with the button he passes the ball with. */
const require = createRequire(import.meta.url);
const { recordedGoalReplayCareer } = require('../support/scene-careers.cjs');
const OWN_GOAL_SAVE = new URL('../../tools/preview/page/saves/choose-your-celebration.json', import.meta.url);
const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const evidence = process.env.CELEBRATION_EVIDENCE, errors = [];
const STEP_MILLISECONDS = 50, PAUSE_MILLISECONDS = 500, LONGEST_STEPS = 600, SLOWEST_ANSWER_MILLISECONDS = 2000;

async function openMatch(save) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: save }] }] } });
  const page = await context.newPage();
  await page.clock.install();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.url);
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  await showPitch(page, 'full');
  return { page, context };
}

/* However slowly this browser draws, a part is not over before the next tap: the clock is held and moved on by hand until `holds` is true
   of what the pitch says of itself. It is put up anew when the match goes on, and for a moment there is none. */
async function goOnUntil(page, holds) {
  for (let step = 0; step < LONGEST_STEPS; step++) {
    const told = await page.evaluate(() => ({ ...document.querySelector('[data-sim-scene]')?.dataset }));
    if (told.simTick && holds(told)) return told;
    await page.clock.runFor(STEP_MILLISECONDS);
  }
  throw new Error(`waited ${LONGEST_STEPS * STEP_MILLISECONDS / 1000} s for nothing: ${holds}`);
}

const holdClock = async page => page.clock.pauseAt(await page.evaluate(() => Date.now()) + SLOWEST_ANSWER_MILLISECONDS);

const partIs = (page, part) => goOnUntil(page, told => (told.goalShow ?? '') === part);

async function goalWeConcede() {
  const { page, context } = await openMatch(recordedGoalReplayCareer()), field = page.locator('[data-sim-scene]');
  await holdClock(page);
  await page.locator('[data-scene-pause]').click();
  const tick = Number((await partIs(page, 'live')).simTick);
  await partIs(page, 'celebration');
  assert.equal(await field.getAttribute('data-goal-choice'), 'false', 'nobody is asked');
  assert.notEqual(await field.getAttribute('data-sim-goal-celebration'), '');
  if (evidence) await page.screenshot({ path: `${evidence}/conceded.png` });
  await standsStillWhilePaused(page);
  const skip = page.getByRole('button', { name: 'Gol gösterisini atla' });
  await skip.tap();
  await partIs(page, 'replay');
  assert.equal(Number(await field.getAttribute('data-sim-tick')), tick, 'the match waits');
  await page.clock.runFor(STEP_MILLISECONDS);
  await skip.tap();
  await partIs(page, '');
  assert.equal(await field.getAttribute('data-sim-goal-celebration'), '');
  await goOnUntil(page, told => Number(told.simTick) > tick);
  await context.close();
  console.log('ok: a goal we concede, passed in two taps');
}

// A pause draws the whole page anew; the celebration waits where it was and goes on from there.
async function standsStillWhilePaused(page) {
  const field = page.locator('[data-sim-scene]'), moment = () => field.getAttribute('data-sim-physics-time');
  await page.locator('[data-scene-pause]').click();
  await page.clock.runFor(STEP_MILLISECONDS);
  assert.equal(await field.getAttribute('data-goal-show'), 'celebration', 'a pause does not end it');
  const paused = await moment();
  await page.clock.runFor(PAUSE_MILLISECONDS);
  assert.equal(await moment(), paused);
  await page.locator('[data-pause-resume]').click();
  await goOnUntil(page, told => Number(told.simPhysicsTime) > Number(paused));
  assert.equal(await field.getAttribute('data-goal-show'), 'celebration');
}

// A finger that goes down in the middle of a button, moves and is lifted.
async function swipe(page, button, { x, y }) {
  const box = await page.locator(`[data-pad=${button}]`).boundingBox(), from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, client = await page.context().newCDPSession(page);
  const touch = (type, at) => client.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
  await touch('touchStart', from);
  await touch('touchMove', { x: from.x + x, y: from.y + y });
  await touch('touchEnd');
}

async function playersOwnGoal() {
  const { page, context } = await openMatch(readFileSync(OWN_GOAL_SAVE, 'utf8'));
  await page.locator('[data-pad=player]').click();
  await holdClock(page);
  await page.locator('[data-scene-pause]').click();
  await page.clock.runFor(STEP_MILLISECONDS);
  await page.locator('[data-pad=shoot]').tap();
  await chooseKneeSlide(page);
  await passEverything(page);
  await context.close();
  console.log('ok: the player chooses how to celebrate and passes the rest');
}

async function chooseKneeSlide(page) {
  const field = page.locator('[data-sim-scene]'), hint = page.locator('.goal-show-hint');
  await goOnUntil(page, told => told.goalChoice === 'true');
  assert.equal(await hint.textContent(), 'Sevinç: tuşu kaydır');
  if (evidence) await page.screenshot({ path: `${evidence}/choice.png` });
  await swipe(page, 'shoot', { x: 0, y: 55 });
  await goOnUntil(page, told => told.simGoalCelebration === 'kneeSlide');
  assert.equal(await field.getAttribute('data-goal-choice'), 'false');
  assert.equal(await hint.textContent(), 'Dizüstü kayma');
  if (evidence) await page.screenshot({ path: `${evidence}/knee-slide.png` });
}

async function passEverything(page) {
  const pass = page.locator('[data-pad=pass]');
  await pass.tap();
  await partIs(page, 'replay');
  await page.clock.runFor(STEP_MILLISECONDS);
  await pass.tap();
  await partIs(page, '');
  assert.notEqual(await pass.textContent(), 'Atla', 'the button passes the ball again');
}

try {
  if (evidence) await mkdir(evidence, { recursive: true });
  await goalWeConcede();
  await playersOwnGoal();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
