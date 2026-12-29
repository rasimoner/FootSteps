const {test}=require('node:test');
const assert=require('node:assert/strict');
const {api,opening,step,distance}=require('./support/derby.cjs');

function touchline(teamId,near=false) {
  const game=opening(), sim=game.simulation;
  const team=sim.teams.find(t=>t.id===teamId), other=sim.teams.find(t=>t!==team);
  const winger=team.players.find(p=>p.slot==='RW'), keeper=team.players[0];
  Object.assign(winger,{position:{x:8,y:33},heading:-Math.PI/2,velocity:{x:0,y:0}});
  if(near) Object.assign(keeper,{position:{x:8,y:33.9},velocity:{x:0,y:0}});
  Object.assign(sim.ball,{position:{x:8,y:34.3},ownerId:null,carry:null,lastTouchTeamId:other.id});
  api.resolveSimulationBallOut(sim,{position:{x:8,y:33.9},velocity:{x:0,y:4},height:0,verticalVelocity:0},{startTime:sim.time-.1,seconds:.1});
  return {game,sim,winger,keeper,other,restart:sim.ball.restart};
}

function waitForThrow(game) {
  const sim=game.simulation;
  for(let i=0;i<140 && sim.ball.restart;i++) step(game);
  const event=sim.events.find(e=>e.type==='throwIn');
  assert.ok(event);
  assert.ok(event.nearestOpponentDistance>=2);
  assert.ok(sim.ball.height>1.5);
  return event;
}

for(const side of ['home','away']) {
  test(side+' chooses an outfielder even if the keeper is nearest',()=>{
    const {game,sim,winger,keeper,restart}=touchline(side,true);
    assert.ok(distance(keeper.position,restart.position)<distance(winger.position,restart.position));
    assert.equal(restart.takerId,winger.id);
    if(side==='home') api.toggleDerbyMode(game);
    assert.equal(waitForThrow(game).fromId,winger.id);
    assert.equal(sim.events.filter(e=>e.type==='throwIn').length,1);
  });
  test(side+' does not wait for unrelated runners after the ball crosses the line',()=>{
    const {game,sim,restart}=touchline(side);
    const out=sim.events.find(e=>e.type==='ballOut');
    for(let i=0;i<100 && !game.waiting && restart.stage!=='ready';i++) step(game);
    assert.ok(game.waiting==='throwIn'|| restart.stage==='ready');
    assert.ok(sim.time-out.time<3,'ready after '+(sim.time-out.time));
  });
}

test('early throw waits for legal distance and plays once with the first direction and power',()=>{
  const {game,sim,other,restart}=touchline('home');
  const rival=other.players.at(-1);
  rival.position={x:8,y:33.5};
  step(game,{action:'pass',power:.8,x:1,y:-1});
  assert.ok(restart.input);
  assert.notEqual(restart.stage,'ready');
  step(game,{action:'pass',power:.2,x:-1,y:-1});
  assert.equal(restart.input.power,.8);
  waitForThrow(game);
  assert.ok(sim.ball.velocity.x>0 && sim.ball.velocity.y<0);
  for(let i=0;i<4;i++) step(game);
  assert.equal(sim.events.filter(e=>e.type==='pass' && e.tick>7).length,1);
  assert.equal(game.pending,null);
});

test('an early throw cannot start with a displaced ball or a nearby opponent',()=>{
  const {game,sim,other,restart}=touchline('home');
  sim.ball.position.x+=1;
  step(game,{action:'pass',power:.5,x:1,y:-1});
  for(let i=0;i<30;i++) step(game);
  assert.equal(restart.stage,'positioning');
  sim.ball.position={...restart.position};
  const rival=other.players.at(-1);
  rival.position={x:8,y:33.5};
  rival.velocity={x:0,y:0};
  step(game);
  assert.notEqual(restart.stage,'ready','he may have it in his hands already, but does not throw it');
  waitForThrow(game);
});

test('without an eligible outfielder the restart waits instead of handing the throw to the keeper',()=>{
  const game=opening(), sim=game.simulation;
  for(const player of game.team.players) player.sentOff=player.slot!=='GK';
  api.beginSimulationRestart(sim,{teamId:'home',kind:'throwIn',position:{x:8,y:34}});
  for(let i=0;i<3;i++) step(game);
  assert.equal(sim.ball.restart.takerId,null);
  assert.equal(sim.ball.heldBy,null);
  assert.ok(!sim.events.some(e=>e.type==='throwIn'));
});
