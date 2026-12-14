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

// Play the opening pass and let the nearest opponent approach the receiver.
function savedPossession() {
  game.run('S=fresh();init();S.matchSalt=73;startMatch(true)');
  const session = api.careerControl(api.M);
  api.setCareerControl(api.M,true,()=>session.waiting ? {action:'pass',power:.18} : {});
  for(let i=0;i<150;i++) {
    api.advanceExperimentalPlayback(.1,{maxSteps:1});
    const player = session.team.players.find(p=>p.id===session.simulation.ball.ownerId);
    if(player && api.nearestSimulationSkillDefender(session.simulation,player))break;
  }
  assert.equal(session.simulation.match.phase,'playing');
  api.pauseLive();
  return game.storage.get('msv4');
}

async function start(saved) {
  const page = await browser.newPage({viewport:{width:1280,height:720},
    storageState:{cookies:[],origins:[{origin:new URL(server.url).origin,localStorage:[{name:'msv4',value:saved}]}]}});
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(12000);
  const clock = new Date('2026-01-01T12:00:00Z');
  await page.clock.install({time:clock});
  await page.clock.pauseAt(new Date(clock.getTime()+1000));
  await page.goto(server.url);
  await page.locator('[data-sim-players="22"]').waitFor();
  await page.locator('[data-pad="player"]').click();
  await page.locator('.sim-keys').waitFor();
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

async function interceptedPass(page) {
  await page.keyboard.press('w');
  await page.keyboard.down('d');
  await page.keyboard.press('c');
  await page.clock.fastForward(110);
  assert.ok(await page.locator('[data-pad="shoot"].down').count());
  await page.clock.fastForward(110);
  assert.equal(await page.locator('[data-sim-scene]').getAttribute('data-defense'),'true');
  assert.equal(await page.locator('[data-pad="shoot"].down').count(),0);
  await page.keyboard.up('d');
  await page.clock.fastForward(110);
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
  assert.equal(sim.ball.carry.skill.kind,'sombrero');
  assert.equal(sim.teams[0].players.find(p=>p.id===sim.ball.carry.playerId).gait,'walk');
  assert.equal(sim.events.filter(event=>event.type==='skill').length,1);
}

try {
  const saved = savedPossession();
  for(const scenario of [rainbow,diagonal,crossing,interceptedPass,placedShot]) {
    const page = await start(saved);
    await scenario(page);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('ok  career 3D keyboard',scenario.name);
  }
} finally {
  await browser.close();
  await server.close();
}
