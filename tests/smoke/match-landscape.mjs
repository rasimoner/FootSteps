import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';
import breakpoints from '../../src/ui/responsive-breakpoints.json' with { type: 'json' };
import { showPitch } from './match-screen.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const game = loadGame({ quiet:true });
game.run('S=fresh();init();S.matchSalt=73;startMatch();setMatchView("2d");pauseLive();M.activeTab="stats";save()');
const fixture=game.storage.get('msv4');
const server=await pagesServer(process.argv[2] || 'dist',{port:0});
const browser=await chromium.launch({executablePath:process.env.SMOKE_CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,storageState:{cookies:[],origins:[{origin:new URL(server.url).origin,localStorage:[{name:'msv4',value:fixture}]}]}});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const action=(name)=>page.locator('[data-action="'+name+'"]').first();
const rect=selector=>page.locator(selector).boundingBox();
const auditOnly=process.env.AUDIT_ONLY==='1';

async function checkWidth(selector,label) {
  const box=await rect(selector),viewport=page.viewportSize();
  console.log(label,viewport.width+'x'+viewport.height,Math.round(box.width)+'px');
  if (!auditOnly) {
    assert.ok(Math.abs(box.width-viewport.width)<2,label+' fills the viewport');
    assert.ok(Math.abs(box.x)<2,label+' is not pillarboxed');
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow');
}

async function checkTabs() {
  for (const key of ['stats','details','tactics','pitch']) {
    await page.locator('[data-action=switchMatchTab][data-key='+key+']').tap();
    await checkWidth('#app',key);
    const footer=await rect('.matchcontrols');
    assert.ok(footer.y+footer.height<=page.viewportSize().height+1,'footer visible');
    if(!auditOnly && page.viewportSize().width>=breakpoints.screen.md)assert.ok(footer.height<74,'wide footer fits in one compact row');
    if (key==='stats' && process.env.MATCH_LAYOUT_SHOT) await page.screenshot({path:process.env.MATCH_LAYOUT_SHOT+'-stats-'+page.viewportSize().width+'.png'});
  }
}

async function checkEmbedded3d() {
  await page.locator('[data-action=setMatchView][data-view="3d"]').tap();
  await page.waitForFunction(()=>document.querySelector('[data-scene-loading]')?.hidden);
  await showPitch(page,'small');
  const scene=page.locator('.sim-scene'),canvas=await rect('.career3d-scene');
  const body=await rect('.matchbody'),viewport=page.viewportSize();
  assert.ok(canvas.width>=viewport.width-30,'embedded 3D uses the available width');
  assert.ok(canvas.height>=body.height-12,'pitch fills the available match body');
  assert.ok(canvas.y+canvas.height<=body.y+body.height+1,'pitch and camera controls are not clipped by the footer');
  const layout=await scene.evaluate(element=>{
    const score=element.querySelector('.sim-scene-score'),bar=element.querySelector('.sim-scene-actions');
    return {score:score.getBoundingClientRect().toJSON(),bar:bar.getBoundingClientRect().toJSON(),visible:getComputedStyle(score).display!=='none'};
  });
  if(layout.visible) assert.ok(layout.score.right<=layout.bar.left+1,'score never overlaps the scene controls');
  if(process.env.MATCH_LAYOUT_SHOT)await page.screenshot({path:process.env.MATCH_LAYOUT_SHOT+'-pitch-'+viewport.width+'.png'});
  await showPitch(page,'full');
  await checkWidth('.sim-scene-full','actual fullscreen');
  assert.ok(Math.abs((await rect('.sim-scene-full')).height-viewport.height)<2);
  await showPitch(page,'small');
  await page.locator('[data-action=setMatchView][data-view="2d"]').tap();
}

async function checkOverlays(){
  await page.locator('[data-action=switchMatchTab][data-key=stats]').tap();
  await action('openDecisionSheet').tap();
  await checkWidth('.decisionoverlay','coach decision');
  await action('subUI').tap();
  await checkWidth('.playerorderoverlay','substitution');
  await action('closeMatchOverlay').tap();
  await page.locator('[data-action=switchMatchTab][data-key=pitch]').tap();
  await page.locator('.field-metrics summary').tap();
  await page.locator('.fitnessstrip [data-action=openMatchPlayer]').first().tap();
  await checkWidth('.playerorderoverlay','individual instruction');
  await action('closeMatchOverlay').tap();
}

try{
  await page.goto(server.url);
  await page.locator('.brand-opening').waitFor({state:'hidden'});
  await page.locator('.matchscreen').waitFor();
  await checkTabs();
  await checkEmbedded3d();
  await checkOverlays();
  await page.setViewportSize({width:568,height:320});
  await checkTabs();
  await checkEmbedded3d();
  for(const viewport of [{width:1024,height:768},{width:768,height:1024},{width:1440,height:900}]) {
    await page.setViewportSize(viewport);
    await checkTabs();
    await checkEmbedded3d();
  }
  for(const viewport of [{width:390,height:844},{width:430,height:932},{width:539,height:900},{width:540,height:900},{width:739,height:390},{width:740,height:390}]){
    await page.setViewportSize(viewport);
    await checkTabs();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
