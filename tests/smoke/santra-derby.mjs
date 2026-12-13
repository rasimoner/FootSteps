import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const url = pathToFileURL(process.argv[2] ?? 'test-results/Santra26-Derbi.html');
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const errors = [];
const virtual = process.argv.includes('--virtual') && process.argv.includes('--full');
const page = await browser.newPage({deviceScaleFactor:virtual ? .5 : 1,viewport:{width:844,height:390},hasTouch:true,isMobile:true,offline:true});
// Drive presentation time in headless WebGL only. The game still computes every 100 ms tick.
if (virtual) await page.addInitScript(()=>{
  const request = window.requestAnimationFrame.bind(window);
  let frame = 0, clock = 0;
  window.requestAnimationFrame = callback => request(time=>{
    if(time!==frame) {
      frame = time;
      clock = Math.max(clock+250,performance.now());
    }
    callback(clock);
  });
});
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,180)); });
page.setDefaultTimeout(12000);
const tap = id => page.locator('#'+id).tap();
const data = () => page.locator('#game').evaluate(el=>({...el.dataset}));
const ready = selector => page.locator('#game'+selector).waitFor({state:'attached'});
async function enter() {
  await page.goto(url.href);
  await page.locator('#boot').waitFor({state:'hidden'});
  await ready('[data-waiting=kickoff]');
  assert.equal((await data()).selected,'home-ST');
  assert.ok(await page.locator('#field').evaluate(el=>!!el.getContext('webgl2')));
}

async function modes() {
  await tap('manager');
  await ready('[data-mode=manager][data-phase=playing]');
  assert.ok(await page.locator('#touch').isHidden());
  await tap('tactic');
  const before = await data();
  await page.locator('[data-plan=counter]').tap();
  await ready('[data-plan=counter]');
  await tap('player');
  const after = await data();
  assert.equal(after.mode,'player');
  assert.ok(Number(after.tick)>=Number(before.tick));
  await tap('pause');
  await tap('help');
  assert.ok(await page.locator('#guide').isVisible());
  await tap('resume');
}

function observe() {
  const button = document.getElementById('pass'), el = document.getElementById('game');
  const timing = {};
  button.addEventListener('pointerdown',event=>{
    timing.down = event.timeStamp;
    timing.tick = Number(el.dataset.tick);
    requestAnimationFrame(()=>{
      timing.frame = performance.now()-timing.down;
      timing.active = button.classList.contains('down');
    });
  });
  button.addEventListener('pointerup',event=>{timing.up=event.timeStamp;});
  const observer = new PerformanceObserver(list=>{
    for(const e of list.getEntries()) if(e.name==='pointerdown' && e.target===button) timing.paint=e.duration;
  });
  observer.observe({type:'event',durationThreshold:16});
  new MutationObserver(()=>{
    if(!timing.up || timing.release) return;
    timing.release=performance.now()-timing.up;
    timing.out=Number(el.dataset.release);
  }).observe(el,{attributes:true,attributeFilter:['data-release']});
  new MutationObserver(()=>{
    if(timing.up && timing.release && !timing.shown) timing.shown=performance.now()-timing.down;
  }).observe(el,{attributes:true,attributeFilter:['data-shown']});
  return timing;
}

async function prepareTouches() {
  const session = await page.context().newCDPSession(page);
  const touch = (type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  const stick = await page.locator('#stick').boundingBox();
  const button = await page.locator('#pass').boundingBox();
  const finger = { x:stick.x+stick.width*.55,y:stick.y+stick.height*.91,id:1 };
  const kick = { x:button.x+button.width/2,y:button.y+button.height/2,id:2 };
  return { touch, finger, kick };
}

async function movingPass() {
  await enter();
  await tap('pass');
  await ready('[data-selected=home-RCM]');
  const { touch, finger, kick } = await prepareTouches();
  const timing = await page.evaluateHandle(observe);
  await touch('touchStart',[finger]);
  await ready('[data-carry=home-RCM]');
  await touch('touchStart',[finger,kick]);
  await page.waitForTimeout(90);
  await touch('touchEnd',[]);
  await ready('[data-home-passes="2"]');
  await page.waitForFunction(()=>document.querySelector('#game').dataset.shown===document.querySelector('#game').dataset.release);
  await page.waitForTimeout(200);
  const result = await timing.jsonValue();
  assert.ok(result.release>0 && result.out>result.tick && result.shown>result.release);
  return result;
}

async function swipeShot() {
  await enter();
  await tap('pass');
  await ready('[data-selected=home-RCM]');
  const { touch } = await prepareTouches();
  const box = await page.locator('#shoot').boundingBox();
  const start = {x:box.x+box.width/2,y:box.y+box.height/2,id:1};
  await touch('touchStart',[start]);
  await touch('touchMove',[{...start,y:start.y-42}]);
  await touch('touchEnd',[]);
  await ready('[data-shot]');
  assert.ok(Number((await data()).shot)>0);
}

// Stop between simulated frames so a second tackle cannot change the layout during a screenshot.
async function advanceUntil(check) {
  for (let i=0;i<400;i++) {
    await page.clock.fastForward(100);
    if (check(await data())) return;
  }
  assert.fail(JSON.stringify(await data()));
}

async function panel(labels) {
  const buttons = ['through','shoot','pass','run'];
  const boxes = [];
  for(const [i,id] of buttons.entries()) {
    const button = page.locator('#'+id);
    assert.equal(await button.innerText(),labels[i]);
    const box = await button.boundingBox();
    assert.ok(box.width>=58 && Math.abs(box.width-box.height)<1);
    assert.ok(box.x+box.width<=844-47 && box.y+box.height<=390-21);
    boxes.push(box);
  }
  const [left,right,pass,run] = boxes;
  assert.ok(left.x>pass.x && right.x>run.x && right.y<left.y);
  assert.ok(run.width>pass.width && run.x>pass.x+pass.width);
  assert.ok(left.y+left.height<pass.y && right.y+right.height<run.y);
  return boxes;
}

async function buttons() {
  await page.addStyleTag({content:':root{--right:47px;--bt:29px}'});
  await tap('pass');
  await advanceUntil(state=>state.selected==='home-RCM');
  const attack = await panel(['Ara Pası','Şut','Pas','Depar']);
  await page.screenshot({path:'test-results/attack.png'});
  const { touch, finger, kick } = await prepareTouches();
  const stick = await page.locator('#stick').boundingBox();
  finger.x = stick.x+stick.width*.95;
  finger.y = stick.y+stick.height*.5;
  await touch('touchStart',[finger,kick]);
  await advanceUntil(state=>state.carry==='home-RCM');
  await page.locator('#pass.down').waitFor();
  await advanceUntil(state=>state.defense==='true' && state.owner.startsWith('away-'));
  assert.equal(await page.locator('#pass.down').count(),0);
  await touch('touchEnd',[]);
  assert.deepEqual(await panel(['Baskı','Topa Kay','Değiştir','Depar']),attack);
  await page.screenshot({path:'test-results/defense.png'});
  await regain(attack);
}

async function regain(attack) {
  const {touch,kick} = await prepareTouches();
  await touch('touchStart',[kick]);
  await advanceUntil(state=>state.defense==='false' && state.owner.startsWith('home-'));
  assert.equal(await page.locator('#pass.down').count(),0);
  const before = (await data()).homePasses;
  await touch('touchEnd',[]);
  assert.deepEqual(await panel(['Ara Pası','Şut','Pas','Depar']),attack);
  assert.equal((await data()).homePasses,before);
  await tap('through');
  await advanceUntil(state=>Number(state.homePasses)===Number(before)+1);
  console.log('Loss, recovery, held button cancellation and through pass passed');
}

async function swipePass() {
  await enter();
  await tap('pass');
  await advanceUntil(state=>state.selected==='home-RCM');
  const {touch,kick} = await prepareTouches();
  await touch('touchStart',[kick]);
  await touch('touchMove',[{...kick,x:kick.x+36}]);
  await touch('touchEnd',[]);
  await advanceUntil(state=>state.homePasses==='2');
  assert.equal(await page.locator('#feedback').textContent(),'Ara pası');
  console.log('Pass swipe preserved');
}

async function fullMatch() {
  await tap('manager');
  await ready('[data-mode=manager]');
  await page.locator('#review').waitFor({state:'visible',timeout:400000});
  await tap('review');
  await ready('[data-replay=true]');
  const paused = await data();
  await page.waitForTimeout(300);
  assert.equal((await data()).tick,paused.tick);
  await tap('skip');
  await ready('[data-replay=false]');
  console.log('Replay passed',paused.tick);
  await page.waitForFunction(()=>document.getElementById('game').dataset.phase==='ended',null,{timeout:900000});
  const end = await data();
  assert.equal(end.half,'2');
  assert.equal(await page.locator('#clock').textContent(),'90:00');
  assert.ok(await page.locator('#stats').isVisible());
  console.log('Full match',end,await page.locator('#result').textContent());
  await tap('newMatch');
  await ready('[data-waiting=kickoff]');
  assert.equal((await data()).tick,'0');
}

try {
  if (process.argv.includes('--buttons')) {
    await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});
    await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  }
  await enter();
  if (process.argv.includes('--full')) await fullMatch();
  else if (process.argv.includes('--buttons')) { await buttons(); await swipePass(); }
  else {
    await modes();
    for(let i=0;i<3;i++) console.log('Moving pass',await movingPass());
    await swipeShot();
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.locator('#stick').isVisible());
  }
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  assert.deepEqual(errors,[]);
  console.log('Passed',browser.version());
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}
