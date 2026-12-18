const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

test('manual standing tackle plants briefly and does not restart at contact', async () => {
  const { api, run } = loadGame({ quiet:true });
  run("S=fresh();init();setExperimentalMatchEngine(true);startMatch();setMatchView('3d');");
  const sim = api.M.simulation, player = sim.teams[0].players.at(-1), frame = api.captureSimulationFrame(sim);
  const scene = await sceneFixture(), time = (sim.tick + 3) * .1;
  const pose = (clock, offset) => renderPoke({api,scene,frame},{id:player.id,time},{clock,offset});
  const windup = pose(time - .1, 0), start = windup.act?.t0;
  assert.equal(windup.act?.name,'standingPoke');
  const sole = windup.bones.LeftToeBase.getWorldPosition(new scene.THREE.Vector3());
  const impact = pose(time,.22), grounded = impact.bones.LeftToeBase.getWorldPosition(new scene.THREE.Vector3());
  assert.equal(impact.act?.t0,start);
  assert.ok(grounded.distanceTo(sole) < .10, 'support boot must not slide with the advancing root');
  assert.equal(impact.model.position.x, player.position.x + .22, 'pose must not relocate the match player');
});

function renderPoke({api,scene,frame},{id,time},{clock,offset}) {
  const record = structuredClone(frame), player = record.players.find(p=>p.id===id);
  player.duel.tackle = clock < time ? { kind:'standing', interactive:true, contactTick:Math.round(time/.1) } : null;
  player.position.x += offset;
  if (clock >= time) record.contacts.push({ type:'tackle',kind:'standing',manualStanding:true,fromId:id,time,
    contact:'ball',toPos:{x:player.position.x+.55,y:player.position.y} });
  record.physicsTime = clock;
  scene.actors.apply(api.sampleSimulationScene({frame:record},{immediate:true}));
  return scene.runtime.players.find(p=>p.id===id);
}
