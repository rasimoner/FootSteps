import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';
import { showPitch } from './match-screen.mjs';

const require = createRequire(import.meta.url);
const { loadGame } = require('../support/game.cjs');
const { recordedSceneCareers } = require('../support/scene-careers.cjs');
const { bicycleCareer } = require('../support/bicycle-career.cjs');
const api = loadGame({ skip: ['main.js'], quiet: true }).api;
const fixtures = recordedSceneCareers(), evidence = process.env.SIM_3D_EVIDENCE || 'test-results/sim-3d';
mkdirSync(evidence, { recursive: true });
const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let context, page;
const problems = [], captures = [];

async function installFixture(label) {
  await context?.close();
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [
      { name: 'msv4', value: fixtures[label] },
      { name: 'managerstory-nv-tune-v1', value: JSON.stringify({ player: 9, ball: .1, s1: 8, slowmo: .01 }) },
    ] }] } });
  page = await context.newPage();
  page.on('pageerror', error => problems.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  await page.goto(server.url);
}

async function loadScene(label) {
  await installFixture(label);
  await page.waitForSelector('[data-sim-scene]');
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  const root = page.locator('[data-sim-scene]');
  assert.equal(Number(await root.getAttribute('data-sim-players')), 22);
  const expected = api.unpackMatchSnapshot(JSON.parse(fixtures[label]).activeMatchV71).simulationCheckpoint.state;
  assert.equal(Number(await root.getAttribute('data-sim-tick')), expected.tick, `${label} loaded its own checkpoint`);
  const layout = await root.evaluate(element => ({ height: element.clientHeight, canvasHeight: element.querySelector('.career3d-scene').clientHeight }));
  assert.ok(Math.abs(layout.height - layout.canvasHeight) < 2, 'the 3D canvas fills the phone pitch');
  await page.screenshot({ path: `${evidence}/${label}.png`, fullPage: true });
  captures.push({ label, tick: Number(await root.getAttribute('data-sim-tick')), physicsTime: Number(await root.getAttribute('data-sim-physics-time')) });
  console.log(`ok   simulation 3D scene: ${label}, tick ${expected.tick}`);
  await showPitch(page, 'small');
}

async function savedMatch() {
  return api.unpackMatchSnapshot(await page.evaluate(() => JSON.parse(localStorage.getItem('msv4')).activeMatchV71));
}

async function verifySwitchAndControls() {
  const before = await savedMatch();
  await page.locator('[data-action="setMatchView"][data-view="2d"]').click();
  await page.waitForSelector('[data-sim-pitch]');
  await page.locator('[data-action="setMatchView"][data-view="3d"]').click();
  await page.waitForSelector('[data-sim-scene]');
  const after = await savedMatch();
  assert.deepEqual(after.simulationCheckpoint, before.simulationCheckpoint);
  assert.equal(after.matchElapsedSeconds, before.matchElapsedSeconds);
  await verifyFullscreenSpeeds();
  await verifyLiveAndReload();
}

async function verifyFullscreenSpeeds() {
  await showPitch(page, 'full');
  await page.setViewportSize({ width: 844, height: 390 });
  const full = await page.locator('.sim-scene-full').boundingBox();
  assert.deepEqual(full, { x: 0, y: 0, width: 844, height: 390 }, 'fullscreen must cover the actual viewport');
  await page.screenshot({ path: `${evidence}/landscape-fullscreen.png` });
  await page.locator('[data-scene-speed="0.5"]').click();
  assert.equal((await savedMatch()).speed, .5);
  await page.locator('[data-scene-speed="2"]').click();
  assert.equal((await savedMatch()).speed, 2);
  await showPitch(page, 'small');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-action="setMatchSpeed"][data-value="1"]').click();
}

async function verifyLiveAndReload() {
  await page.locator('[data-action="resumeLive"]').click();
  const tick = Number(await page.locator('[data-sim-scene]').getAttribute('data-sim-tick'));
  await page.waitForFunction(start => Number(document.querySelector('[data-sim-scene]')?.dataset.simTick) >= start + 20, tick);
  await page.locator('[data-action="pauseLive"]').click();
  const paused = await savedMatch();
  assert.ok(paused.simulationCheckpoint.state.tick - tick < 45, 'legacy s1=8 preference is ignored');
  await page.reload();
  await page.waitForSelector('[data-sim-scene]');
  assert.equal((await savedMatch()).simulationCheckpoint.state.tick, paused.simulationCheckpoint.state.tick);
}

async function capturePausedPitch(name, options = {}) {
  const menu = page.locator('[data-scene-pause-menu][open]');
  await menu.waitFor({ state: 'visible' });
  const before = await savedMatch();
  await menu.locator('[data-pause-look]').click();
  await menu.waitFor({ state: 'hidden' });
  await page.screenshot({ ...options, path: `${evidence}/${name}.png` });
  assert.deepEqual((await savedMatch()).simulationCheckpoint, before.simulationCheckpoint,
    'looking at the pitch keeps the match paused');
}

// Nothing but the pitch is on the screen there: the way to the end of the match is in its pause menu.
async function skipFromFullscreen() {
  await showPitch(page, 'full');
  await page.locator('[data-scene-pause]').click();
  const menu = page.locator('[data-scene-pause-menu][open]');
  await menu.waitFor({ state: 'visible' });
  await page.screenshot({ path: `${evidence}/pause-menu.png` });
  await menu.locator('[data-pause-skip]').click();
}

async function verifyHalfAndEnd() {
  await installFixture('halftime');
  await page.screenshot({ path: `${evidence}/half-time.png`, fullPage: true });
  await page.locator('[data-action="startSecondHalf"]').click();
  await page.waitForSelector('[data-sim-scene]');
  await showPitch(page, 'small');
  await page.locator('[data-action="pauseLive"]').click();
  assert.equal(await page.locator('[data-scene-clock]').textContent(), '45:00');
  assert.equal(await page.locator('.sim-scene.sim-preparing').count(), 0, 'relocated teams need no preparation mask');
  assert.doesNotMatch(await page.locator('.sim-scene-caption').textContent(), /hazırlanıyor/);
  // Pausing before the second-half scene is ready can leave only the outer match controls active.
  if (await page.locator('[data-scene-pause-menu][open]').count()) {
    await capturePausedPitch('second-half', { fullPage: true });
  } else {
    await page.screenshot({ path: `${evidence}/second-half.png`, fullPage: true });
  }
  await page.locator('[data-action="resumeLive"]').click();
  await skipFromFullscreen();
  await page.waitForSelector('[data-action="finishMatch"]', { timeout: 30000 });
  const final = await savedMatch();
  assert.equal(final.matchElapsedSeconds, 5400);
  assert.equal(final.simulationCheckpoint.state.match.phase, 'ended');
  assert.ok(Number(await page.locator('[data-sim-scene]').getAttribute('data-sim-camera-fov')) < 115,
    'finishing an explicit fast-forward must not leave the camera at its old focus');
  await page.screenshot({ path: `${evidence}/full-time.png`, fullPage: true });
}

// Freeze through the real pause control before a slow software-WebGL screenshot can miss the next stage.
// Software WebGL advances the fixture slowly; wait for the observed cut, not wall-clock time.
async function pauseInGoalShow(part) {
  await page.waitForFunction(expected => {
    const scene = document.querySelector('[data-sim-scene]');
    if (scene?.dataset.goalShow !== expected) return false;
    document.querySelector('[data-action="pauseLive"]').click();
    return true;
  }, part, { timeout: 90000 });
}

// Once the show is over the teams walk to the kick-off, and the match says nothing of a show any more.
async function pauseAfterGoalShow() {
  await page.waitForFunction(() => {
    const scene = document.querySelector('[data-sim-scene]');
    if (!scene?.dataset.simTick || scene.dataset.goalShow) return false;
    document.querySelector('[data-action="pauseLive"]').click();
    return true;
  }, undefined, { timeout: 90000 });
}

async function captureCameraChoices(root) {
  const before = await savedMatch();
  for (const mode of ['tv', 'close', 'stand', 'auto']) {
    await page.locator(`[data-scene-camera="${mode}"]`).click();
    assert.equal(await root.getAttribute('data-sim-camera-mode'), mode);
    await page.waitForFunction(() => document.querySelector('[data-sim-scene]')?.dataset.simCameraSettling !== 'true');
    await page.screenshot({ path: `${evidence}/camera-${mode}.png` });
  }
  assert.deepEqual((await savedMatch()).simulationCheckpoint, before.simulationCheckpoint, 'paused camera easing cannot advance physics');
}

async function verifyRestoredPresentation() {
  const root = page.locator('[data-sim-scene]');
  await captureCameraChoices(root);
  const before = await savedMatch();
  await page.locator('[data-action="resumeLive"]').click();
  await pauseInGoalShow('crowd');
  assert.equal(await page.locator('.sim-goal-overlay img').count(), 0);
  const moments = { stands: Number(await root.getAttribute('data-sim-crowd-time')), pitch: Number(await root.getAttribute('data-sim-physics-time')) };
  assert.ok(moments.stands > before.simulationCheckpoint.state.time - 1 && moments.stands <= moments.pitch, `the stands cheer this goal: ${JSON.stringify(moments)}`);
  assert.ok(Number(await root.getAttribute('data-sim-camera-fov')) > 55, 'portrait close-up has room for the stands');
  await capturePausedPitch('goal-live-crowd');
  await page.locator('[data-action="resumeLive"]').click();
  await pauseAfterGoalShow();
  const after = await savedMatch();
  assert.deepEqual(after.simulationCheckpoint.state.match.score, before.simulationCheckpoint.state.match.score);
  assert.equal(await root.getAttribute('data-sim-camera-mode'), 'auto');
  await capturePausedPitch('goal-return-to-play');
  console.log('ok   restored cameras, live scoring supporters and return to the selected field camera');
}

async function verifyLiveBicycle() {
  const fixture = bicycleCareer();
  fixtures.bicycle = fixture.save;
  await loadScene('bicycle');
  await page.setViewportSize({ width: 844, height: 390 });
  await showPitch(page, 'full');
  await page.locator('[data-scene-camera=close]').click();
  await page.locator('[data-scene-speed="0.5"]').click();
  await page.locator('[data-scene-pause]').click();
  const airborne = await page.waitForFunction(id => {
    const scene = document.querySelector('[data-sim-scene]');
    if (scene?.dataset.simBicycleActor !== id || Number(scene.dataset.simBicycleBootHeight) < 1.4) return false;
    const gl = scene.querySelector('.career3d-scene').getContext('webgl2');
    const result = { tick:Number(scene.dataset.simTick), height:Number(scene.dataset.simBicycleBootHeight), webgl:gl?.getParameter(gl.VERSION) };
    document.querySelector('[data-action="pauseLive"]')?.click();
    return result;
  }, String(fixture.player.id), { timeout: 45000 });
  const proof = await airborne.jsonValue();
  assert.ok(proof.webgl.startsWith('WebGL 2.0'));
  assert.ok(proof.tick <= 6, 'the first restored career cross, not a later action, visibly lifts the boot');
  await page.screenshot({ path: `${evidence}/live-bicycle.png` });
  writeFileSync(`${evidence}/live-bicycle.json`, JSON.stringify(proof,null,2));
}

async function verifyFallback() {
  await loadScene('passing');
  const before = await savedMatch();
  await page.locator('[data-sim-scene] .career3d-scene').evaluate(canvas => {
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await page.waitForSelector('[data-sim-pitch]');
  assert.match(await page.locator('[role="status"]').textContent(), /Aynı maç 2D/);
  const after = await savedMatch();
  assert.deepEqual(after.simulationCheckpoint, before.simulationCheckpoint);
  await page.screenshot({ path: `${evidence}/webgl-fallback.png`, fullPage: true });
}

try {
  for (const label of ['kickoff', 'passing', 'shot', 'save', 'goal']) await loadScene(label);
  assert.match(await page.locator('.sim-scene-caption').textContent(), /GOOOL/);
  await verifyRestoredPresentation();
  await loadScene('passing');
  await verifySwitchAndControls();
  await verifyHalfAndEnd();
  await verifyLiveBicycle();
  await verifyFallback();
  assert.deepEqual(problems, []);
  writeFileSync(`${evidence}/verification.json`, JSON.stringify({ commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), node: process.version, viewport: '390×844', captures,
    controls: ['view switch without a step', 'half/double speed', 'pause', 'reload', 'fullscreen', 'landscape', 'second half', '90:00', 'skip', 'WebGL fallback'],
    goalFixture: 'isolated core acceptance geometry; no production result override', physicalIphoneSafari: false }, null, 2));
  console.log('ok   experimental career 3D: real rig, physical ball, goal, controls, halftime, finish, reload and WebGL fallback');
} catch (error) {
  await page.screenshot({ path: `${evidence}/failure.png`, fullPage: true });
  const state = await page.evaluate(() => ({ clock: document.querySelector('#live-clock')?.textContent,
    scene: { ...document.querySelector('[data-sim-scene]')?.dataset },
    visible: document.querySelector('#app')?.textContent, hidden: document.hidden }));
  writeFileSync(`${evidence}/failure.json`, JSON.stringify({ error: error.message, state, problems }, null, 2));
  console.error('3D browser stopped:', { clock: state.clock, scene: state.scene, hidden: state.hidden });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
