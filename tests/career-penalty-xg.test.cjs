const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function penalty({ side, direction, manual, reference = false, kind = 'penalty' }) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch();pauseLive()');
  const { api } = game, sim = api.M.simulation;
  const team = sim.teams[side], opponent = sim.teams[1-side];
  team.direction = direction; opponent.direction = -direction;
  if (reference) sim.clock.model = 'reference';
  const taker = team.players.find(p => p.slot === 'ST'), receiver = team.players.find(p => p.id !== taker.id && p.slot !== 'GK');
  const spot = {x:(kind==='penalty'?41.5:32)*direction,y:0};
  taker.position={...spot};taker.heading=direction>0?0:Math.PI;
  api.placeSimulationBall(sim,{teamId:team.id,position:spot});
  api.beginSimulationRestart(sim,{kind,teamId:team.id,position:spot,taker});
  Object.assign(sim.ball.restart,{receiverId:receiver.id,delivery:{kind:'direct'}, ...(manual ? {input:{action:'shot',power:.55,x:.25,careerRestart:true}} : {})});
  api.releasePositionedSimulationRestart(sim);
  return {game,api,sim,team,taker,shot:sim.events[sim.ball.shot.eventIndex]};
}

for (const side of [0,1]) for (const direction of [-1,1]) for(const manual of [false,true]) {
  test(`career penalty xG is calibrated for side ${side}, direction ${direction}, manual ${manual}`,()=>{
    const {api,sim,team,shot}=penalty({side,direction,manual});
    assert.equal(shot.penalty,true);
    assert.equal(shot.restartKind,'penalty');
    assert.equal(shot.xg,.75);
    assert.equal(sim.statistics.teams[team.id].xg,.75);
    assert.equal(sim.statistics.teams[team.id].shots,1);
    assert.equal(shot.evaluationXg,sim.shooting.option.xg);
    assert.notEqual(shot.evaluationXg,shot.xg);
    const reopened=api.restoreSimulation(JSON.parse(JSON.stringify(api.snapshotSimulation(sim))));
    assert.equal(reopened.statistics.teams[team.id].xg,.75);
    assert.equal(reopened.events[reopened.ball.shot.eventIndex].evaluationXg,shot.evaluationXg);
  });
}

test('a direct free kick and a historical reference penalty retain their original xG',()=>{
  for(const fixture of [penalty({side:0,direction:1,manual:false,kind:'freeKick'}),penalty({side:0,direction:1,manual:false,reference:true})]){
    const {sim,team,shot}=fixture;
    assert.equal(shot.xg,sim.shooting.option.xg);
    assert.equal(sim.statistics.teams[team.id].xg,shot.xg);
    assert.equal(shot.evaluationXg,undefined);
  }
});

test('penalty reporting xG does not change the existing rating categorization',()=>{
  const {api,sim,taker,shot}=penalty({side:0,direction:1,manual:false});
  api.emitSimulationEvent(sim,{type:'wide',fromId:taker.id,success:false});
  const current=api.simulationPlayerRatings(sim)[taker.id];
  shot.xg=shot.evaluationXg;
  delete shot.evaluationXg;
  assert.deepEqual(api.simulationPlayerRatings(sim)[taker.id],current);
});

test('a repeated mark does not count a penalty twice and the match UI receives the same total',()=>{
  const {api,sim,team,shot}=penalty({side:0,direction:1,manual:true});
  api.markSimulationPenaltyShot(sim);
  assert.equal(sim.statistics.teams[team.id].shots,1);
  assert.equal(sim.statistics.teams[team.id].xg,.75);
  assert.equal(shot.xg,.75);
  api.synchronizeExperimentalMatch({time:sim.time,frame:api.captureSimulationFrame(sim),forcePlayers:true});
  const side=team.id==='user'?api.userSide():1-api.userSide();
  assert.equal(api.M.stats.xg[side],.75);
});

test('ordinary subsequent shots use their independent calibration and add once to the penalty total',()=>{
  const {api,sim,team,taker}=penalty({side:0,direction:1,manual:false});
  taker.position={x:30,y:6};
  api.placeSimulationBall(sim,{ownerId:taker.id,teamId:team.id,position:{x:30,y:6}});
  api.requestSimulationShot(sim);
  const event=sim.events[sim.ball.shot.eventIndex];
  assert.equal(event.xg,api.calibratedOpenPlayExpectedGoals(sim.shooting.option));
  assert.equal(event.evaluationXg,sim.shooting.option.xg);
  assert.equal(sim.statistics.teams[team.id].shots,2);
  assert.ok(Math.abs(sim.statistics.teams[team.id].xg-(.75+event.xg))<1e-9);
});
