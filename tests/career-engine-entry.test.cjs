const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

test('a new career match uses V2 even if an old save contains the V1 preference', () => {
  const game = loadGame();
  game.run('S=fresh();init();S.experimentalMatchEngine=false;startMatch()');
  assert.equal(game.run('M.experimental'), true);
  assert.ok(game.run('M.simulation.workload.enabled'));
  assert.ok(game.run('M.simulation.clock'));
});

test('the former V1 start method is absent from the game', () => {
  const game = loadGame();
  assert.equal(game.run('typeof startLegacyMatch'), 'undefined');
});
