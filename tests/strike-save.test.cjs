const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');

function careerDuringWindup() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch();pauseLive()');
  const { api } = game, { simulation } = api.M;
  simulation.paused = false;
  for (let step = 0; step < 900 && simulation.ball.strike?.contactAt == null; step++) api.stepSimulation(simulation);
  assert.ok(simulation.ball.strike, 'a wind-up is under way');
  return { game, api, simulation };
}

test('a career saved during a wind-up reopens in the same swing and plays the same match', () => {
  const { game, api, simulation } = careerDuringWindup();
  game.run('save()');
  const reopened = loadGame({ quiet: true, storage: new Map(game.storage) });
  const restored = reopened.api.M.simulation;
  assert.deepEqual(plain(restored.ball.strike), plain(simulation.ball.strike));
  for (let step = 0; step < 100; step++) { api.stepSimulation(simulation); reopened.api.stepSimulation(restored); }
  assert.deepEqual(plain(restored.ball), plain(simulation.ball));
  assert.deepEqual(plain(restored.events), plain(simulation.events));
});

test('a career from format 18 opens without a strike in progress', () => {
  const { api } = loadGame({ quiet: true });
  const step = api.SAVE_MIGRATIONS.find(migration => migration.from === 18);
  assert.equal(step.to, 19);
  const state = { schemaVersion: 18, activeMatch: { kept: true } };
  step.run(state);
  assert.deepEqual(plain(state.activeMatch), { kept: true });
});
