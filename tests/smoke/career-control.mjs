import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const data = readFileSync(new URL('../fixtures/saves/generated/mid-season.json',import.meta.url),'utf8');
const game = loadGame({quiet:true,storage:new Map([['msv4',data]])});
game.run('S.matchSalt=73;for(let i=0;i<5 && S.event.kind!=="matchday";i++)choose(S.event.choices[0][1]);save()');
const server = await pagesServer(process.argv[2] || 'dist',{port:0});
const browser = await chromium.launch({executablePath:process.env.SMOKE_CHROMIUM || undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const context = await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
  storageState:{cookies:[],origins:[{origin:new URL(server.url).origin,localStorage:[{name:'msv4',value:game.storage.get('msv4')}]}]}});
const page = await context.newPage(), errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('dialog',dialog=>dialog.accept());
const scene = page.locator('[data-sim-scene]');
const button = id=>scene.locator('[data-pad="'+id+'"]');
const read = key=>scene.getAttribute('data-'+key);

async function touchControls() {
  const client=await context.newCDPSession(page);
  const touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  const stick=await button('stick').boundingBox(), run=await button('run').boundingBox();
  const finger={id:1,x:stick.x+stick.width*.78,y:stick.y+stick.height*.25};
  await touch('touchStart',[finger]);
  await touch('touchStart',[finger,{id:2,x:run.x+run.width/2,y:run.y+run.height/2}]);
  await page.waitForSelector('[data-pad="run"].down',{timeout:5000});
  assert.match(await button('knob').getAttribute('style'),/translate\([1-9]/);
  await touch('touchEnd',[]);
}

try {
  await page.goto(server.url);
  await page.locator('[data-action="choose"][data-choice="match"]').tap({timeout:7000});
  await page.waitForFunction(()=>document.querySelector('[data-scene-loading]')?.hidden);
  assert.equal(await read('sim-players'),'22');
  assert.equal(await read('sim-camera-mode'),'tv');
  assert.equal(await scene.locator('[data-scene-home]').getAttribute('title'),'Ormanşehir');
  assert.equal(await scene.locator('[data-scene-away]').getAttribute('title'),'Anadolu Hisarı');
  await scene.locator('[data-scene-full]').tap();
  const pause=scene.locator('[data-scene-pause]');
  if(await pause.innerText()==='Duraklat') await pause.tap();
  const tick=await read('sim-tick');
  await button('player').tap();
  assert.equal(await read('mode'),'player');
  assert.ok(game.api.S.xi.map(String).includes(await read('selected')));
  await button('manager').tap();
  assert.equal(await read('sim-tick'),tick);
  assert.equal(await read('mode'),'manager');
  await button('player').tap();
  await pause.tap();
  await page.waitForFunction(t=>Number(document.querySelector('[data-sim-scene]').dataset.simTick)>Number(t)+3,tick);
  await page.waitForSelector('.sim-scene:not(.sim-preparing) [data-pad="run"]:visible');
  assert.equal(await scene.locator('[data-pad="touch"] button:visible').count(),4);
  assert.equal(await scene.locator('.sim-keys').isVisible(),false);
  await touchControls();
  if(process.env.CAREER_SHOT)await page.screenshot({path:process.env.CAREER_SHOT});
  await button('manager').tap();
  assert.equal(await read('mode'),'manager');
  await scene.locator('[data-scene-flat]').tap();
  await page.waitForSelector('[data-sim-pitch]');
  assert.deepEqual(errors,[]);
  console.log('ok   844x390 saved career, away XI, TV, live and paused modes, joystick + sprint, 2D');
} finally {
  await browser.close();
  await server.close();
}
