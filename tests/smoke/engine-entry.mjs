import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const server = await pagesServer('dist', { port: 0 });
const browser = await chromium.launch({
  executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

function savedMatch(legacy,view) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;S.experimentalMatchEngine=false;'
    + (legacy ? 'startLegacyMatch()' : 'startMatch()') + `;setMatchView("${view}");pauseLive();save()`);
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

async function verifyMatch(legacy,view = '3d') {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin,
      localStorage: [{ name: 'msv4', value: savedMatch(legacy,view) }] }] },
  });
  const page = await context.newPage();
  const {errors,loads,clocks}=observeMatchPage(page);
  try {
    const legacyResponse = legacy ? page.waitForResponse(response=>/\/legacy-entry-[\w-]+\.js(?:\?|$)/.test(response.url())) : null;
    await page.goto(server.url);
    await page.locator('.brand-opening').waitFor({ state: 'hidden' });
    const host = view === '2d' ? '.livepitch' : legacy ? '#career-3d-host .career3d-scene' : '#sim-3d-host .career3d-scene';
    await page.locator(host).waitFor({ state: 'visible' });
    if (legacy) {
      assert.ok((await legacyResponse).ok());
      assert.equal(loads.length, view === '3d' ? 1 : 0, 'only a restored V1 3D match loads the V1 renderer');
      assert.equal(clocks.length, 1, 'the historical clock is loaded only for V1');
    }
    else {
      assert.equal(loads.length, 0, 'normal V2 matches never request the V1 renderer');
      assert.equal(clocks.length, 0, 'normal V2 matches never request the V1 clock');
      assert.ok(await page.locator('#sim-3d-host').count());
    }
    assert.deepEqual(errors, []);
    console.log(legacy ? `ok: compatibility ${view} match loads the historical clock` : 'ok: V2 match does not load the legacy renderer or clock');
  } finally {
    await context.close();
  }
}

try {
  await verifyMatch(false);
  await verifyMatch(true);
  await verifyMatch(true,'2d');
} finally {
  await browser.close();
  await server.close();
}
