/* What becomes of every attack in a few whole career matches, as JSON: the part of the attack report that has a process of its own. */
const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { configureCareer } = require('../current-career-report/driver.cjs');
const { playStepwise } = require('../current-career-report/stepwise.cjs');
const { countedIn } = require('../balance-report/counted.cjs');
const { attackWatcher } = require('./attacks.cjs');
const { defenceWatcher, tacklesOf } = require('./defenders.cjs');
const { helperWatcher } = require('./helpers.cjs');
const { shotWatcher } = require('./shots.cjs');

const { first, count, view, tactics } = JSON.parse(process.argv[2]);
process.stdout.write(JSON.stringify(Array.from({ length: count }, (_, index) => playMatch(first + index))));

function playMatch(fixture) {
  const { api, run } = loadGame({ quiet: true, root: path.join(view, 'src') }), attacks = attackWatcher(), shots = shotWatcher(), helpers = helperWatcher(api), defence = defenceWatcher();
  configureCareer({ api, run }, { fixture, seed: fixture, userTactics: tactics });
  playStepwise(api, simulation => { attacks.watch(simulation); shots.watch(simulation); helpers.watch(simulation); defence.watch(simulation); });
  const { simulation } = api.M;
  attacks.close(simulation.events);
  return { fixture, attacks: attacks.attacks, shots: shots.shotsOf(simulation), pressed: helpers.moments, tackles: tacklesOf(simulation), ...defence.seen, counts: countedIn(simulation) };
}
