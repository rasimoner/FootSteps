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

const partIs = (page, part) => page.waitForFunction(wanted => (document.querySelector('[data-sim-scene]').dataset.goalShow ?? '') === wanted, part, { timeout: 60000 });

// The goal is shown again by itself with nothing on the screen but a way to pass it and the steps that led to it, and the match waits.
async function goalIsShownAgain(page) {
  const root = page.locator('[data-sim-scene]');
  await partIs(page, 'live');
  const before = await replayMatchSnapshot(root);
  await partIs(page, 'replay');
  await page.waitForFunction(() => document.querySelectorAll('.goal-steps li').length > 0);
  assert.equal(await page.locator('.sim-replay').isVisible(), false, 'no slider, cameras or speed');
  for (const hidden of ['[data-scene-speed]', '.sim-scene-cameras']) assert.equal(await page.locator(hidden).first().isVisible(), false, hidden);
  assert.ok(await page.getByRole('button', { name: 'Gol gösterisini atla' }).isVisible());
  await stepsAreClearOfPicture(page);
  await partIs(page, '');
  assert.equal(await root.locator('[data-scene-score]').textContent(), before.score);
  await page.waitForFunction(tick => Number(document.querySelector('[data-sim-scene]').dataset.simTick) > tick, Number(before.tick));
}

// The footprints are as readable on a small screen, and never more than three.
async function stepsAreClearOfPicture(page) {
  for (const viewport of [{ width: 390, height: 844 }, { width: 568, height: 320 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    const { steps, strip, screen } = await page.locator('[data-sim-scene]').evaluate(scene => {
      const box = element => { const { left, right, top, bottom } = element.getBoundingClientRect(); return { left, right, top, bottom }; };
      return { steps: [...scene.querySelectorAll('.goal-steps li')].map(box), strip: box(scene.querySelector('.goal-steps')), screen: box(scene) };
    });
    assert.ok(steps.length >= 1 && steps.length <= 3);
    for (const step of steps) assert.ok(step.left >= screen.left && step.right <= screen.right && step.bottom <= screen.bottom + 1 && step.top >= strip.top - 9, 'a footprint stays in its strip');
  }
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
  assert.match(await page.locator('.sim-replay-heading').textContent(), /GOL TEKRARI/);
  await checkCameraPlacement(page);
  await scrubReplay(page);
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

async function replayScenario() {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: fixture }] }] } });
  try {
    const page = await openMatch(context);
    await goalIsShownAgain(page);
    console.log('ok: the goal is shown again and the match goes on');
    await reviewFromPauseMenu(page);
    console.log('ok: the replay from the pause menu keeps its slider and cameras');
  } finally {
    await context.close();
  }
}

try {
  await replayScenario();
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
  await server.close();
}
