const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { api } = loadGame({ page:'derbi.html', quiet:true });
const attack = () => api.controlDerby(api.createSantraPilot().simulation);
const step = (game, input) => api.stepDerby(game, input);

function defending() {
  const game = attack(), sim = game.simulation;
  const rival = sim.teams[1].players.at(-1);
  api.acquireSimulationBall(sim,rival);
  step(game);
  const defender = game.team.players.find(p=>p.id===game.selectedId);
  return { game, sim, defender, rival };
}

test('loose touches cannot change the controls before a confirmed possession',()=>{
  const {game,sim,defender} = defending();
  assert.equal(game.defending,true);
  Object.assign(sim.ball,{teamId:'home',ownerId:null,carry:null,position:{x:-12,y:-25}});
  step(game);
  assert.equal(sim.ball.ownerId,null);
  assert.equal(game.defending,true);
  api.acquireSimulationBall(sim,defender);
  step(game);
  assert.equal(game.defending,false);
  Object.assign(sim.ball,{teamId:'away',ownerId:null,carry:null,position:{x:-12,y:-25}});
  step(game);
  assert.equal(game.defending,false);
});

test('press follows the ball and releasing it gives steering back to the joystick',()=>{
  const {game,sim,defender} = defending();
  defender.position = {x:sim.ball.position.x-7,y:sim.ball.position.y};
  step(game,{action:'press'});
  assert.ok(defender.target.x>defender.position.x);
  step(game,{y:-1});
  assert.ok(defender.target.y<defender.position.y);
});

test('press tackles standing, slide requests the existing sliding duel even at short range',()=>{
  for(const [action, kind] of [['press','standing'],['slide','sliding']]) {
    const {game,sim,defender} = defending();
    defender.position = {x:sim.ball.position.x-1,y:sim.ball.position.y};
    step(game,{action});
    assert.equal(defender.duel.tackle?.kind,kind);
  }
});

test('slide respects the engine reach and switch never selects a rival',()=>{
  const {game,sim,defender} = defending();
  defender.position = {x:sim.ball.position.x-8,y:sim.ball.position.y};
  step(game,{action:'slide'});
  assert.equal(defender.duel.tackle,null);
  step(game,{action:'switch'});
  assert.notEqual(game.selectedId,defender.id);
  assert.ok(game.team.players.some(p=>p.id===game.selectedId));
});
