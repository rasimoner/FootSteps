import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');

function savedPenalty() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();setExperimentalMatchEngine(true);startMatch();setMatchView("3d")');
  const { api } = game, sim = api.M.simulation, attack = sim.teams.find(team => team.id === 'user');
  const taker = attack.players.find(player => player.slot === 'ST');
  const position = { x: 41.5 * attack.direction, y: 0 };
  taker.position = { ...position };
  api.placeSimulationBall(sim, { teamId: attack.id, position });
  api.beginSimulationRestart(sim, { kind: 'penalty', teamId: attack.id, position, taker });
  api.synchronizeExperimentalMatch({ time: sim.time, frame: api.captureSimulationFrame(sim), forcePlayers: true });
  api.pauseLive();
  api.save();
  return game.storage.get('msv4');
}

const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({
  executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
  storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: savedPenalty() }] }] } });
const page = await context.newPage(), errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto(server.url);
  const scene = page.locator('[data-sim-scene]');
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  await scene.locator('[data-pad="player"]').tap();
  await page.waitForFunction(() => document.querySelector('[data-sim-scene]')?.dataset.simCameraFov === '40.000');
  assert.equal(await scene.getAttribute('data-sim-camera-mode'), 'tv', 'manual penalty does not alter the chosen TV mode');
  const pause = scene.locator('[data-scene-pause]');
  if (await pause.innerText() === 'Devam et') await pause.tap();
  await page.waitForSelector('[data-sim-scene][data-waiting="penalty"]', { timeout: 90000 });
  assert.match(await scene.locator('[data-pad="hint"]').innerText(), /Sağa \/ sola/);
  await scene.locator('[data-pad="shoot"]').tap();
  await page.waitForFunction(() => {
    const view = document.querySelector('[data-sim-scene]');
    return view?.dataset.waiting !== 'penalty' && view?.dataset.simCameraFov !== '40.000';
  }, null, { timeout: 90000 });
  assert.equal(await scene.getAttribute('data-sim-camera-mode'), 'tv');
  assert.deepEqual(errors, []);
  console.log('ok   mobile Chromium WebGL: TV preset → behind taker → touch shot → TV preset');
} finally {
  await browser.close();
  await server.close();
}
