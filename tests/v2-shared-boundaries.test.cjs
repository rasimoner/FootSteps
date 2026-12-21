const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

test('career lineup and player skills belong to shared modules, not the retiring minute engine', () => {
  const game = loadGame();
  for (const [name, module] of [
    ['oppRadarPos', 'core/match/lineup-geometry.js'],
    ['positionPenalty', 'core/match/lineup-geometry.js'],
    ['skillMoves', 'core/players/match-player-skills.js'],
    ['recordAttribute', 'core/players/match-player-skills.js'],
    ['playerAtMarker', 'core/match/match-roster.js'],
    ['isKeeper', 'core/match/match-roster.js'],
  ]) assert.equal(game.owner(name), module, name);
  game.run('S=fresh();init();startMatch()');
  assert.equal(game.run('M.experimental'), true);
  assert.equal(game.run('M.simulation.teams.flatMap(team=>team.players).length'), 22);
});
