/* V8 compiles the engine for the objects that it has met, and throws that away when one of them changes its shape: the first match with an injury once took
   43 % longer for it (docs/aerial-play-report.md). What the generator keeps of itself is in tests/random.test.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { labFixture } = require('./support/lab.cjs');

const shotOf = option => { const { api, simulation } = labFixture({ seed: 731 }), shooter = simulation.teams[0].players.at(-1);
  api.releaseSimulationShot(simulation, shooter, { ...api.evaluateSimulationShot(simulation, shooter), ...option });
  return simulation.ball.shot;
};

test('a penalty has the same fields as every other shot', () => {
  const [penalty, shot] = [shotOf({ penalty: true }), shotOf({})];
  assert.deepEqual(Object.keys(penalty), Object.keys(shot));
  assert.deepEqual([penalty.penalty, shot.penalty], [true, undefined]);
});

test('whoever has his fields is not given them again when the match is taken up anew, as it is after an injury', () => {
  const { api, simulation } = labFixture({ seed: 731 }), fields = ['instruction', 'push'], players = simulation.teams.flatMap(team => team.players);
  api.simulationRuntime(simulation);
  for (const player of players) for (const field of fields) {
    assert.ok(field in player, `every player has ${field}`);
    Object.defineProperty(player, field, { get: () => undefined, set() { assert.fail(`${field} is written again`); } });
  }
  api.invalidateSimulationRuntime(simulation);
  assert.equal(api.simulationRuntime(simulation).players.length, players.length);
});
