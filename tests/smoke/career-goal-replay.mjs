import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';
import { showPitch } from './match-screen.mjs';

const require = createRequire(import.meta.url);
const { recordedScrubReplayCareer } = require('../support/scene-careers.cjs');
const fixture = recordedScrubReplayCareer();
const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];

async function openMatch(context) {
  const page = await context.newPage();
  page.on('pageerror', error => problems.push(error.message));
  await page.goto(server.url);
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  await showPitch(page, 'full');
  await page.locator('[data-scene-pause]').click();
  return page;
}

async function checkCameraPlacement(page) {
  // Hold the recorded frame just as a user holds the timeline during inspection.
  const track=page.locator('.sim-replay-track');
  const start=await track.boundingBox();
  await page.mouse.move(start.x+start.width*.1,start.y+start.height/2);
  await page.mouse.down();
  await page.waitForFunction(()=>Number(document.querySelector('.sim-replay-track').value)===10);
  for (const viewport of [{width:844,height:390},{width:568,height:320},{width:390,height:844}]) {
    await page.setViewportSize(viewport);
    assert.ok(await track.isVisible(),'replay remains open during layout inspection');
    const layout = await page.locator('[data-sim-scene]').evaluate(scene => {
      const box = selector => {
        const {left, right, top, bottom} = scene.querySelector(selector).getBoundingClientRect();
        return {left, right, top, bottom};
      };
      return {scene:box('canvas.career3d-scene'), angles:box('.sim-replay-angles'),
        score:box('.sim-scene-score'), title:box('.sim-replay-heading b'), skip:box('[data-replay-skip]')};
    });
    const {scene, angles, score, title, skip} = layout;
    const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    assert.ok(angles.top-scene.top <= (viewport.width<=520 ? 56 : 16),'camera choices stay at the top');
    assert.ok(angles.left >= scene.left && angles.right <= scene.right,'camera choices fit the scene');
    for (const control of [score,title,skip]) assert.ok(!overlaps(angles,control),'camera choices do not cover replay controls');
    if (process.env.REPLAY_LAYOUT_SHOT) await page.screenshot({path:`${process.env.REPLAY_LAYOUT_SHOT}-${viewport.width}.png`});
  }
  await page.setViewportSize({width:844,height:390});
  await page.mouse.up();
}

async function scrubReplay(page) {
  const slider = page.getByRole('slider', { name:'Tekrarı ileri geri sar' });
  const rect = await slider.boundingBox();
  const client = await page.context().newCDPSession(page);
  const y = rect.y + rect.height / 2;
  const touch = (type, fraction) => client.send('Input.dispatchTouchEvent', {
    type, touchPoints:fraction == null ? [] : [{ x:rect.x + fraction*rect.width, y }],
  });
  const waitFor = expected => page.waitForFunction(value => Number(document.querySelector('.sim-replay-track').value) === value, expected);
  await touch('touchStart', .8); await waitFor(80);
  await touch('touchMove', 1.01); await waitFor(100);
  await page.waitForTimeout(220);
  assert.ok(await slider.isVisible(), 'reaching the end does not close the replay while dragging');
  await touch('touchMove', .3); await waitFor(30);
  await page.waitForTimeout(220);
  assert.equal(await slider.inputValue(), '30', 'playback does not advance while the finger is down');
  await switchReplayAngles(page, slider);
  await touch('touchEnd');
  await page.waitForFunction(() => Number(document.querySelector('.sim-replay-track').value) > 32);
}

async function switchReplayAngles(page, slider) {
  const camera = page.getByRole('group', { name:'Tekrar kamerası' });
  for (const [name, mode] of [['Oyuncu Arkası','player'], ['Kale Arkası','goal'], ['Yayın','broadcast']]) {
    const button = camera.getByRole('button', { name, exact:true });
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.sim-replay').getAttribute('data-replay-view'),mode);
    assert.equal(await slider.inputValue(),'30','the chosen replay frame does not change while switching cameras');
  }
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
  await page.waitForFunction(() => Number(document.querySelector('.sim-replay-track').value) > 5);
  if (skipCelebration) { await checkCameraPlacement(page); await scrubReplay(page); }
  assert.equal(Number(await root.getAttribute('data-sim-tick')), tick);
  assert.equal(await root.locator('[data-scene-score]').textContent(), score);
  assert.equal(await root.locator('[data-scene-clock]').textContent(), clock);
  if (skipCelebration) await page.getByRole('button', { name: 'Tekrarı atla' }).tap();
  await panel.waitFor({ state: 'hidden', timeout: 15000 });
  await page.waitForFunction(before => Number(document.querySelector('[data-sim-scene]').dataset.simTick) > before, tick);
  assert.equal(await root.locator('[data-scene-score]').textContent(), score);
  assert.equal(await root.getAttribute('data-sim-crowd-cutaway'), '');
}

async function replayMatchSnapshot(root) {
  return {tick:await root.getAttribute('data-sim-tick'),clock:await root.locator('[data-scene-clock]').textContent(),
    score:await root.locator('[data-scene-score]').textContent()};
}

async function reviewFromPauseMenu(page) {
  const root=page.locator('[data-sim-scene]');
  const menu=root.locator('[data-scene-pause-menu]');
  await root.locator('[data-scene-pause]').tap();
  await menu.waitFor();
  const before=await replayMatchSnapshot(root);
  await menu.locator('[data-pause-replay]').tap();
  const slider=page.getByRole('slider',{name:'Tekrarı ileri geri sar'});
  await slider.waitFor();
  await slider.press('End');
  await page.waitForFunction(()=>Number(document.querySelector('.sim-replay-track').value)===100);
  await page.waitForTimeout(400);
  assert.ok(await slider.isVisible(),'manual review stays open at its final frame');
  await rewindReview(page,slider);
  await page.getByRole('button',{name:'Geri',exact:true}).tap();
  await menu.waitFor();
  assert.deepEqual(await replayMatchSnapshot(root),before);
  assert.equal(await root.locator('[data-scene-pause]').textContent(),'Devam et');
}

async function rewindReview(page,slider) {
  await slider.press('Home');
  await page.waitForFunction(()=>Number(document.querySelector('.sim-replay-track').value)<90);
  await page.waitForFunction(()=>Number(document.querySelector('.sim-replay-track').value)>5);
  await slider.press('End');
  await page.waitForFunction(()=>Number(document.querySelector('.sim-replay-track').value)===100);
  await page.getByRole('button',{name:'Kale Arkası',exact:true}).tap();
  assert.equal(await slider.inputValue(),'100');
  assert.ok(await slider.isVisible(),'rewatching and changing cameras at the end work');
}

async function replayScenario(skipCelebration) {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: fixture }] }] } });
  try {
    const page = await openMatch(context);
    if (skipCelebration) await page.getByRole('button', { name: 'Gol ve tribün sevincini atla' }).tap({ timeout: 45000 });
    await assertReplay(page, skipCelebration);
    if(skipCelebration) await reviewFromPauseMenu(page);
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
