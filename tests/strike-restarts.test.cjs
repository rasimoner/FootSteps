const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLab } = require('./support/lab.cjs');
const { bearingOf } = require('./support/strike.cjs');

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
  assert.ok(pass.time > whistle.time, 'a wind-up follows the whistle');
  assert.ok(Math.abs(bearingOf(taker.heading, pass.fromPos, pass.toPos)) < Math.PI / 3, 'the taker faces his pass');
  assert.ok(Math.hypot(pass.fromPos.x, pass.fromPos.y) < 0.35, 'the ball is still on the spot');
});
