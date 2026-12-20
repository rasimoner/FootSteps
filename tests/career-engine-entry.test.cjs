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

test('historical V1 fixtures use a separate explicit entry, not the normal match action', () => {
  const game = loadGame();
  game.run('S=fresh();init();startLegacyMatch()');
  assert.notEqual(game.run('M.experimental'), true);
  assert.equal(game.run('M.simulation == null'), true);
});
