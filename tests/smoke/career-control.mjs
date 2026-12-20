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

const matchTabs = page.locator('.matchtabs');
const selectedMatchTab = key => matchTabs.locator(`[data-key="${key}"][aria-selected=true]`);

async function checkMatchTabDrag() {
  await matchTabs.locator('.glass-nav-lens').waitFor({ timeout: 5000 });
  const touchClient = await context.newCDPSession(page);
  const touch = (type, touchPoints) => touchClient.send('Input.dispatchTouchEvent', { type, touchPoints });
  const detailBox = await matchTabs.getByRole('tab', { name: 'Detaylar' }).boundingBox();
  const pitchBox = await matchTabs.getByRole('tab', { name: 'Saha' }).boundingBox();
  const center = box => ({ id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 });

  await touch('touchStart', [center(pitchBox)]);
  await touch('touchMove', [center(detailBox)]);
  assert.ok(await selectedMatchTab('pitch').count(), 'selection waits for pointer release');
  await matchTabs.locator('[data-key=details][data-glass-hover]').waitFor({ timeout: 3000 });
  await touch('touchCancel', []);
  assert.ok(await selectedMatchTab('pitch').count(), 'cancel keeps selection');
  await touch('touchStart', [center(pitchBox)]);
  await touch('touchMove', [center(detailBox)]);
  await touch('touchEnd', []);
  await selectedMatchTab('details').waitFor();
}

async function checkMatchTabContent() {
  await matchTabs.getByRole('tab', { name: 'İstatistik' }).press('Enter');
  await selectedMatchTab('stats').waitFor();
  await page.getByRole('heading', { name: 'Maç İstatistikleri' }).waitFor();

  await matchTabs.getByRole('tab', { name: 'Taktik' }).tap();
  await selectedMatchTab('tactics').waitFor();
  await page.getByRole('heading', { name: 'Maç İçi Taktik' }).waitFor();
  await matchTabs.getByRole('tab', { name: 'Saha' }).tap();
  await selectedMatchTab('pitch').waitFor();
}

async function checkMatchPlayback() {
  const speeds = page.getByRole('group', { name: 'Maç hızı' });
  const views = page.getByRole('group', { name: 'Saha görünümü' });
  await speeds.locator('.glass-nav-lens').waitFor();
  await views.locator('.glass-nav-lens').waitFor();
  for (const speed of ['0.5×', '2×', '1×']) {
    await speeds.getByRole('button', { name: speed, exact: true }).tap();
    await speeds.getByRole('button', { name: speed, exact: true, pressed: true }).waitFor();
  }
  await views.getByRole('button', { name: '2D', exact: true }).tap();
  await page.waitForSelector('[data-sim-pitch]');
  await views.getByRole('button', { name: '3D', exact: true }).tap();
  await page.waitForSelector('[data-sim-scene][data-sim-players="22"]');
}

try {
  await page.goto(server.url);
  await page.getByRole('button',{name:'▶ Maçı başlat'}).tap({timeout:7000});
  await scene.locator('[data-scene-loading]').waitFor({state:'hidden'});
  await page.locator('[data-sim-scene][data-sim-players="22"]').waitFor();
  assert.equal(await read('sim-players'),'22');
  assert.equal(await read('sim-camera-mode'),'tv');
  assert.equal(await scene.locator('[data-scene-home]').getAttribute('title'),'Ormanşehir');
  assert.equal(await scene.locator('[data-scene-away]').getAttribute('title'),'Anadolu Hisarı');
  await scene.locator('[data-scene-full]').tap();
  const pause=scene.locator('[data-scene-pause]');
  if(await pause.innerText()==='Duraklat') {
    await pause.tap();
    const menu=scene.locator('[data-scene-pause-menu]');
    await menu.waitFor();
    assert.match(await menu.innerText(),/Maç duraklatıldı/);
    assert.equal(await menu.evaluate(node => getComputedStyle(node).backdropFilter), 'blur(15px) saturate(1.45)');
    const stoppedTick=await read('sim-tick');
    await page.waitForTimeout(250);
    assert.equal(await read('sim-tick'),stoppedTick);
    if(process.env.CAREER_PAUSE_SHOT) await page.screenshot({path:process.env.CAREER_PAUSE_SHOT});
    await menu.locator('[data-pause-look]').tap();
    await menu.waitFor({state:'hidden'});
  }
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
  const layout=await scene.evaluate(surface=>({
    defending:surface.dataset.defense==='true',
    buttons:[...surface.querySelectorAll('[data-pad="touch"] button')].filter(button=>!button.hidden).map(button=>button.dataset.pad),
  }));
  assert.deepEqual(layout.buttons,layout.defending ? ['pass','run','slide','mark'] : ['through','shoot','pass','run']);
  assert.equal(await scene.locator('.sim-keys').isVisible(),false);
  await touchControls();
  if(process.env.CAREER_SHOT)await page.screenshot({path:process.env.CAREER_SHOT});
  await button('manager').tap();
  assert.equal(await read('mode'),'manager');
  await scene.locator('[data-scene-flat]').tap();
  await page.waitForSelector('[data-sim-pitch]');
  await page.setViewportSize({ width: 390, height: 844 });
  await matchTabs.getByRole('tab', { name: 'Taktik' }).tap();
  await selectedMatchTab('tactics').waitFor();
  await matchTabs.getByRole('tab', { name: 'Saha' }).tap();
  await selectedMatchTab('pitch').waitFor();
  await checkMatchTabDrag();
  await checkMatchTabContent();
  await checkMatchPlayback();
  await page.waitForFunction(() => [...document.querySelectorAll('.matchscreen .glass-nav-lens')]
    .every(lens => lens.getBoundingClientRect().width > 30));
  if (process.env.MATCH_GLASS_SHOT) await page.screenshot({ path: process.env.MATCH_GLASS_SHOT });
  assert.deepEqual(errors,[]);
  console.log('ok   844x390 saved career, away XI, TV, live and paused modes, joystick + sprint, 2D');
} finally {
  await browser.close();
  await server.close();
}
