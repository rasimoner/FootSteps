import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const game = loadGame({ quiet: true });
game.run(`
  S=fresh();init();S.matchSalt=73;startMatch(true);setMatchView("3d");
  for(let guard=0;guard<2400 && !M.pause && (M.matchElapsedSeconds<2650 || M.simulation.ball.restart);guard++)
    advanceExperimentalPlayback(.1,{maxSteps:1});
  pauseLive();save();
`);
assert.ok(game.api.M.matchElapsedSeconds >= 2650 && game.api.M.reason !== 'half');

const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
try {
  for (const mode of ['player','manager']) {
    const context = await browser.newContext({ viewport:{width:844,height:390}, isMobile:true, hasTouch:true,
      storageState:{cookies:[],origins:[{origin:new URL(server.url).origin,
        localStorage:[{name:'msv4',value:game.storage.get('msv4')}]}]} });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.url);
    await page.waitForFunction(()=>document.querySelector('[data-scene-loading]')?.hidden);
    if (mode === 'player') await page.locator('[data-pad=player]').tap();
    else await page.locator('[data-scene-full]').tap();
    await page.locator('[data-scene-pause]').tap();
    await page.locator('[data-action=startSecondHalf]').tap({ timeout:60000 });
    const scene = page.locator('[data-sim-scene]');
    await scene.waitFor();
    assert.equal(await scene.getAttribute('data-mode'), mode);
    if (mode === 'player') {
      assert.ok(await scene.evaluate(element=>element.classList.contains('sim-scene-full')));
      assert.ok(await scene.locator('[data-pad=stick]').isVisible());
    }
    assert.deepEqual(errors,[]);
    await context.close();
  }
  console.log('ok   halftime keeps the selected mode and restores full-screen player input');
} finally {
  await browser.close();
  await server.close();
}
