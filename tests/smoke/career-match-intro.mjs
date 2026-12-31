import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';
import { showPitch } from './match-screen.mjs';

const require = createRequire(import.meta.url);
const { recordedMatchIntroCareer } = require('../support/scene-careers.cjs');
const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const failures = [];
const surfaceSelector = '[data-sim-scene]';

async function openIntro(kind, viewport) {
  const state = { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: recordedMatchIntroCareer(kind) }] }] };
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, storageState: state });
  const page = await context.newPage();
  page.on('pageerror', error => failures.push(error.message));
  await page.goto(server.url);
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  await showPitch(page, 'full');
  await recordBeats(page);
  await page.locator('[data-scene-pause]').click();
  await page.waitForSelector('[data-sim-intro=true]');
  return { context, page };
}

// Software WebGL can draw a whole beat between two polls, so the page itself notes every beat as it begins.
async function recordBeats(page) {
  await page.evaluate(() => {
    const beats = globalThis.introBeats = [];
    new MutationObserver(changes => beats.push(...changes.map(({ target }) => target.dataset.introBeat).filter(Boolean)))
      .observe(document.body, { subtree: true, attributeFilter: ['data-intro-beat'] });
  });
}

const firstBeat = page => page.evaluate(() => globalThis.introBeats[0]);
const reachedBeat = (page, beat) => page.waitForFunction(name => globalThis.introBeats.includes(name), beat, { timeout: 12000 });

async function verifyPortraitSkip() {
  const { context, page } = await openIntro('league', { width: 390, height: 844 });
  try {
    assert.equal(await firstBeat(page), 'tunnel');
    await reachedBeat(page, 'lineup');
    assert.equal(await page.locator('.sim-intro-teams li').count(), 22);
    const numbers = await page.locator('.sim-intro-teams ul').evaluateAll(lists =>
      lists.map(list => [...list.querySelectorAll('li span')].map(row => Number(row.textContent))));
    for (const lineup of numbers) assert.deepEqual(lineup, [...lineup].sort((a,b) => a-b));
    assert.equal(await page.locator('[data-scene-clock]').textContent(), '00:00');
    await page.getByRole('button', { name: 'Maç açılışını atla' }).tap({ force: true });
    await verifyLiveReturn(page);
    console.log('ok: portrait tunnel, both starting XIs, and skip to real play');
  } finally { await context.close(); }
}

async function verifyDerby() {
  const { context, page } = await openIntro('derby', { width: 844, height: 390 });
  try {
    assert.equal(await firstBeat(page), 'exterior');
    await reachedBeat(page, 'handshake');
    assert.equal(await page.locator('.sim-intro-top small').textContent(), 'DERBİ');
    assert.equal(await page.locator('[data-scene-clock]').textContent(), '00:00');
    await verifyLiveReturn(page);
    console.log('ok: derby exterior, captains and natural return to kickoff');
  } finally { await context.close(); }
}

async function verifyLiveReturn(page) {
  await page.waitForSelector('[data-sim-intro=true]', { state: 'hidden', timeout: 15000 });
  await page.waitForFunction(selector => Number(document.querySelector(selector)?.dataset.simTick) >= 3, surfaceSelector);
  assert.equal(await page.locator('[data-scene-score]').textContent(), '0–0');
  const tick = Number(await page.locator(surfaceSelector).getAttribute('data-sim-tick'));
  assert.ok(tick < 26, 'the match does not catch up to the time spent in the intro');
}

try {
  await verifyPortraitSkip();
  await verifyDerby();
  assert.deepEqual(failures, []);
} finally { await browser.close(); await server.close(); }
