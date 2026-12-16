import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const require = createRequire(import.meta.url);
const { loadGame } = require('../support/game.cjs');
const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

function savedCareer(star) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.budget=900000000;S.week=3;S.players.forEach(p=>p.wage=0)');
  const id = game.run(`S.v6.transferPool.find(p=>starSceneQualifies(p)===${star} && !!p.star===${star})?.id`);
  assert.ok(id);
  game.run(`S.v6.transferPool=S.v6.transferPool.filter(p=>p.id===${JSON.stringify(id)});save()`);
  return game.run('localStorage.getItem("msv4")');
}

async function checkSigning(star) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    storageState: { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: savedCareer(star) }] }] } });
  const page = await context.newPage(), problems = [];
  page.on('pageerror', error => problems.push(error.message));
  await page.addInitScript(() => {
    window.testSigningSources = [];
    const proto = AudioBufferSourceNode.prototype, start = proto.start;
    proto.start = function (time, ...args) {
      window.testSigningSources.push({ time, duration: this.buffer?.duration, state: this.context.state });
      return start.call(this, time, ...args);
    };
  });
  try {
    await page.goto(server.url);
    await page.locator('[data-section=transfer]').first().tap();
    await page.locator('[data-action=v6Talk]').first().tap();
    await page.locator('[data-action=v6Sign]').tap();
    if (star) {
      assert.equal((await page.evaluate(() => window.testSigningSources)).length, 0);
      await page.getByRole('button', { name: 'İmza törenine geç' }).tap();
    }
      await expectSigningCues(page, star);
    assert.deepEqual(problems, []);
    console.log(star ? 'ok: a star signing plays paper plus two shutters once' : 'ok: a standard signing plays only paper');
  } finally { await context.close(); }
}

async function expectSigningCues(page, star) {
  const expected = star ? 3 : 1;
  await page.waitForFunction(count => window.testSigningSources.length === count, expected);
  const sources = await page.evaluate(() => window.testSigningSources);
  assert.ok(sources[0].duration > .6);
  assert.ok(sources.every(source => source.state === 'running'));
  assert.ok(sources.slice(1).every(source => source.duration < .12));
  if (star) {
    await page.locator('[data-action=starPickNumber]:not(.on)').first().tap();
    assert.equal((await page.evaluate(() => window.testSigningSources)).length, expected);
  }
}

try { await checkSigning(false); await checkSigning(true); }
finally { await browser.close(); await server.close(); }
