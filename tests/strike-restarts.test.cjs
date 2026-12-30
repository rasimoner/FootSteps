const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLab, plain } = require('./support/lab.cjs');
const { bearingOf } = require('./support/strike.cjs');
const { pass: { plannedWindupSeconds } } = require('../src/data/match-sim-strikes.json');
const { quickThrow: { mostSeconds } } = require('../src/data/match-sim-keeper-decisions.json');
const { clock: { stepSeconds } } = require('../src/data/match-sim.json');

// Whoever stands in the way, by then he plays it.
const CALMED_DOWN_TICKS = mostSeconds / stepSeconds;

function career(seed = 5) {
  const { api } = loadLab(), scenario = api.createLabScenario({ seed });
  return { api, simulation: api.createSimulation({ ...scenario, match: true, ball: { ...scenario.ball, ownerId: null }, durationSeconds: 420, workload: true }) };
}

const playerOf = (simulation, id) => simulation.teams.flatMap(team => team.players).find(player => player.id === id);

for (const kickoffTeam of [0, 1]) test(`team ${kickoffTeam}: the kick-off is struck, not teleported off a turned back`, () => {
  const { api, simulation } = career();
  simulation.match.kickoffTeamId = simulation.teams[kickoffTeam].id;
  let whistle = null, pass = null;
  for (let count = 0; count < 400 && !pass; count++) {
    api.stepSimulation(simulation);
    whistle ??= simulation.events.find(event => event.type === 'kickoff');
    pass = simulation.events.find(event => event.type === 'pass');
  }
  const taker = playerOf(simulation, pass.fromId);
  assert.equal(whistle.fromId, taker.id);
  assert.ok(pass.time - whistle.time >= plannedWindupSeconds - 1e-6, 'the whole wind-up follows the whistle');
  assert.ok(Math.abs(bearingOf(taker.heading, pass.fromPos, pass.toPos)) < Math.PI / 3, 'the taker faces his pass');
  assert.ok(Math.hypot(pass.fromPos.x, pass.fromPos.y) < 0.35, 'the ball is still on the spot');
});

for (const manual of [false, true]) test(`${manual ? 'manual' : 'planned'}: the keeper turns to his man before he throws`, () => {
  const { api, simulation, keeper, receiver } = heldBall(manual);
  const control = { derby: true, playerId: keeper.id, stick: { x: 0, y: 0, strength: 0 }, receiver, request: { action: 'pass' } };
  api.advanceSimulationKeeperPossession(simulation, manual ? control : undefined);
  assert.equal(simulation.ball.heldBy, keeper.id, 'he does not throw over his shoulder');
  const restored = api.restoreSimulation(plain(api.snapshotSimulation(simulation)));
  assert.equal(restored.ball.keeperThrow.outlet.toId, simulation.ball.keeperThrow.outlet.toId);
  for (let count = 0; count < 12 && simulation.ball.heldBy != null; count++) { simulation.tick++; api.advanceSimulationKeeperPossession(simulation); }
  const thrown = simulation.events.findLast(event => event.type === 'keeperDistribution');
  assert.equal(thrown.kind, 'throw');
  assert.ok(Math.abs(bearingOf(keeper.heading, thrown.fromPos, thrown.toPos)) < Math.PI / 4);
  assert.equal(simulation.ball.keeperThrow, undefined);
});

function heldBall(manual) {
  const { api, simulation } = career();
  const team = simulation.teams[0], keeper = team.players.find(player => player.slot === 'GK');
  const receiver = team.players.find(player => player.slot !== 'GK');
  simulation.match.phase = 'playing';
  keeper.position = { x: -44 * team.direction, y: 0 };
  keeper.heading = team.direction > 0 ? Math.PI : 0;
  keeper.instruction = 'shortGK';
  receiver.position = { x: -32 * team.direction, y: 4 };
  api.claimSimulationKeeperBall(simulation, keeper);
  if (!manual) simulation.ball.heldSinceTick = simulation.tick - CALMED_DOWN_TICKS;
  return { api, simulation, keeper, receiver };
}
