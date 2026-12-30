const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');
const { api } = loadGame({ page: 'derbi.html', quiet: true });
const step = (game, input) => api.stepDerby(game, input);
const fixture = () => api.createDerby(180);
const attack = () => api.controlDerby(api.createSantraPilot().simulation);
const distance = (one, other) => Math.hypot(one.position.x-other.position.x, one.position.y-other.position.y);
const pass = { action: 'pass', power: .4 };
const shot = { action: 'shot', power: .8 };
// A derby thrown with the dice of a match that has goals in it, one of them after half-time.
function derbyWithGoals() {
  const game = api.createDerby();
  game.simulation.rngState += 7933;
  return game;
}
function until(game, check, limit = 400) {
  for (let i = 0; i < limit && !check(); i++) step(game);
  assert.ok(check(), JSON.stringify([game.simulation.tick, game.simulation.match.phase, game.waiting]));
}
function switchMode(game) {
  const before = plain(game.simulation);
  api.toggleDerbyMode(game);
  assert.deepEqual(plain(game.simulation), before);
}
test('standing diagonal starts keep the ball in reach on either side at half and full input', () => {
  for (const x of [.35,.71]) for (const y of [-x,x]) {
    const game = attack(), player = game.team.players.find(p => p.id === game.selectedId);
    for (let i = 0; i < 16; i++) {
      step(game,{ x, y, run: true });
      const b = game.simulation.ball.position;
      assert.ok(Math.hypot(b.x-player.position.x,b.y-player.position.y) < 1.2);
    }
  }
});
test('live pass survives both mode switches, receiver takes control on possession only', () => {
  const g = attack(), sim = g.simulation, first = g.selectedId;
  step(g,pass);
  const target = sim.ball.flight.toId;
  switchMode(g);
  step(g);
  switchMode(g);
  assert.equal(g.selectedId, first);
  until(g, () => sim.ball.ownerId != null);
  assert.equal(g.selectedId, target);
  assert.equal(g.selectedId, sim.ball.ownerId);
  assert.ok(sim.tick > 2);
});
test('moving pass uses one controlled touch, shot uses the shared keeper and goal pipeline', () => {
  const g = attack(), sim = g.simulation;
  for (let i=0;i<4;i++) step(g,{ x:1 });
  step(g,pass);
  until(g,()=>!!sim.ball.flight,4);
  assert.equal(sim.events.filter(e=>e.type==='pass').length,1);
  const other = attack();
  step(other,{ ...shot, x:1, y:1, power:.2 });
  assert.ok(other.simulation.ball.shot);
  until(other,()=>!other.simulation.ball.shot);
  assert.ok(other.simulation.events.some(e=>['save'].includes(e.type)));
});
test('opposition possession keeps the selected defender on the home side and responds to direction', () => {
  const g = attack(), sim = g.simulation, rival = sim.teams[1].players.at(-1);
  api.acquireSimulationBall(sim,rival);
  step(g);
  const selected = g.team.players.find(p=>p.id===g.selectedId);
  assert.ok(selected);
  const y = selected.position.y;
  step(g,{ y:-1 });
  assert.ok(selected.target.y < y);
  step(g,{ action:'switch' });
  assert.notEqual(g.selectedId,selected.id);
  assert.ok(g.team.players.some(p=>p.id===g.selectedId));
});
test('manual control leaves AI runners tactical and independent of the rival plan', () => {
  const a = attack(), b = attack(), rival = plain(a.simulation.teams[1].tactics);
  api.setDerbyTactics(a,'counter');
  api.setDerbyTactics(b,'keep');
  for (let i=0;i<15;i++) for (const g of [a,b]) step(g,{x:1});
  const mates = g => g.team.players.filter(p=>p.id!==g.selectedId && p.slot!=='GK').map(p=>plain(p.position));
  assert.notDeepEqual(mates(a),mates(b));
  assert.deepEqual(plain(a.simulation.teams[1].tactics),rival);
});
test('kickoff waits for input without consuming time, manager can take over', () => {
  const g = fixture(), sim = g.simulation;
  until(g,()=>g.waiting==='kickoff');
  const before = plain(sim);
  step(g); assert.deepEqual(plain(sim),before);
  step(g,pass);
  assert.ok(sim.ball.flight);
  assert.equal(sim.match.phase,'playing');
  const other = fixture();
  until(other,()=>other.waiting);
  switchMode(other);
  until(other,()=>other.simulation.match.phase==='playing');
});
const restarts = [['throwIn',5,-34,pass],['corner',52.5,34,pass],['goalKick',-47,0,pass],
  ['freeKick',29,1,shot],['freeKick',-10,5,pass],['penalty',41.5,0,shot]];
function setupRestart(kind,x,y) {
  const g = attack();
  api.beginSimulationRestart(g.simulation,{kind,teamId:'home',position:{x,y}});
  until(g,()=>g.waiting===kind && !g.othersMove);
  return g;
}
for(const [kind,x,y,input] of restarts) test('aim and charge '+kind+' at '+x,()=>{
  const perform = (direction,power) => {
    const g = setupRestart(kind,x,y), sim = g.simulation;
    const tick = sim.tick;
    step(g); assert.equal(sim.tick,tick);
    step(g,{...input,x:direction,y:1,power});
    until(g,()=>!sim.ball.restart);
    assert.ok(sim.events.some(e=>e.type===kind));
    assert.ok(sim.ball.shot || sim.ball.flight);
    return sim.ball.velocity;
  };
  const low = perform(1,.2), high = perform(1,.95), other = perform(-.35,.95);
  assert.ok(Math.hypot(low.x,low.y)<Math.hypot(high.x,high.y));
  assert.notDeepEqual(plain(high),plain(other));
});
test('full derby reaches both halves and final whistle in both modes including goal restarts', () => {
  for(const manual of [false,true]){
    const g = manual ? api.createDerby() : derbyWithGoals(), sim = g.simulation;
    if(!manual) switchMode(g);
    for(let i=0;i<4600 && sim.match.phase!=='ended';i++) {
      step(g,fullMatchInput(g,sim));
    }
    assert.equal(sim.match.phase,'ended');
    assert.equal(sim.match.half,2);
    assert.equal(sim.events.filter(e=>e.type==='end').length,1);
    assert.ok(sim.events.filter(e=>e.type==='kickoff').length>=2);
    assert.ok(sim.matchTime>=5400);
    if(!manual) {
      const goal = sim.events.find(e=>e.type==='goal' && e.tick>sim.clock.totalTicks/2);
      assert.ok(goal && sim.events.some(e=>e.type==='kickoff' && e.tick>goal.tick && e.teamId!==goal.teamId));
    }
  }
});

function fullMatchInput(g,sim) {
  if (g.waiting) return g.waiting==='penalty'?shot:pass;
  const input = {x:g.team.direction,run:true};
  if(sim.ball.ownerId && sim.ball.position.x*g.team.direction>29) input.action='shot';
  return input;
}
test('goal playback reads recorded frames and cannot advance the live match', () => {
  const game = derbyWithGoals();
  switchMode(game);
  const sim = game.simulation, film = api.createDerbyFilm(sim);
  for (let i=0; i<4200 && !film.available(); i++) {
    step(game);
    film.capture();
  }
  assert.ok(film.available());
  const before = plain(sim);
  film.start();
  const early = film.sample().physicsTime;
  film.advance(.5);
  assert.ok(film.sample().physicsTime > early);
  assert.ok(film.sample().physicsTime < sim.time);
  film.stop();
  assert.deepEqual(plain(sim),before);
});
test('opening manual kickoff waits at zero and sends the pass on release', () => {
  const g = fixture();
  until(g,()=>g.waiting);
  assert.equal(g.simulation.matchTime,0);
  step(g,pass);
  assert.ok(g.simulation.ball.flight);
});
test('a one-two sends the passer forward but the receiver decides whether to return it', () => {
  const g = attack(), sim = g.simulation;
  const runner = g.team.players.find(p=>p.id===g.selectedId);
  step(g,{...pass,kind:'oneTwo'});
  const receiver = sim.ball.flight.toId;
  until(g,()=>g.selectedId===receiver);
  step(g);
  assert.ok(runner.velocity.x>0 && runner.target.x>runner.position.x);
  assert.equal(sim.statistics.teams.home.passes,1);
  step(g,pass);
  assert.equal(sim.ball.flight.toId,runner.id);
  switchMode(g);
  assert.equal(g.runner,null);
});
test('a controlled keeper can distribute by hand or punt on demand', () => {
  for(const kind of ['inside','loft']) {
    const g = fixture(), sim = g.simulation;
    until(g,()=>g.waiting);
    step(g,pass);
    const keeper = g.team.players[0];
    api.claimSimulationKeeperBall(sim,keeper);
    step(g);
    assert.equal(g.selectedId,keeper.id);
    const [near] = g.team.players.filter(mate => mate !== keeper).toSorted((one,other) => distance(one,keeper)-distance(other,keeper));
    step(g,{...pass,kind,x:near.position.x-keeper.position.x,y:near.position.y-keeper.position.y});
    const outlet = sim.events.find(e=>e.type==='keeperDistribution');
    assert.equal(outlet?.kind,kind==='loft'?'punt':'throw');
    assert.equal(sim.ball.heldBy,null);
  }
});
test('manual skill gestures start existing carry patterns only near a defender',()=>{
  for(const kind of ['sombrero','stepover','roulette','cruyff']) {
    const g = attack(), sim = g.simulation;
    sim.teams[1].players[2].position = {x:21,y:3};
    step(g,{action:'skill',kind,x:1});
    assert.equal(sim.ball.carry?.skill?.kind,kind);
  }
});
test('intercepting an actual one-two never gives the opponent manual control',()=>{
  const g = attack(), sim = g.simulation;
  sim.teams[1].players[2].position = {x:23,y:2.5};
  step(g,{...pass,x:1,kind:'oneTwo'});
  until(g,()=>!!sim.ball.ownerId);
  assert.ok(sim.events.some(e=>e.type==='interception'));
  assert.equal(sim.ball.ownerId,'away-LCB');
  assert.ok(g.team.players.some(p=>p.id===g.selectedId));
  assert.equal(g.runner,null);
});
test('a queued shot takes the final stick direction before contact and always aims at the opposing end',()=>{
  for(const side of [-1,1]) {
    const g = attack(), sim = g.simulation;
    step(g,{x:1});
    step(g,{...shot,x:1,y:-side});
    for(let i=0;i<6 && !sim.ball.shot;i++) step(g,{x:1,y:side});
    const aim = sim.shooting.option.target;
    assert.equal(Math.sign(aim.y),side);
    assert.equal(aim.x,52.5);
    const other = attack();
    other.team.direction=-1;
    step(other,{...shot,x:1,y:side});
    const second = other.simulation.shooting.option.target;
    assert.equal(second.x,-52.5);
    assert.ok(Math.abs(second.y)<=34);
  }
});
test('a manager taking over a ready throw or a committed run-up keeps the restart once',()=>{
  for(const [kind,x,y,input] of [restarts[0],restarts.at(-1)]) {
    const g = setupRestart(kind,x,y), sim = g.simulation;
    if(kind==='penalty') step(g,{...input,x:1,y:-1});
    switchMode(g);
    until(g,()=>!sim.ball.restart);
    assert.equal(sim.events.filter(e=>e.type===kind).length,1);
    if(kind==='penalty') assert.ok(sim.shooting.option.target.y<0);
  }
});
test('an indirect restart only allows a pass and the throw uses the existing overhead windup',()=>{
  const g = attack(), sim = g.simulation;
  api.beginSimulationRestart(sim,{kind:'freeKick',teamId:'home',position:{x:23,y:1},indirect:true});
  until(g,()=>g.waiting);
  assert.equal(api.derbyCanShoot(g),false);
  step(g,pass);
  until(g,()=>!sim.ball.restart);
  assert.ok(sim.ball.flight && !sim.ball.shot);
  const other = setupRestart('throwIn',5,-34), ball = other.simulation.ball;
  step(other,pass);
  assert.equal(ball.heldBy,other.selectedId);
  const height = ball.height;
  step(other);
  assert.ok(ball.height>height);
  until(other,()=>!ball.restart);
  assert.equal(ball.heldBy,null);
  assert.ok(ball.velocity.y>0 && ball.height>0);
});
