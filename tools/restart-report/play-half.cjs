/* How long the restarts of one first half take, as JSON: the part of the restart report that has a process of its own. */
const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { takenByHand } = require('./quick-hand.cjs');
const { restartWatch } = require('./stopwatch.cjs');

const { fixture, view, played } = JSON.parse(process.argv[2]), { api } = loadGame({ quiet: true, root: path.join(view, 'src') }), { watch, restarts } = restartWatch();
playFirstHalf({ fixture, view }, watch);
process.stdout.write(JSON.stringify({ automatic: restarts.map(restart => ({ fixture, ...restart })), byHand: takenByHand({ api }, { fixture, view: played }).map(restart => ({ fixture, ...restart })) }));
