const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { penalty } = require('../src/data/match-sim-restarts.json');

function fixture({ side = 0, direction = 1, reference = false } = {}) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch();pauseLive()');
  const {api}=game, sim=api.M.simulation, team=sim.teams[side], opponent=sim.teams[1-side];
  team.direction=direction; opponent.direction=-direction;
  if(reference) sim.clock.model='reference';
  const owner=team.players.find(p=>p.slot==='ST');
  owner.position={x:42*direction,y:2}; owner.heading=direction>0?0:Math.PI;
  api.placeSimulationBall(sim,{ownerId:owner.id,teamId:team.id,position:{...owner.position}});
  return {api,sim,team,owner};
}

for(const side of [0,1]) for(const direction of [-1,1]) for(const manual of [false,true]) {
  test(`open-play chance reports calibrated xG: side ${side}, direction ${direction}, manual ${manual}`,()=>{
    const {api,sim,team,owner}=fixture({side,direction});
    if(manual) api.finishManualShot(sim,owner,{action:'shot',power:.55,x:0,y:0});
    else api.requestSimulationShot(sim);
    const event=sim.events[sim.ball.shot.eventIndex], original=sim.shooting.option.xg;
    assert.equal(event.evaluationXg,original);
    assert.equal(event.xg,api.calibratedOpenPlayExpectedGoals(sim.shooting.option));
    assert.notEqual(event.xg,original);
    assert.equal(sim.statistics.teams[team.id].shots,1);
    assert.equal(sim.statistics.teams[team.id].xg,event.xg);
    const reopened=api.restoreSimulation(JSON.parse(JSON.stringify(api.snapshotSimulation(sim))));
    assert.equal(reopened.events[reopened.ball.shot.eventIndex].xg,event.xg);
    assert.equal(reopened.events[reopened.ball.shot.eventIndex].evaluationXg,original);
  });
}

test('distance, blockage, pressure and original chance quality retain monotone effects',()=>{
  const {api}=fixture(), xg=api.calibratedOpenPlayExpectedGoals;
  const chance={xg:.1,distance:12,blocked:0,pressure:0};
  for(const worse of [{distance:25},{blocked:.8},{pressure:.9},{xg:.02}])
    assert.ok(xg({...chance,...worse})<xg(chance));
  assert.ok(xg({...chance,distance:7})>xg(chance));
  assert.ok(xg({...chance,xg:.6})>xg(chance));
  assert.ok(xg({...chance,distance:60})<.01);
});

test('reference and direct free kicks and penalties keep their independent original statistics',()=>{
  const {api,sim,team}=fixture({reference:true});
  api.requestSimulationShot(sim);
  assert.equal(sim.statistics.teams[team.id].xg,sim.shooting.option.xg);
  for(const kind of ['penalty','freeKick'])for(const manual of [false,true]){
    const {api,sim,team,owner}=fixture(), position={x:kind==='penalty'?41.5:32,y:0};
    owner.position={...position};
    api.placeSimulationBall(sim,{teamId:team.id,position});
    api.beginSimulationRestart(sim,{kind,teamId:team.id,position,taker:owner});
    Object.assign(sim.ball.restart,{receiverId:team.players.find(p=>p.id!==owner.id&&p.slot!=='GK').id,delivery:{kind:'direct'},...(manual?{input:{action:'shot',power:.55,x:0,careerRestart:true}}:{})});
    api.releasePositionedSimulationRestart(sim);
    const event=sim.events[sim.ball.shot.eventIndex];
    assert.equal(event.restartKind,kind);
    const expected = kind==='penalty' ? penalty.expectedGoals : undefined;
    assert.equal(event.xg,expected ?? sim.shooting.option.xg);
    assert.equal(event.evaluationXg,expected == null ? undefined : sim.shooting.option.xg);
  }
});

test('calibrated chance does not change existing player rating classification',()=>{
  const {api,sim,owner}=fixture();
  api.requestSimulationShot(sim);
  const event=sim.events[sim.ball.shot.eventIndex];
  api.emitSimulationEvent(sim,{type:'wide',fromId:owner.id,success:false});
  const current=api.simulationPlayerRatings(sim)[owner.id];
  event.xg=event.evaluationXg;delete event.evaluationXg;
  assert.deepEqual(api.simulationPlayerRatings(sim)[owner.id],current);
});

test('actual keeper positioning and goal angle still influence the reported chance',()=>{
  const {api,sim,team,owner}=fixture();
  const opponents=sim.teams.find(t=>t.id!==team.id);
  const keeper=opponents.players.find(p=>p.slot==='GK');
  for(const defender of opponents.players.filter(p=>p.slot!=='GK')) defender.position={x:-25,y:25};
  owner.position={x:40.5,y:0};keeper.position={x:51,y:0};
  const centred=api.evaluateSimulationShot(sim,owner);
  keeper.position={x:51,y:5};
  const displaced=api.evaluateSimulationShot(sim,owner);
  assert.ok(api.calibratedOpenPlayExpectedGoals(displaced)>api.calibratedOpenPlayExpectedGoals(centred));
  keeper.position={x:51,y:0};
  owner.position={x:52.5-12*Math.cos(Math.PI/3),y:12*Math.sin(Math.PI/3)};
  const narrow=api.evaluateSimulationShot(sim,owner);
  assert.ok(narrow.angle<centred.angle);
  assert.ok(api.calibratedOpenPlayExpectedGoals(narrow)<api.calibratedOpenPlayExpectedGoals(centred));
});
