import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const data = readFileSync(new URL('../fixtures/saves/generated/mid-season.json',import.meta.url),'utf8');
const game = loadGame({quiet:true,storage:new Map([['msv4',data]])});
// A match in which nothing happens for the first minute: a goal and its replay would take the pitch away from the checks.
game.run('S.matchSalt=75;for(let i=0;i<5 && S.event.kind!=="matchday";i++)choose(S.event.choices[0][1]);save()');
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

const backgroundScroll = ()=>page.evaluate(()=>({x:window.scrollX,y:window.scrollY,body:document.body.scrollTop,
  match:document.querySelector('.matchbody')?.scrollTop}));

async function scrollStatsToEnd(list, touch) {
  await list.evaluate(node=>{node.scrollTop=0});
  const box=await list.boundingBox();
  if(touch) await swipeStats(box);
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.wheel(0,1200);
  await page.waitForFunction(()=>{const node=document.querySelector('.sim-pause-stats');return node.scrollTop>0&&node.scrollHeight-node.clientHeight-node.scrollTop<2});
  await page.waitForTimeout(150);
}

async function swipeStats(box) {
  const client=await context.newCDPSession(page);
  const point=y=>[{id:1,x:box.x+box.width/2,y}];
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(box.y+box.height*.85)});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:point(box.y+box.height*.2)});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>document.querySelector('.sim-pause-stats').scrollTop>0);
  await client.detach();
}

async function checkClockCentered(menu, scoreBox) {
  const time=menu.locator('.sim-pause-status time');
  assert.equal(await menu.locator('.sim-pause-status').innerText(),await time.innerText());
  const timeBox=await time.boundingBox();
  assert.ok(Math.abs(timeBox.x+timeBox.width/2-scoreBox.x-scoreBox.width/2)<2,'the match clock is centered above the score');
}

async function checkScoreAlignment(menu) {
  const [score,home,away]=await Promise.all(['.sim-pause-score','[data-pause-home] .crest','[data-pause-away] .crest']
    .map(selector=>menu.locator(selector).boundingBox()));
  const center=box=>box.y+box.height/2;
  assert.ok(Math.abs(center(score)-center(home))<2 && Math.abs(center(score)-center(away))<2,
    'portrait score aligns vertically with both crests, not the team names');
}

async function checkPauseScroll(menu, viewport) {
  await page.setViewportSize(viewport);
  await page.waitForFunction(()=>document.querySelector('[data-scene-pause-menu]').getAnimations().every(animation=>animation.playState!=='running'));
  const list=menu.locator('.sim-pause-stats'), statsButton=menu.locator('[data-pause-stats]'), score=menu.locator('.sim-pause-scoreboard');
  assert.ok(await list.evaluate(node=>node.scrollHeight>node.clientHeight+20),'all statistics are available in an independent scroll area');
  const fixed=await Promise.all([score.boundingBox(),statsButton.boundingBox()]);
  await checkClockCentered(menu,fixed[0]);
  if(viewport.width<=480) await checkScoreAlignment(menu);
  const before=await backgroundScroll();
  await scrollStatsToEnd(list,viewport.width===844);
  assert.deepEqual(await Promise.all([score.boundingBox(),statsButton.boundingBox()]),fixed);
  assert.deepEqual(await backgroundScroll(),before,'scroll does not chain to the match behind the modal');
  assert.equal(await menu.evaluate(node=>node.scrollTop),0);
  const last=list.locator('[data-pause-stat]').last();
  assert.match(await last.innerText(),/İlerletici pas/);
  const endBox=await last.boundingBox(), listBox=await list.boundingBox();
  assert.ok(endBox.y+endBox.height<=listBox.y+listBox.height+2,'last statistic is reachable');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overflowY),'hidden');
  await list.evaluate(node=>{node.scrollTop=0});
}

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
  assert.equal(await page.locator('.sim-scene-full').count(),1,'the match opens over the whole screen');
  const pause=scene.locator('[data-scene-pause]');
  if(await pause.innerText()==='Duraklat') {
    await pause.tap();
    const menu=scene.locator('[data-scene-pause-menu]');
    await menu.waitFor();
    assert.match(await menu.innerText(),/Maç duraklatıldı/);
    assert.equal(await menu.locator('[data-pause-home] > span:last-child').innerText(),'Ormanşehir');
    assert.equal(await menu.locator('[data-pause-away] > span:last-child').innerText(),'Anadolu Hisarı');
    assert.equal(await menu.locator('.sim-pause-status time').innerText(),await scene.locator('[data-scene-clock]').innerText());
    assert.equal(await menu.locator('[data-pause-stat]').count(),19);
    assert.match(await menu.innerText(), /Penaltı/);
    assert.match(await menu.innerText(), /Korner/);
    assert.match(await menu.innerText(), /Topsuz koşu/);
    assert.equal(await menu.locator('[data-pause-resume]').evaluate(node=>node.matches(':focus-visible')),false);
    assert.equal(await menu.locator('[data-pause-replay]').getAttribute('data-size'),'sm');
    await menu.locator('[data-pause-settings]').tap();
    await menu.locator('[data-pause-settings-page]').waitFor();
    await menu.locator('[data-pause-camera=close]').tap();
    assert.equal(await scene.locator('[data-scene-camera=close]').getAttribute('aria-pressed'),'true');
    await menu.locator('[data-pause-camera=tv]').tap();
    await menu.locator('[data-pause-speed="2"]').tap();
    await menu.locator('[data-pause-settings-page]').waitFor();
    assert.equal(await scene.locator('[data-scene-speed="2"]').getAttribute('aria-pressed'),'true');
    await menu.locator('[data-pause-speed="1"]').tap();
    await menu.locator('[data-pause-back]').tap();
    await menu.locator('[data-pause-settings-page]').waitFor({state:'hidden'});
    assert.equal(await menu.evaluate(node => getComputedStyle(node).backdropFilter), 'blur(15px) saturate(1.45)');
    const stoppedTick=await read('sim-tick');
    await page.waitForTimeout(250);
    assert.equal(await read('sim-tick'),stoppedTick);
    await checkPauseScroll(menu,{width:844,height:390});
    if(process.env.CAREER_PAUSE_SHOT) await page.screenshot({path:process.env.CAREER_PAUSE_SHOT});
    await checkPauseScroll(menu,{width:390,height:844});
    assert.equal(await menu.evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),1);
    assert.ok(await menu.locator('[data-pause-look]').isVisible());
    if(process.env.CAREER_PAUSE_PORTRAIT) await page.screenshot({path:process.env.CAREER_PAUSE_PORTRAIT});
    await checkPauseScroll(menu,{width:568,height:320});
    assert.ok(await menu.evaluate(node=>node.scrollHeight<=node.clientHeight+2),'compact landscape menu fits');
    await page.setViewportSize({width:844,height:390});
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
  assert.deepEqual(layout.buttons,layout.defending ? ['pass','run','slide','helper'] : ['through','shoot','pass','run']);
  assert.equal(await scene.locator('.sim-keys').isVisible(),false);
  await touchControls();
  await pause.tap();
  const matchCenter=scene.locator('[data-scene-pause-menu]');
  await matchCenter.waitFor();
  const pauseTick=await read('sim-tick');
  await matchCenter.locator('[data-pause-tactics]').tap();
  await page.getByRole('heading',{name:'Maç İçi Taktik'}).waitFor();
  await page.getByRole('tab',{name:'Saha'}).tap();
  await page.waitForSelector('.sim-scene-full[data-mode="player"]');
  assert.equal(await read('sim-tick'),pauseTick);
  await pause.tap();
  await page.waitForFunction(t=>Number(document.querySelector('[data-sim-scene]').dataset.simTick)>Number(t),pauseTick);
  await pause.tap();
  await matchCenter.waitFor();
  const pausedStats=await matchCenter.locator('[data-pause-stat]').evaluateAll(rows=>rows.map(row=>
    [...row.querySelector('.sim-pause-stat-label').children].map(cell=>cell.textContent.replace(/^%(.*)$/,'$1%'))));
  await matchCenter.locator('[data-pause-stats]').tap();
  await page.getByRole('heading',{name:'Maç İstatistikleri'}).waitFor();
  const detailedValues=await page.locator('.statrow').first().innerText();
  assert.match(detailedValues,/Şut/);
  const detailStats=await page.locator('.statrow').evaluateAll(rows=>rows.map(row=>[...row.children].map(cell=>cell.textContent)));
  assert.deepEqual(pausedStats.slice().sort(),detailStats.slice().sort(),'paused stats match full live stats');
  await page.locator('.matchcontrols [data-action=resumeLive]').first().tap();
  await page.waitForSelector('.sim-scene-full[data-mode="player"]');
  await page.waitForFunction(()=>document.querySelector('[data-scene-pause]').textContent==='Duraklat');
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
  // The embedded scene has a scrollable match page behind the dialog.
  if(await pause.innerText()!=='Duraklat') await page.locator('.matchcontrols [data-action=resumeLive]').first().tap();
  await page.locator('.matchcontrols [data-action=pauseLive]').first().tap();
  await matchCenter.waitFor();
  assert.equal(await page.locator('.matchbody').evaluate(node=>getComputedStyle(node).overflowY),'hidden');
  await checkPauseScroll(matchCenter,{width:390,height:844});
  await matchCenter.locator('[data-pause-look]').tap();
  await matchCenter.waitFor({state:'hidden'});
  assert.equal(await page.locator('.matchbody').evaluate(node=>getComputedStyle(node).overflowY),'auto');
  await page.waitForFunction(() => [...document.querySelectorAll('.matchscreen .glass-nav-lens')]
    .every(lens => lens.getBoundingClientRect().width > 30));
  if (process.env.MATCH_GLASS_SHOT) await page.screenshot({ path: process.env.MATCH_GLASS_SHOT });
  assert.deepEqual(errors,[]);
  console.log('ok   844x390 saved career, away XI, TV, live and paused modes, joystick + sprint, 2D');
} finally {
  await browser.close();
  await server.close();
}
