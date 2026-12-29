const { test } = require('node:test');
const assert = require('node:assert/strict');
const {api,step,duel,selected,distance,opening}=require('./support/derby.cjs');

function challenge(fixture,action) {
  const {game,sim}=fixture;
  step(game,{action});
  for(let i=0;i<8 && !sim.events.some(e=>e.type==='tackle');i++) step(game);
  return sim.events.find(e=>e.type==='tackle');
}

test('a ball-first slide frees the ball without giving the original carrier an instant second touch',()=>{
  const f=duel({angle:45}), {sim,game,victim}=f;
  const event=challenge(f,'slide');
  assert.equal(event.contact,'ball');
  assert.equal(event.result,'loose');
  assert.equal(sim.ball.ownerId,null);
  assert.ok(Math.hypot(sim.ball.velocity.x,sim.ball.velocity.y)>0);
  step(game);
  assert.notEqual(sim.ball.ownerId,victim.id);
  assert.ok(!sim.events.some(e=>e.type==='foul'));
  assert.ok(event.preparationSeconds<=.3+1e-8);
});

test('a slide from behind that misses both ball and runner is not a foul',()=>{
  const f=duel({angle:195});
  assert.equal(challenge(f,'slide').contact,'none');
  assert.equal(f.sim.ball.ownerId ?? f.sim.ball.carry?.playerId,f.victim.id);
  assert.ok(!f.sim.events.some(e=>e.type==='foul'));
});

test('another player can win the loose ball on the next physical touch',()=>{
  const f=duel(), {sim,game}=f;
  assert.equal(challenge(f,'slide').contact,'ball');
  const mate=game.team.players.at(-1);
  mate.position={...sim.ball.position};
  step(game);
  assert.equal(sim.ball.ownerId,mate.id);
  assert.equal(game.selectedId,mate.id);
});

test('a late body-first slide gives a real free kick to the opponent',()=>{
  const f=duel({angle:45});
  for(let i=0;i<3;i++) step(f.game);
  assert.equal(challenge(f,'slide').contact,'player');
  assert.ok(f.sim.events.some(e=>e.type==='foul'));
  assert.equal(f.sim.ball.restart.kind,'freeKick');
  assert.equal(f.sim.ball.restart.teamId,'away');
});

test('standing pressure wins and retains a reachable ball',()=>{
  const f=duel({range:1.5});
  assert.equal(challenge(f,'press').result,'won');
  for(let i=0;i<8;i++) step(f.game);
  assert.equal(f.sim.ball.ownerId,f.defender.id);
  assert.equal(f.game.defending,false);
  assert.ok(!f.sim.events.some(e=>e.type==='foul'));
});

for(const action of ['press','slide']) test(action+' cannot foul after winning the ball during preparation',()=>{
  const {game,sim,defender}=duel(action==='press'?{range:5,speed:4}:{range:3});
  if(action==='slide') for(let i=0;i<3;i++) step(game);
  for(let i=0;i<12;i++) step(game,game.defending ? {action} : {});
  assert.ok(sim.events.some(e=>e.type==='firstTouch' && e.toId===defender.id && e.tick>7 && e.success));
  assert.equal(sim.ball.ownerId,defender.id);
  assert.ok(!sim.events.some(e=>e.type==='foul'));
});

test('a teammate controlling the ball cancels the outstanding challenge',()=>{
  const {game,sim,defender}=duel();
  step(game,{action:'slide'});
  assert.ok(defender.duel.tackle);
  const mate=game.team.players.at(-1);
  mate.position={...sim.ball.position};
  api.acquireSimulationBall(sim,mate);
  for(let i=0;i<8;i++) step(game);
  assert.equal(sim.ball.ownerId,mate.id);
  assert.equal(game.selectedId,mate.id);
  assert.ok(!sim.events.some(e=>['tackle','foul'].includes(e.type)));
});

function chase(gap) {
  const game=opening(), sim=game.simulation, runner=selected(game), rival=sim.teams[1].players.at(-1);
  Object.assign(runner,{position:{x:0,y:3},heading:0,velocity:{x:6,y:0},target:{x:28,y:3}});
  sim.ball.position={x:.62,y:3};
  api.acquireSimulationBall(sim,runner);
  Object.assign(rival,{position:{x:gap,y:3},heading:0,velocity:{x:6,y:0},target:{x:14,y:3}});
  return {game,sim,runner,rival};
}

test('a chasing rival can sprint from behind without sliding through a shielded runner',()=>{
  const {game,sim,runner,rival}=chase(-2);
  for(let i=0;i<10;i++) step(game,{run:true,x:1});
  assert.ok(distance(runner.position,rival.position)<2.3);
  assert.ok(!sim.events.some(e=>e.kind==='sliding'));
});

test('a nearby exposed ball is challenged before the next tactical replan',()=>{
  const {game,sim,rival}=chase(1.5);
  rival.duel.nextPlanTick=sim.tick+6;
  step(game,{run:true,x:1});
  assert.ok(rival.duel.tackle || sim.ball.ownerId===rival.id);
  for(let i=0;i<5;i++) step(game,{run:true,x:1});
  assert.ok(sim.events.some(e=>e.type==='tackle' && e.fromId===rival.id ||
    e.type==='firstTouch' && e.toId===rival.id && e.success));
});

test('on the diagonal run the fullback attempts a standing challenge, wins and does not foul afterwards',()=>{
  const game=opening(), sim=game.simulation;
  const back=sim.teams[1].players.find(p=>p.slot==='RB');
  let attempt;
  for(let i=0;i<95 && !game.defending;i++) {
    step(game,{x:1,y:.3,run:true});
    attempt ??= back.duel.tackle;
  }
  assert.equal(attempt?.kind,'standing');
  assert.equal(sim.ball.ownerId,back.id);
  for(let i=0;i<4;i++) step(game);
  assert.ok(!sim.events.some(e=>e.type==='foul'));
  assert.equal(sim.ball.teamId,'away');
});

test('career close marking holds the goal-side lane without a tackle or target switch',()=>{
  const {game,sim,victim,defender}=duel({range:2});
  game.separateTackles=true;
  const initial=game.selectedId;
  for(let i=0;i<8;i++){
    step(game,{action:'mark'});
    assert.equal(game.selectedId,initial);
    assert.equal(defender.motionMode,'jockey');
    assert.ok(['jog','run'].includes(defender.gait));
    assert.ok(defender.target.x<victim.position.x);
    assert.ok(!defender.duel.tackle);
  }
  assert.ok(!sim.events.some(e=>['tackle','foul'].includes(e.type) && e.fromId===initial));
});

// Half turned to him: he has the man before his eyes and can go with him either way.
const sees=(defender,victim)=>{
  const at=Math.atan2(victim.position.y-defender.position.y,victim.position.x-defender.position.x), looks=Math.atan2(defender.facingTarget.y-defender.position.y,defender.facingTarget.x-defender.position.x);
  return Math.abs(Math.atan2(Math.sin(looks-at),Math.cos(looks-at)))<Math.PI/3;
};

test('career close marking follows stick direction with a controlled gait and releases to sprint',()=>{
  const {game,defender,victim}=duel({range:2});
  game.separateTackles=true;
  step(game,{action:'mark',x:0,y:1});
  assert.equal(defender.motionMode,'jockey');
  assert.ok(sees(defender,victim));
  assert.ok(defender.velocity.y>0);
  step(game,{x:0,y:1,run:true});
  assert.equal(defender.motionMode,'manualSteering');
  assert.equal(defender.gait,'sprint');
});

test('close marking does not change the original derby or chase a distant player',()=>{
  const original=duel({range:2});
  step(original.game,{action:'mark'});
  assert.equal(original.defender.motionMode,'manualSteering');
  const distant=duel({range:15});
  distant.game.separateTackles=true;
  step(distant.game,{action:'mark'});
  assert.notEqual(distant.defender.motionMode,'jockey');
});
