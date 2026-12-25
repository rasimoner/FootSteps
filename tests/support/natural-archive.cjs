const { loadGame } = require('./game.cjs');
const { loadNativeGame } = require('./native.cjs');

const seeds = [100, 109, 118, 131, 133, 136, 82, 80, 73, 74, 75, 76, 77, 78, 79, 81, 83, 84];
const searchTicks = 1800;

function career(seed) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=${seed};startMatch()`);
  return game;
}

function hasNaturalRecording(api, game) {
  const simulation = api.restoreSimulation(game.json('snapshotSimulation(M.simulation)'));
  api.observeStarRecording(simulation);
  for (let tick = 0; tick < searchTicks && !simulation.paused && simulation.match.phase !== 'ended'; tick++) {
    api.stepSimulation(simulation);
    if (api.observeStarRecording(simulation).length) return true;
  }
  return false;
}

// Rare events can move to another seed after a genuine football change.
// Find a real event quickly, then exercise the normal career recorder in the smoke test.
async function naturalRecordingCareer() {
  const api = await loadNativeGame(['restoreSimulation', 'stepSimulation', 'observeStarRecording']);
  for (const seed of seeds) {
    const game = career(seed);
    if (hasNaturalRecording(api, game)) return game;
  }
  throw new Error('No natural star recording in the bounded career fixture set.');
}

module.exports = { naturalRecordingCareer };
