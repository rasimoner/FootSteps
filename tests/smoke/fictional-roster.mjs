import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';
import { showPitch } from './match-screen.mjs';

const require = createRequire(import.meta.url);
const { pausedStadiumPossession } = require('../support/stadium-player-career.cjs');
const fixture = pausedStadiumPossession();
const directory = process.env.ROSTER_EVIDENCE || 'test-results/fictional-roster';
await mkdir(directory, {recursive:true});
const server = await pagesServer(process.argv[2] || 'dist', {port:0});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.SMOKE_CHROMIUM || undefined,
    args:JSON.parse(process.env.ROSTER_CHROMIUM_ARGS || '["--use-angle=swiftshader","--enable-unsafe-swiftshader"]')});
  const page = await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.addInitScript(save=>localStorage.setItem('msv4',save),fixture.save);
  await page.goto(server.url);
  await page.waitForFunction(()=>document.querySelector('[data-scene-loading]')?.hidden);
  const root=page.locator('[data-sim-scene]');
  assert.equal(Number(await root.getAttribute('data-sim-players')),22);
  for(const model of ['footballer-body','footballer-heads','skin','brow','hair-']) assert.ok(server.requests.some(url=>url.includes(model)),model);
  assert.ok(!server.requests.some(url=>url.includes('fictional-roster-bank')),'the previous faces are not shipped');
  await showPitch(page, 'full');
  const peek=page.locator('[data-pause-look]');
  if(await peek.isVisible()) await peek.click();
  await page.locator('[data-pad=player]').click();
  await page.waitForFunction(()=>document.querySelector('[data-sim-scene]')?.dataset.mode==='player');
  await page.locator('[data-pad=manager]').click();
  await page.waitForFunction(()=>document.querySelector('[data-sim-scene]')?.dataset.mode==='manager');
  assert.equal(Number(await root.getAttribute('data-sim-players')),22);
  await page.screenshot({path:directory+'/production-maç.png',timeout:120000});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({players:22,modelsLoaded:true,playerAndManager:true,errors}));
}finally{await browser?.close();await server.close();}
