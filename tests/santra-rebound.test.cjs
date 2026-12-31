const {test}=require('node:test');
const assert=require('node:assert/strict');
const {api,opening,selected,step}=require('./support/derby.cjs');
const shot={action:'shot',power:.65};
const attempts=sim=>sim.events.filter(e=>e.type==='shot' && e.teamId==='home');

function parry(team) {
  const game=opening(), sim=game.simulation, player=selected(game);
  player.position={x:40,y:2};
  sim.ball.position={x:40.4,y:2};
  api.acquireSimulationBall(sim,player);
  step(game,{action:'shot',power:.8});
  for(let i=0;i<20 && !sim.ball.shot?.saved;i++) step(game);
  assert.equal(sim.events.at(-1).kind,'parry');
  const mate=game.team.players.at(-1);
  if(team==='home') {
    mate.position={x:46.5,y:-5.2};
    sim.teams[1].players[2].position={x:32,y:-18};
  }
  return {game,sim,mate};
}

test('a parried shot can be finished once by a different player after his first control',()=>{
  const {game,sim,mate}=parry('home');
  step(game,shot);
  for(let i=0;i<15;i++) step(game);
  const touch=sim.events.find(e=>e.type==='firstTouch' && e.toId===mate.id && e.success);
  assert.ok(touch);
  assert.equal(attempts(sim).length,2);
  assert.equal(attempts(sim)[1].fromId,mate.id);
  assert.ok(attempts(sim)[1].tick>touch.tick);
});

test('a defensive recovery cancels the finish and shields a rapid second tap, then allows deliberate slides',()=>{
  const {game,sim}=parry('away');
  step(game,shot);
  for(let i=0;i<8 && !game.defending;i++) step(game);
  assert.equal(sim.ball.ownerId,'away-LCB');
  assert.equal(game.pending,null);
  const defender=selected(game);
  defender.position={x:sim.ball.position.x-1.5,y:sim.ball.position.y};
  step(game,{action:'slide'});
  assert.equal(defender.duel.tackle,null);
  for(let i=0;i<4;i++) step(game);
  assert.ok(!sim.events.some(e=>['tackle','foul'].includes(e.type)));
  assert.equal(attempts(sim).length,1);
  assert.ok(game.defending);
  selected(game).position={x:sim.ball.position.x-1.5,y:sim.ball.position.y};
  step(game,{action:'slide'});
  assert.equal(selected(game).duel.tackle?.kind,'sliding');
});

for(const cancellation of ['out','expiry','mode']) test('a rebound request cannot survive '+cancellation,()=>{
  const {game,sim,mate}=parry('home');
  step(game,shot);
  assert.ok(game.pending);
  if(cancellation==='mode') {
    api.toggleDerbyMode(game);
    api.toggleDerbyMode(game);
  } else if(cancellation==='out') {
    Object.assign(sim.ball,{position:{x:25,y:33.9},velocity:{x:0,y:12}});
    step(game);
    assert.ok(sim.events.some(e=>e.type==='ballOut'));
  } else {
    sim.ball.height=20;
    for(let i=0;i<14;i++) step(game);
  }
  assert.equal(game.pending,null);
  api.acquireSimulationBall(sim,mate);
  for(let i=0;i<4;i++) step(game);
  assert.equal(attempts(sim).length,1);
});

function touchPad(game) {
  const {loadGame,locate}=require('./support/game.cjs');
  const ui=loadGame({page:'derbi.html',quiet:true,first:[locate('derby-input.js')]});
  const nodes={};
  ui.ctx.document.getElementById=id=>nodes[id]??={
    style:{},dataset:{},firstChild:{style:{}},classList:{add(){},remove(){}},
    setPointerCapture(){},addEventListener(type,listener){this[type]=listener;},
  };
  ui.ctx.addEventListener=ui.ctx.document.addEventListener=()=>{};
  ui.ctx.performance=performance;
  const pad=ui.api.bindDerbyControls({state:()=>game,enabled:()=>true,signal(){}});
  const touch=(type,pointerId)=>nodes.shoot[type]({type,pointerId,clientX:688,clientY:221,preventDefault(){}});
  return {touch,pad};
}

test('a held shot, a new tap on recovery and a later deliberate slide stay distinct',()=>{
  const {game,sim}=parry('away'), {pad,touch}=touchPad(game);
  touch('pointerdown',1);
  for(let i=0;i<8 && !game.defending;i++) {
    step(game,pad.read());
    pad.draw();
  }
  assert.equal(sim.ball.ownerId,'away-LCB');
  touch('pointerup',1);
  assert.equal(pad.read().action,null);
  touch('pointerdown',2);
  touch('pointerup',2);
  assert.equal(pad.read().action,null);
  for(let i=0;i<4;i++) step(game,pad.read());
  assert.ok(!sim.events.some(e=>['tackle','foul'].includes(e.type)));
  deliberateSlide(game,{pad,touch});
});

function deliberateSlide(game,{pad,touch}) {
  const sim=game.simulation, defender=selected(game);
  defender.position={x:sim.ball.position.x-1.5,y:sim.ball.position.y};
  touch('pointerdown',3);
  step(game,pad.read());
  assert.equal(defender.duel.tackle?.kind,'sliding');
  touch('pointerup',3);
  for(let i=0;i<5;i++) step(game,pad.read());
  assert.ok(sim.events.some(e=>e.type==='tackle' && e.fromId===defender.id));
}
