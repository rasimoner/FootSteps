import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const game = loadGame({quiet:true});
const { api } = game;
const server = await pagesServer(process.argv[2] || 'dist',{port:0});
const browser = await chromium.launch({executablePath:process.env.SMOKE_CHROMIUM || undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const errors = [];

// A team mate running past would take a ball that a skill sets loose.
const PASSING_RUNNER_METRES = 5;
// From here his foot gets to a ball that lies free before him.
const FOOT_METRES = 1.2;
// So close together that no ball rolls between them.
const WALL = [-4.5,-3,-1.5,0,1.5,3,4.5].map(y=>({x:4,y}));
function hasRoom(team, player) {
  return team.players.every(mate=>mate===player || Math.hypot(mate.position.x-player.position.x,mate.position.y-player.position.y)>PASSING_RUNNER_METRES);
}

// With this button a match goes at its own speed, and one step of a scenario is hardly more than one tick of the motor.
const OWN_SPEED_BUTTON = .5;

// Play the opening pass and let the nearest opponent approach the receiver.
function savedPossession(fixture = game) {
  const { api } = fixture;
  fixture.run('S=fresh();init();S.matchSalt=73;startMatch()');
  api.M.speed = OWN_SPEED_BUTTON;
  const session = api.careerControl(api.M);
  api.setCareerControl(api.M,true,()=>session.waiting ? {action:'pass',power:.18} : {});
  for(let i=0;i<150;i++) {
    api.advanceExperimentalPlayback(.1,{maxSteps:1});
    const player = session.team.players.find(p=>p.id===session.simulation.ball.ownerId);
    if(player && hasRoom(session.team,player) && api.nearestSimulationSkillDefender(session.simulation,player))break;
  }
  assert.equal(session.simulation.match.phase,'playing');
  api.pauseLive();
  return fixture.storage.get('msv4');
}

async function start(saved, mobile=false) {
  const viewport = mobile ? {width:844,height:390} : {width:1280,height:720};
  const page = await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,
    storageState:{cookies:[],origins:[{origin:new URL(server.url).origin,localStorage:[{name:'msv4',value:saved}]}]}});
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(12000);
  const clock = new Date('2026-01-01T12:00:00Z');
  await page.clock.install({time:clock});
  await page.clock.pauseAt(new Date(clock.getTime()+1000));
  await page.goto(server.url);
  await page.locator('[data-sim-players="22"]').waitFor();
  await page.locator('[data-pad="player"]').click();
  await page.locator('[data-sim-scene][data-mode=player]').waitFor();
  await page.locator('[data-scene-pause]').click();
  await page.clock.fastForward(20);
  return page;
}

async function checkpoint(page) {
  await page.locator('[data-scene-pause]').click();
  const save = await page.evaluate(()=>JSON.parse(localStorage.getItem('msv4')));
  return api.unpackMatchSnapshot(save.activeMatchV71).simulationCheckpoint.state;
}

async function diagonal(page) {
  for (const key of ['ArrowUp','ArrowRight','e']) await page.keyboard.down(key);
  await page.clock.fastForward(210);
  if(process.env.KEYBOARD_SHOT)await page.screenshot({path:process.env.KEYBOARD_SHOT});
  const sim = await checkpoint(page);
  const player = sim.teams[0].players.find(p=>p.id===api.M.simulation.ball.ownerId);
  assert.equal(player.gait,'sprint');
  assert.ok(player.target.x>player.position.x && player.target.y<player.position.y);
}

async function crossing(page) {
  await page.keyboard.press('a');
  await page.clock.fastForward(110);
  const sim = await checkpoint(page);
  assert.equal(sim.ball.flight.cross,true);
  assert.ok(sim.events[sim.ball.flight.eventIndex].lofted);
  assert.equal(sim.events[sim.ball.flight.crossEventIndex].type,'cross');
}

// The shot he has asked for on top of his pass is off as soon as the other team has the ball, and does not become a tackle.
async function interceptedPass(page) {
  await page.keyboard.press('w');
  await page.keyboard.down('d');
  await page.keyboard.press('c');
  assert.equal(await pressed(page,'shoot'),1);
  await reachPossession(page,true);
  assert.equal(await pressed(page,'shoot'),0);
  await page.keyboard.up('d');
  await step(page);
  const sim = await checkpoint(page);
  const pass = sim.events.findLast(event=>event.type==='pass' && event.teamId==='user');
  assert.equal(pass.lofted,false);
  assert.ok(pass.leadDistance>3 && !pass.restartKind);
  assert.ok(!sim.events.some(event=>event.type==='shot'));
  assert.ok(!sim.teams[0].players.some(player=>player.duel.tackle?.kind==='sliding'));
}

async function placedShot(page) {
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('d');
  await page.keyboard.press('c');
  await page.keyboard.up('d');
  await page.clock.fastForward(110);
  await page.clock.fastForward(110);
  const sim = await checkpoint(page);
  const shots = sim.events.filter(event=>event.type==='shot');
  assert.deepEqual([...shots.map(event=>event.style)],['placed']);
  assert.ok(shots[0].target.y<0);
}

async function rainbow(page) {
  await page.keyboard.down('e');
  await page.keyboard.press('x');
  await page.clock.fastForward(110);
  await page.clock.fastForward(110);
  await page.keyboard.down('e');
  await page.keyboard.press('x');
  await page.clock.fastForward(110);
  const sim = await checkpoint(page);
  assert.equal(sim.ball.carry.skill.kind,'rainbow');
  assert.equal(sim.teams[0].players.find(p=>p.id===sim.ball.carry.playerId).gait,'walk');
  assert.equal(sim.ball.carry.skill.phase,1,'the first roll has happened; the rear heel flick is still pending');
  assert.equal(sim.events.filter(event=>event.type==='skill' && event.kind==='rainbow').length,0);
}

const scene = '[data-sim-scene]';
const isDefending = async page => (await page.locator(scene).getAttribute('data-defense')) === 'true';
const selectedId = page => page.locator(scene).getAttribute('data-selected');
const pressed = (page,id) => page.locator('[data-pad="'+id+'"].down').count();
const step = page => page.clock.fastForward(110);

async function reachPossession(page,defending) {
  for(let i=0;i<12 && (await isDefending(page))!==defending;i++) await step(page);
  assert.equal(await isDefending(page),defending);
}

async function heldOnLoss(page, key) {
  await page.keyboard.down(key);
  await page.keyboard.press('w');
  await reachPossession(page,true);
  await page.keyboard.down(key);
  assert.equal(await pressed(page,'shoot'),0);
  assert.equal(await pressed(page,'through'),0);
  await page.keyboard.up(key);
  await step(page);
  const sim = await checkpoint(page);
  const passes = sim.events.filter(event=>event.type==='pass' && event.teamId==='user');
  assert.ok(passes.at(-1).leadDistance>3);
  assert.ok(!sim.events.some(event=>event.type==='cross' && event.teamId==='user'));
  assert.ok(!sim.teams[0].players.some(p=>p.duel.tackle?.interactive));
}

// An opponent stands in the way of every pass the man with the ball can play forward.
function savedInterception() {
  const fixture = loadGame({quiet:true});
  savedPossession(fixture);
  const { api } = fixture, { teams:[team,rivals], ball } = api.M.simulation, passer = team.players.find(({id})=>id===ball.ownerId);
  for (const [index,rival] of rivals.players.filter(({slot})=>slot!=='GK').slice(-WALL.length).entries())
    movePlayer(rival,{x:passer.position.x+WALL[index].x*team.direction,y:passer.position.y+WALL[index].y},team.direction>0?Math.PI:0);
  api.save();
  return fixture.storage.get('msv4');
}

// Stand two real career players near the ball in a saved open-play match.
function savedDefense(gap) {
  const fixture = loadGame({quiet:true});
  savedPossession(fixture);
  const { api } = fixture;
  const sim = api.M.simulation;
  const rival = sim.teams[1].players.at(-1);
  const defender = sim.teams[0].players.at(-1);
  const box = {x:5,y:-9};
  movePlayer(rival,box,Math.PI);
  rival.velocity.x = -3;
  rival.target = {x:-25,y:box.y};
  sim.ball.position = {x:box.x-.5,y:box.y};
  api.acquireSimulationBall(sim,rival);
  movePlayer(defender,{x:sim.ball.position.x-gap,y:box.y},0);
  api.save();
  return fixture.storage.get('msv4');
}

function movePlayer(player,position,heading) {
  Object.assign(player,{position,target:{...position},heading,velocity:{x:0,y:0}});
}

async function switchAndSprint(page) {
  await reachPossession(page,true);
  assert.match(await page.locator('.defense-keys').last().innerText(), /S Baskı.*D Müdahale.*A Topa Kay.*Q Değiştir/);
  assert.match(await page.locator('.run-key').innerText(), /E Depar/);
  await page.keyboard.down('w');
  assert.equal(await pressed(page,'through')+await pressed(page,'shoot')+await pressed(page,'slide'),0);
  await page.keyboard.up('w');
  const before = await selectedId(page);
  await page.keyboard.press('q');
  await step(page);
  assert.notEqual(await selectedId(page),before);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('e');
  await step(page);
  const id = await selectedId(page);
  const sim = await checkpoint(page);
  assert.equal(sim.teams[0].players.find(p=>String(p.id)===id).gait,'sprint');
}

async function slideOnce(page) {
  await reachPossession(page,true);
  const id = await selectedId(page);
  await page.keyboard.down('a');
  assert.equal(await pressed(page,'slide'),1);
  await step(page);
  await page.keyboard.down('a');
  const sim = await checkpoint(page);
  const defender = sim.teams[0].players.find(p=>String(p.id)===id);
  assert.equal(defender.duel.tackle?.kind,'sliding');
  assert.equal(defender.duel.tackle?.interactive,true);
}

async function pressureApproachesWithoutTackling(page) {
  await reachPossession(page,true);
  const id = await selectedId(page);
  await page.keyboard.down('s');
  assert.equal(await pressed(page,'through'),1);
  await step(page);
  const sim = await checkpoint(page);
  const defender = sim.teams[0].players.find(p=>String(p.id)===id);
  assert.equal(defender.gait,'sprint');
  assert.equal(defender.duel.tackle,null);
  assert.ok(!sim.events.some(event=>event.type==='tackle' && String(event.fromId)===id && event.tick===sim.tick));
}

async function standingTackle(page, touch=false) {
  await reachPossession(page,true);
  const id = await selectedId(page);
  if(touch) {
    assert.deepEqual(await page.locator('[data-pad="touch"] button:visible').allTextContents(),
      ['Değiştir','Depar ve Baskı','Topa Kay','İkinci Adam']);
    // On a phone a short tap of the sprint button puts his foot in.
    const pad = page.locator('[data-pad="run"]');
    const box = await pad.boundingBox();
    await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  } else {
    await page.keyboard.down('s');
    await page.keyboard.down('d');
    assert.equal(await pressed(page,'shoot'),1);
  }
  await step(page);
  const sim = await checkpoint(page);
  const defender = sim.teams[0].players.find(p=>String(p.id)===id);
  assert.equal(defender.duel.tackle?.kind,'standing');
  assert.equal(defender.duel.tackle?.interactive,true);
}

async function touchGestureFeedback(page) {
  await reachPossession(page,false);
  const pad = page.locator('[data-pad="pass"]'), stick = await page.locator('[data-pad="stick"]').boundingBox();
  const pass = await pad.boundingBox(), client = await page.context().newCDPSession(page);
  const dispatch = (type,touchPoints) => client.send('Input.dispatchTouchEvent',{type,touchPoints});
  const direction = {id:1,x:stick.x+stick.width*.7,y:stick.y+stick.height*.25};
  const action = {id:2,x:pass.x+pass.width/2,y:pass.y+pass.height/2};
  await dispatch('touchStart',[direction]);
  await dispatch('touchStart',[direction,action]);
  await dispatch('touchMove',[direction,{...action,y:action.y-32}]);
  assert.ok(await pad.evaluate(button=>Number(button.style.getPropertyValue('--pad-tilt-y')) < -.5));
  assert.equal(await page.locator('[data-pad="feedback"]').innerText(),'Havadan pas');
  await dispatch('touchCancel',[]);
  assert.equal(await pad.evaluate(button=>button.style.getPropertyValue('--pad-tilt-y')),'');
  assert.equal(await pad.evaluate(button=>button.classList.contains('down')),false);
  await step(page);
  const simulation = await checkpoint(page);
  assert.equal(simulation.events.filter(event=>event.type==='pass' && event.lofted).length,0);
  await resumeFromMenu(page);
}

async function resumeFromMenu(page) {
  const menu = page.locator('[data-scene-pause-menu]');
  await menu.waitFor();
  await menu.locator('[data-pause-resume]').tap();
  await menu.waitFor({state:'hidden'});
  assert.equal(await page.locator(scene).getAttribute('data-mode'),'player');
}

async function standingOutOfRange(page) {
  await reachPossession(page,true);
  const id = await selectedId(page);
  await page.keyboard.press('d');
  await step(page);
  const sim = await checkpoint(page);
  assert.equal(sim.teams[0].players.find(p=>String(p.id)===id).duel.tackle,null);
}

async function verify(saved,scenario,mobile=false) {
  const page = await start(saved,mobile);
  await scenario(page);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('ok  career 3D keyboard',scenario.name);
}

try {
  const saved = savedPossession();
  for(const scenario of [rainbow,diagonal,crossing,placedShot]) await verify(saved,scenario);
  await verify(savedInterception(),interceptedPass);
  await verify(savedInterception(),function crossOnLoss(page){return heldOnLoss(page,'a');});
  await verify(savedInterception(),function passOnLoss(page){return heldOnLoss(page,'s');});
  await verify(savedDefense(2.2),switchAndSprint);
  await verify(savedDefense(2.2),slideOnce);
  await verify(savedDefense(1.5),pressureApproachesWithoutTackling);
  await verify(savedDefense(FOOT_METRES),standingTackle);
  await verify(savedDefense(2.2),standingOutOfRange);
  await verify(saved,touchGestureFeedback,true);
  await verify(savedDefense(FOOT_METRES),function touchStandingTackle(page){return standingTackle(page,true);},true);
} finally {
  await browser.close();
  await server.close();
}
