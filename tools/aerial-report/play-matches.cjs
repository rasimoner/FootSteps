/* What becomes of every ball in the air in a few whole career matches, as JSON: the part of the aerial report that has a process of its own. */
const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { configureCareer } = require('../current-career-report/driver.cjs');
const { playStepwise } = require('../current-career-report/stepwise.cjs');
const { countedIn } = require('../balance-report/counted.cjs');
const { highBallWatcher } = require('./high-balls.cjs');
const { leapWatcher } = require('./leaps.cjs');
const { aerialIncidents, aerialStrikes } = require('./strikes.cjs');

const { first, count, view, tactics } = JSON.parse(process.argv[2]);
process.stdout.write(JSON.stringify(Array.from({ length: count }, (_, index) => playMatch(first + index))));

function playMatch(fixture) {
  const { api, run } = loadGame({ quiet: true, root: path.join(view, 'src') }), watcher = highBallWatcher(), leaps = leapWatcher();
  configureCareer({ api, run }, { fixture, seed: fixture, userTactics: tactics });
  playStepwise(api, simulation => { watcher.watch(simulation); leaps.watch(simulation); });
  const { simulation } = api.M;
  return { fixture, highBalls: watcher.highBalls, leaps: leaps.balls, strikes: aerialStrikes(simulation), incidents: aerialIncidents(simulation), counts: countedIn(simulation) };
}
