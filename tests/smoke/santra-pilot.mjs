import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const url = pathToFileURL(process.argv[2] ?? 'test-results/Santra26-Pilot.html');
const browser = await chromium.launch({
  executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

function measurePass() {
  const button = document.getElementById('pass'), game = document.getElementById('game');
  const samples = [];
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.name !== 'pointerdown' || entry.target !== button) continue;
      const match = samples.find(sample => Math.abs(sample.start - entry.startTime) < 1);
      if (match) match.presentationMs = entry.duration;
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  button.addEventListener('pointerdown', event => {
    const sample = { start: event.timeStamp, tick: Number(game.dataset.tick) };
    samples.push(sample);
    requestAnimationFrame(() => {
      sample.frameMs = performance.now() - sample.start;
      sample.color = getComputedStyle(button).backgroundColor;
    });
    const release = new MutationObserver(() => {
      sample.releaseMs = performance.now() - sample.start;
      sample.releaseTick = Number(game.dataset.release);
      release.disconnect();
    });
    release.observe(game, { attributes: true, attributeFilter: ['data-release'] });
  }, true);
  return samples;
}

async function receive(page) {
  await page.locator('#game[data-selected="home-ST"][data-passes="1"]').waitFor({ state: 'attached', timeout: 8000 });
  assert.equal(await page.locator('#mark strong').textContent(), 'DENİZ');
  assert.ok(Number(await page.locator('#game').getAttribute('data-tick')) > 1);
  await page.locator('#again').tap();
  await page.locator('#game[data-status="ready"][data-tick="0"][data-selected="home-CAM"]').waitFor({ state: 'attached' });
}

async function driveAndPass(page) {
  const session = await page.context().newCDPSession(page);
  const stick = await page.locator('#stick').boundingBox(), pass = await page.locator('#pass').boundingBox();
  const move = { x: stick.x + stick.width * .93, y: stick.y + stick.height / 2, id: 1 };
  const kick = { x: pass.x + pass.width / 2, y: pass.y + pass.height / 2, id: 2 };
  const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [move]);
  await page.waitForFunction(() => Number(document.getElementById('game').dataset.tick) >= 3);
  await touch('touchStart', [move, kick]);
  await touch('touchEnd', []);
  await receive(page);
}

try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, offline: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text().slice(0, 180)); });
  await page.goto(url.href);
  await page.locator('#boot').waitFor({ state: 'hidden', timeout: 8000 });
  assert.ok(await page.locator('#field').evaluate(canvas => !!canvas.getContext('webgl2')));
  const handle = await page.evaluateHandle(measurePass);
  for (let i = 0; i < 5; i++) {
    await page.locator('#pass').tap();
    await receive(page);
  }
  await driveAndPass(page);
  const samples = await handle.jsonValue();
  console.log(browser.version(), samples);
  assert.equal(samples.length, 6);
  for (const sample of samples) {
    assert.equal(sample.color, 'rgb(255, 218, 70)');
    assert.ok(sample.releaseMs > 0 && sample.releaseTick > sample.tick);
  }
  assert.ok(samples.at(-1).tick >= 3);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
