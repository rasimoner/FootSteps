const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function fresh() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73');
  return game;
}

for (const manual of [false, true]) test(`V2 active record preserves motor, clock, score and ball after reopening (${manual ? 'player' : 'manager'})`, () => {
  const game = fresh();
  game.run(`startMatch();advanceExperimentalSeconds(45);pauseLive();setCareerControl(M,${manual},()=>({}));save()`);
  const snapshot = game.json('[M.simulation.tick,M.simulation.rngState,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball.position,M.simulation.teams.map(t=>t.players.map(p=>[p.id,p.position,p.attributes.fitness]))]');
  const reopened = loadGame({ quiet: true, storage: game.storage });
  reopened.run('restoreActiveMatch();setMatchView("2d");paintLivePitch();setMatchView("3d");paintLivePitch()');
  assert.deepEqual(reopened.json('[M.simulation.tick,M.simulation.rngState,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball.position,M.simulation.teams.map(t=>t.players.map(p=>[p.id,p.position,p.attributes.fitness]))]'), snapshot);
});
