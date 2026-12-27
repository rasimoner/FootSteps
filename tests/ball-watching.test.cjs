const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture, bearingOf } = require('./support/strike.cjs');
const { facingKeeper } = require('./support/keeper-shots.cjs');

const GOAL_LINE = require('../src/data/match-sim.json').pitch.length / 2, DEGREES = 180 / Math.PI, BOTH = [0, 1], turnedFrom = ({ heading, position }, spot) => Math.abs(bearingOf(heading, position, spot)) * DEGREES;
const stands = player => Object.assign(player, { velocity: { x: 0, y: 0 }, target: { ...player.position } });

// The man with the ball stays on it, wherever the test puts him.
function hold({ api, simulation, carrier }, steps, each) {
  simulation.automaticPasses = false;
  for (let step = 0; step < steps; step++) {
    const { position } = carrier;
    api.stepSimulation(simulation);
    Object.assign(carrier, { position: { ...position }, velocity: { x: 0, y: 0 } });
    each(step);
  }
}

for (const side of BOTH) test(`a keeper keeps the ball in front of him while he goes to his place (${side ? 'ours' : 'theirs'})`, () => {
  const fixture = facingKeeper({ side, metres: 22, aside: 14, keeperY: -2.5 }), { simulation, keeper } = fixture, from = keeper.position.y;
  let farthest = 0;
  hold(fixture, 15, () => { farthest = Math.max(farthest, turnedFrom(keeper, simulation.ball.position)); });
  assert.ok(Math.abs(keeper.position.y - from) > 0.8, 'he does move');
  assert.ok(farthest < 45, `turned ${farthest.toFixed(0)} degrees away`);
});

test('sideways and backwards he gets on more slowly than straight ahead, and sets off more slowly', () => {
  const { api, carrier: man } = strikeFixture();
  const secondsTo = facing => {
    Object.assign(man, { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, heading: facing, target: { x: 0, y: 12 }, gait: 'sprint', motionMode: 'watch', facingTarget: { x: 100 * Math.cos(facing), y: 100 * Math.sin(facing) } });
    let steps = 0;
    while (man.position.y < 5 && steps < 100) { api.integrateSimPlayer(man, null); steps++; }
    return { steps, pace: man.velocity.y };
  };
  const [ahead, sideways, backwards] = [Math.PI / 2, 0, -Math.PI / 2].map(secondsTo);
  assert.ok(sideways.steps > ahead.steps && backwards.steps >= sideways.steps, `${ahead.steps}, ${sideways.steps} and ${backwards.steps} steps`);
  assert.ok(sideways.pace < ahead.pace * 0.85);
});

test('a keeper with a striker near him goes back to his goal facing him', () => {
  const fixture = facingKeeper({ metres: 14, out: 10 }), { simulation, keeper } = fixture;
  hold(fixture, 8, () => assert.ok(turnedFrom(keeper, simulation.ball.position) < 45, 'he does not turn his back on him'));
});

/* One man of the other team marks another, both in midfield with nobody else about. */
function marking({ man, marker, ball }) {
  const fixture = strikeFixture({ position: ball }), [attack, defence] = fixture.simulation.teams, marked = attack.players[8], defender = defence.players[4];
  Object.assign(marked, { position: { ...man } });
  Object.assign(defender, { position: { ...marker }, role: 'mark', laneTargetId: marked.id });
  for (const player of [marked, defender]) stands(player);
  return { ...fixture, marked, defender };
}

function watchFor({ api, simulation, defender }, steps) {
  for (let step = 0; step < steps; step++) {
    delete defender.motionMode;
    api.watchSimulationBall(simulation);
    api.integrateSimPlayer(defender, null);
  }
}

test('a marker stands half turned, with the ball and his man before his eyes', () => {
  const fixture = marking({ ball: { x: 0, y: 0 }, man: { x: 18, y: 16 }, marker: { x: 19, y: 14 } }), { defender, marked, simulation } = fixture;
  defender.heading = 0;
  watchFor(fixture, 8);
  const ball = turnedFrom(defender, simulation.ball.position), man = turnedFrom(defender, marked.position);
  assert.ok(ball < 55, `the ball is ${ball.toFixed(0)} degrees off`);
  assert.ok(man < 135, `his man is ${man.toFixed(0)} degrees off`);
});

test('a man who runs in behind has his marker turn round and run with him', () => {
  const fixture = marking({ ball: { x: 0, y: 0 }, man: { x: 18, y: 1 }, marker: { x: 19, y: 0 } }), { defender, marked } = fixture;
  Object.assign(defender, { heading: Math.PI, target: { x: 34, y: 1 }, gait: 'sprint' });
  marked.velocity = { x: 7, y: 0 };
  watchFor(fixture, 12);
  assert.ok(Math.cos(defender.heading) > 0.5, 'he looks where he runs');
  assert.ok(defender.velocity.x > 3, `at ${defender.velocity.x.toFixed(1)} m/s`);
});

for (const side of BOTH) test(`a striker who waits for a cross opens his body to the goal and keeps the ball in sight (${side ? 'ours' : 'theirs'})`, () => {
  const { api, simulation } = strikeFixture(), team = simulation.teams[side], striker = team.players.at(-1), goal = { x: team.direction * GOAL_LINE, y: 0 };
  Object.assign(striker, { position: { x: goal.x - 11 * team.direction, y: 1 }, heading: Math.PI / 2 });
  stands(striker);
  Object.assign(simulation.ball, { ownerId: null, carry: null, position: { x: goal.x - 12 * team.direction, y: 16 }, height: 3, flight: { teamId: team.id, toId: striker.id, cross: true } });
  for (let step = 0; step < 8; step++) { delete striker.motionMode; api.watchSimulationBall(simulation); api.integrateSimPlayer(striker, null); }
  assert.ok(turnedFrom(striker, goal) < 40, `the goal is ${turnedFrom(striker, goal).toFixed(0)} degrees off`);
  assert.ok(turnedFrom(striker, simulation.ball.position) < 80, `the ball is ${turnedFrom(striker, simulation.ball.position).toFixed(0)} degrees off`);
});

test('a keeper who has just played the ball out goes on watching it, also when the stick has him', () => {
  const fixture = facingKeeper({ metres: 22 }), { api, simulation, keeper, carrier } = fixture;
  simulation.ball.ownerId = null;
  api.watchSimulationBall(simulation, { playerId: keeper.id });
  assert.equal(keeper.motionMode, 'watch');
  Object.assign(simulation.ball, { position: { ...keeper.position } });
  Object.assign(keeper, { motionMode: null, facingTarget: null, heading: 1 });
  api.watchSimulationBall(simulation, { playerId: carrier.id });
  assert.ok(turnedFrom(keeper, keeper.facingTarget) < 1, 'nor does he turn for a ball that is only leaving his hands');
});

test('nobody who has the ball, or is on the ground, is told where to look', () => {
  const { api, simulation, carrier } = strikeFixture(), [, { players: [, fallen] }] = simulation.teams;
  Object.assign(fallen.duel, { state: 'grounded', untilTick: simulation.tick + 20 });
  api.watchSimulationBall(simulation);
  for (const player of [carrier, fallen]) assert.notEqual(player.motionMode, 'watch');
});

test('a laboratory match, which has none of the career rules, goes on as it did', () => {
  const { api, simulation } = strikeFixture();
  simulation.clock.model = 'reference';
  api.watchSimulationBall(simulation);
  assert.ok(simulation.teams.every(({ players }) => players.every(({ motionMode }) => motionMode !== 'watch')));
});
