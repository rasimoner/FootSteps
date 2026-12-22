// Real V2 career checkpoint for online and offline browser smoke. Historical JSON fixtures remain unchanged.
const assert = require('node:assert/strict');
const { loadGame } = require('./game.cjs');

const career = loadGame({ quiet: true, historical: false });
career.run('S=fresh();init();S.matchSalt=73;S.matchDurationMinutes=3;startMatch();setMatchView("3d")');
career.run('advanceExperimentalSeconds(60)');
for (let step = 0; career.api.matchSecond() < 1800 && step < 1000; step++) {
  assert.equal(career.api.M.pause, false, 'fixture must not be interrupted');
  career.api.advanceExperimentalSeconds(.1);
}
assert.equal(career.api.matchClock(), '30:00');
career.api.pauseLive();
career.api.save();
process.stdout.write(career.storage.get('msv4'));
