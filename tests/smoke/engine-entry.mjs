import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const server = await pagesServer('dist', { port: 0 });
const browser = await chromium.launch({
  executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

function savedMatch(legacy,view) {
  if (legacy) {
    const record = JSON.parse(readFileSync(new URL('../fixtures/saves/generated/mid-match.json', import.meta.url),'utf8'));
    record.activeMatchV71.fieldView = view;
    return JSON.stringify(record);
  }
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch();' + `setMatchView("${view}");pauseLive();save()`);
  return game.storage.get('msv4');
}

function observeMatchPage(page) {
  const errors = [], loads = [], clocks = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/\/match3d-newview-[\w-]+\.js(?:\?|$)/.test(request.url())) loads.push(request.url());
    if (/\/legacy-entry-[\w-]+\.js(?:\?|$)/.test(request.url())) clocks.push(request.url());
  });
  return {errors,loads,clocks};
}

async function verifyHistoricalSave(page, saved) {
  await page.getByRole('heading', { name: 'Eski maç kaydı' }).waitFor();
  await page.getByRole('button', {name:'Kariyer Yedeği İndir'}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('msv4')), saved, 'the historical match is not overwritten');
  assert.equal(await page.locator('.livepitch, #sim-3d-host, #career-3d-host').count(), 0);
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', {name:'Kariyer Yedeği İndir'}).click();
  const download = await downloading;
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.deepEqual(exported.activeMatchV71, JSON.parse(saved).activeMatchV71);
}

async function verifyMatch(legacy,view = '3d') {
  const saved = savedMatch(legacy,view);
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin,
      localStorage: [{ name: 'msv4', value: saved }] }] },
  });
  const page = await context.newPage();
  const {errors,loads,clocks}=observeMatchPage(page);
  try {
    await page.goto(server.url);
    await page.locator('.brand-opening').waitFor({ state: 'hidden' });
    if (legacy) {
      await verifyHistoricalSave(page, saved);
    } else {
      const host = view === '2d' ? '.livepitch' : '.sim-scene-full .career3d-scene';
      await page.locator(host).waitFor({ state: 'visible' });
    }
    assert.equal(loads.length, 0, 'the retired renderer is never loaded');
    assert.equal(clocks.length, 0, 'the retired clock is never loaded');
    assert.deepEqual(errors, []);
    console.log(legacy ? `ok: historical ${view} record preserved without old engine` : 'ok: V2 match does not load the legacy renderer or clock');
  } finally {
    await context.close();
  }
}

try {
  await verifyMatch(false);
  await verifyMatch(false,'2d');
  await verifyMatch(true);
  await verifyMatch(true,'2d');
} finally {
  await browser.close();
  await server.close();
}
