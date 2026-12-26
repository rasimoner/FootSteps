const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function duel() {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;startMatch();setMatchView('3d');
    for(let i=0;i<30;i++)advanceExperimentalPlayback(.1,{maxSteps:1})`);
  const api = game.api, sim = api.M.simulation;
  const control = api.careerControl(api.M);
  const [home, away] = sim.teams;
  spacePlayers(sim);
  const defender = home.players.at(-1), opponent = away.players.at(-1), angle = -65 * Math.PI / 180;
  Object.assign(opponent, { position: { x: 5, y: -9 }, heading: Math.PI, velocity: { x: -1.5, y: 0 }, target: { x: -25, y: -9 } });
  Object.assign(defender, { position: { x: 4.5 - .65 * Math.cos(angle), y: -9 - .65 * Math.sin(angle) }, heading: angle, velocity: { x: 0, y: 0 } });
  api.placeSimulationBall(sim, { position: { x: 4.5, y: -9 }, teamId: away.id, ownerId: opponent.id });
  Object.assign(control, { manual: true, defending: true, selectedId: defender.id, switchAt: sim.time + 1 });
  return { api, sim, defender, opponent, step: (input = {}) => api.stepDerby(control, input) };
}

function spacePlayers(sim) {
  for (const [side, team] of sim.teams.entries()) {
    for (const [index, player] of team.players.entries()) player.position = { x: -26 + side * 40, y: -25 + index * 4 };
  }
}

function winBall({ sim, defender, step }) {
  step({ action: 'tackle' });
  for (let index = 0; index < 7 && sim.ball.ownerId !== defender.id; index++) step();
  assert.equal(sim.ball.ownerId, defender.id, 'a clean standing tackle starts the fixture');
}

test('turning away after a clean standing tackle does not offer the first dribble to the opponent', () => {
  const fixture = duel();
  winBall(fixture);
  const { sim, defender, step } = fixture, startY = defender.position.y;
  for (let index = 0; index < 9; index++) {
    step({ y: 1 });
    assert.equal(sim.ball.ownerId ?? sim.ball.carry?.playerId, defender.id);
  }
  assert.ok(defender.position.y > startY + .1, 'the player can move away rather than freezing');
});

function stickTowards({ position }, player) {
  const x = player.position.x - position.x, y = player.position.y - position.y, metres = Math.hypot(x, y);
  return { x: x / metres, y: y / metres };
}

test('dribbling straight into the same opponent is still punishable', () => {
  const fixture = duel();
  winBall(fixture);
  const { sim, opponent, step } = fixture;
  for (let index = 0; index < 8 && sim.ball.ownerId !== opponent.id; index++) step(stickTowards(sim.ball, opponent));
  assert.equal(sim.ball.ownerId ?? sim.ball.carry?.playerId, opponent.id);
});

test('passing straight after winning the ball remains available', () => {
  const fixture = duel();
  winBall(fixture);
  const { sim, defender, step } = fixture;
  step({ action: 'pass', x: -1, power: .18 });
  for (let count = 0; count < 6; count++) step({});
  assert.ok(sim.events.some(event => event.type === 'pass' && event.fromId === defender.id));
});

test('an autonomous exit touch uses the same close control after a standing win', () => {
  const fixture=duel(); winBall(fixture);
  const {api,sim,defender}=fixture;
  sim.ownerDecision.dribble={target:{x:defender.position.x,y:defender.position.y+5}};
  defender.target={...sim.ownerDecision.dribble.target};
  api.kickSimulationDribble(sim,defender);
  assert.equal(sim.ball.ownerId,defender.id);
  assert.equal(sim.ball.carry,null);
});

test('the slide action uses the same timing and contact geometry in either control mode', () => {
  const outcomes=[];
  for (const manual of [false,true]) {
    const {api,sim,defender,opponent}=duel();
    api.beginSimulationTackle(sim,defender,{victim:opponent,kind:'sliding',manual});
    const delay=defender.duel.tackle.contactTick-sim.tick;
    defender.duel.tackle.contactTick=sim.tick;
    api.finishSimulationTackles(sim,manual?{career:true,derby:true,playerId:defender.id}:undefined);
    const event=sim.events.find(e=>e.type==='tackle');
    outcomes.push({delay,contact:event.contact,followThrough:event.followThroughContact,foul:sim.events.some(e=>e.type==='foul')});
  }
  assert.deepEqual(outcomes[0],outcomes[1]);
});
