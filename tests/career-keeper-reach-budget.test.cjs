const test=require('node:test');
const assert=require('node:assert/strict');
const {loadLab}=require('./support/lab.cjs');

function fixture({direction=1,distance=25,reference=false,restartKind}={}) {
  const {api}=loadLab(),sim=api.createCareerLabSimulation({seed:77,minutes:7});
  const [team,rival]=sim.teams;team.direction=direction;rival.direction=-direction;
  const shooter=team.players.find(p=>p.slot==='ST'),keeper=rival.players.find(p=>p.slot==='GK');
  shooter.position={x:(52.5-distance)*direction,y:0};keeper.position={x:50.7*direction,y:0};keeper.keeper.setSeconds=1;
  api.placeSimulationBall(sim,{ownerId:shooter.id,teamId:team.id,position:shooter.position});
  api.requestSimulationShot(sim);
  if(reference)sim.clock.model='reference';
  if(restartKind)sim.ball.shot[restartKind]=true;
  return {api,sim,keeper};
}

for(const direction of [1,-1])test(`long-shot reach accounts for movement already made (${direction})`,()=>{
  const {api,sim,keeper}=fixture({direction}),time=keeper.keeper.reactionAt+.3;
  const old=api.simulationKeeperReach(sim,keeper,time);
  keeper.position.y=1.4;
  const reach=api.simulationShotKeeperReach(sim,keeper,{time,position:keeper.position});
  assert.ok(reach.horizontal<old.horizontal);
  assert.ok(Math.abs(reach.horizontal+Math.min(1.4,old.horizontal-1.25)-old.horizontal)<1e-9);
  assert.equal(reach.vertical,old.vertical);
});

for(const options of [{distance:12},{reference:true},{restartKind:'penalty'},{restartKind:'freeKick'}])test('protected reach remains unchanged '+JSON.stringify(options),()=>{
  const {api,sim,keeper}=fixture(options),time=keeper.keeper.reactionAt+1;
  keeper.position.y=1.4;
  assert.deepEqual(api.simulationShotKeeperReach(sim,keeper,{time,position:keeper.position}),api.simulationKeeperReach(sim,keeper,time));
});

function playActualShot({seed,direction,distance,offset}) {
  const {api}=loadLab(),sim=api.createCareerLabSimulation({seed,minutes:7});
  const [team,rival]=sim.teams;team.direction=direction;rival.direction=-direction;
  sim.automaticPasses=false;sim.paused=false;
  parkPlayers(sim,direction);
  const shooter=team.players.find(p=>p.slot==='ST'),keeper=rival.players.find(p=>p.slot==='GK');
  shooter.position={x:(52.5-distance)*direction,y:0};shooter.heading=direction>0?0:Math.PI;
  keeper.position={x:50.7*direction,y:offset};keeper.keeper.setSeconds=1;
  api.placeSimulationBall(sim,{position:shooter.position,teamId:team.id,ownerId:shooter.id});
  api.requestSimulationShot(sim);
  const shotId=sim.ball.shot.eventIndex;
  for(let n=0;n<50;n++){
    api.stepSimulation(sim);
    if(sim.paused||sim.events.some(e=>e.type==='save'&&e.toId===shooter.id&&e.tick>=sim.events[shotId].tick&&e.onTarget))break;
  }
  return {sim,shotId};
}

function parkPlayers(sim,direction) {
  for(const [t,squad] of sim.teams.entries())for(const [i,p] of squad.players.entries()){
    p.position={x:(-25+t*3)*direction,y:-28+i*5};p.velocity={x:0,y:0};p.heading=direction>0?0:Math.PI;
  }
}

for(const [direction,seed] of [[1,4],[-1,6]])test(`a displaced keeper cannot count the same movement twice and the actual shot scores (${direction})`,()=>{
  const {sim,shotId}=playActualShot({seed,direction,distance:18,offset:2});
  const shot=sim.events[shotId];
  assert.ok(sim.events.some(e=>e.type==='goal'&&e.shotId===shotId));
  assert.equal(shot.keeper.contact,false);
  assert.ok(shot.keeper.availableReach<3.9);
});

for(const direction of [1,-1])test(`the close set keeper still makes a real save (${direction})`,()=>{
  const {sim,shotId}=playActualShot({seed:1,direction,distance:12,offset:0});
  assert.ok(sim.events[shotId].keeper.saved);
  assert.ok(sim.events.some(e=>e.type==='save'&&e.onTarget));
});
