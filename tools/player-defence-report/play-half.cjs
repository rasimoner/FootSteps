/* The player defends from the moments of one first half, as JSON: the part of the player defence report that has a process of its own. */
const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { firstActions } = require('./after-the-win.cjs');
const { fingersFrom } = require('./fingers.cjs');
const { handsOffFrom } = require('./hands-off.cjs');
const { duelsFrom } = require('./habits.cjs');
const { chasesOf } = require('./loose-balls.cjs');
const { theirMoments } = require('./moments.cjs');
const { slidesAtFreeBalls } = require('./cut-passes.cjs');
const { singleTackles } = require('./single-tackles.cjs');
const { passesFrom } = require('./their-passes.cjs');
const { wholeHalves } = require('./whole-halves.cjs');
const { wholeMatches } = require('./whole-matches.cjs');

const FROM_MOMENTS = { duels: duelsFrom, fingers: fingersFrom, 'hands-off': handsOffFrom, passes: passesFrom }, FROM_HALF = { 'loose-balls': chasesOf, tackles: singleTackles, slides: slidesAtFreeBalls, wins: firstActions, halves: (_, { fixture, own }) => wholeHalves({ fixture, view: own }), matches: (_, { fixture, own }) => wholeMatches({ fixture, view: own }) };

function playHalf({ fixture, view, played, kinds }) {
  const { api } = loadGame({ quiet: true, root: path.join(view, 'src') }), moments = kinds.some(kind => FROM_MOMENTS[kind]) ? theirMoments({ fixture, view: played }) : [];
  return Object.fromEntries(kinds.map(kind => [kind, FROM_MOMENTS[kind] ? moments.flatMap(moment => FROM_MOMENTS[kind]({ api }, moment).map(run => ({ fixture, moment: moment.time, ...run }))) : FROM_HALF[kind]({ api }, { fixture, view: played, own: view })]));
}

process.stdout.write(JSON.stringify(playHalf(JSON.parse(process.argv[2]))));
