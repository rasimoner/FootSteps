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

function savedMatch(legacy) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;S.experimentalMatchEngine=false;'
    + (legacy ? 'startLegacyMatch()' : 'startMatch()') + ';pauseLive();save()');
  return game.storage.get('msv4');
}

async function verifyMatch(legacy) {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin,
      localStorage: [{ name: 'msv4', value: savedMatch(legacy) }] }] },
  });
  const page = await context.newPage();
  const errors = [], loads = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/\/match3d-newview-[\w-]+\.js(?:\?|$)/.test(request.url())) loads.push(request.url());
  });
  try {
    await page.goto(server.url);
    await page.locator('.brand-opening').waitFor({ state: 'hidden' });
    const host = legacy ? '#career-3d-host .career3d-scene' : '#sim-3d-host .career3d-scene';
    await page.locator(host).waitFor({ state: 'visible' });
    if (legacy) assert.equal(loads.length, 1, 'only a restored V1 match loads the V1 renderer');
    else {
      assert.equal(loads.length, 0, 'normal V2 matches never request the V1 renderer');
      assert.ok(await page.locator('#sim-3d-host').count());
    }
    assert.deepEqual(errors, []);
    console.log(legacy ? 'ok: compatibility match loads the legacy renderer' : 'ok: V2 match does not load the legacy renderer');
  } finally {
    await context.close();
  }
}

try {
  await verifyMatch(false);
  await verifyMatch(true);
} finally {
  await browser.close();
  await server.close();
}
