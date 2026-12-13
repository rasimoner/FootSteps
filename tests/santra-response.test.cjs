const { test } = require('node:test');
const assert = require('node:assert/strict');
const {api,step,selected,distance,opening,strike}=require('./support/derby.cjs');

function firstSecond(run) {
  const game=opening(), player=selected(game), start={...player.position};
  for(let i=0;i<10;i++) {
    step(game,{x:.71,y:.71,run});
    assert.ok(distance(player.position,game.simulation.ball.position)<1.2);
  }
  return distance(start,player.position);
}

test('a full diagonal sprint opens a visible gap during the first second',()=>{
  assert.ok(firstSecond(true)>firstSecond(false)*1.2);
});

const shot={action:'shot',power:.7,kind:'placed'};
const shots=sim=>sim.events.filter(e=>e.type==='shot' && e.teamId==='home');

function pass(intercept=false) {
  const game=api.controlDerby(api.createSantraPilot().simulation), sim=game.simulation;
  if(intercept) sim.teams[1].players[2].position={x:23,y:2.5};
  step(game,{action:'pass',power:.4,x:1});
  const receiver=sim.ball.flight.toId;
  step(game,shot);
  assert.equal(shots(sim).length,0);
  return {game,sim,receiver};
}

test('the actual receiver fires a buffered shot once, after possession changes',()=>{
  const {game,sim,receiver}=pass();
  for(let i=0;i<16;i++) step(game);
  const touch=sim.events.find(e=>e.type==='firstTouch' && e.toId===receiver && e.success);
  assert.ok(touch);
  assert.equal(shots(sim).length,1);
  const [event]=shots(sim);
  assert.equal(event.fromId,receiver);
  assert.equal(event.style,'placed');
  assert.equal(event.tick,touch.tick+1);
});

function regain({game,sim,receiver}) {
  const mate=game.team.players.find(p=>p.id===receiver);
  api.acquireSimulationBall(sim,mate);
  for(let i=0;i<3;i++) step(game);
  assert.equal(shots(sim).length,0);
  assert.equal(game.pending,null);
}

test('an intercepted pass cancels the shot even if we immediately regain possession',()=>{
  const f=pass(true);
  for(let i=0;i<10 && !f.game.defending;i++) step(f.game);
  assert.ok(f.sim.events.some(e=>e.type==='interception' && e.success));
  assert.ok(f.game.team.players.some(p=>p.id===f.game.selectedId));
  regain(f);
});

test('an out-of-play pass cannot carry a shot through the restart',()=>{
  const f=pass(), ball=f.sim.ball;
  ball.position={x:12,y:33.9};
  ball.velocity={x:0,y:12};
  step(f.game);
  assert.ok(f.sim.events.some(e=>e.type==='ballOut'));
  assert.equal(f.game.pending,null);
  assert.equal(shots(f.sim).length,0);
});

test('an expired request cannot shoot on a late reception',()=>{
  const f=pass(), ball=f.sim.ball;
  ball.height=20;
  for(let i=0;i<14;i++) step(f.game);
  assert.equal(f.game.pending,null);
  regain(f);
});

test('manual shots from the opening pass still launch but cannot reliably lob the keeper',()=>{
  let goals=0, saves=0;
  for(const power of [.18,.4,.6,.8,1]) for(let seed=1;seed<=12;seed++) {
    const {shot,goal,save}=strike(power,seed);
    assert.equal(shot.type,'shot');
    assert.ok(shot.distance>54 && shot.power>0);
    goals+=Number(goal);
    saves+=Number(save);
  }
  assert.ok(goals<=6,goals+' goals from 60 halfway shots');
  assert.ok(saves>0);
});

test('short strikes retain normal flight, finishes and saves',()=>{
  const shots=Array.from({length:12},(_,i)=>strike(.8,i+1,'box'));
  assert.ok(shots.every(({shot})=>shot.distance<13 && shot.power>19));
  assert.ok(shots.some(s=>s.save));
  assert.ok(shots.some(s=>s.goal));
});

test('a long shot can still beat an out-of-position keeper',()=>{
  const shots=Array.from({length:12},(_,i)=>strike(.8,i+1,'exposed'));
  assert.ok(shots.some(s=>s.goal));
  assert.ok(shots.some(s=>!s.goal));
});
