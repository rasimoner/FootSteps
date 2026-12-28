/* What the player does with the ball from the moments of one first half, as JSON: the part of the dribble report that has a process of its own. */
const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { momentsOf } = require('./moments.cjs');
const { turnFrom } = require('./turns.cjs');
const { touchFrom } = require('./first-touches.cjs');
const { moveFrom } = require('./moves.cjs');

const KINDS = { turns: { moments: 'holding', playFrom: turnFrom }, touches: { moments: 'coming', playFrom: touchFrom }, moves: { moments: 'holding', playFrom: moveFrom } };

function playHalf({ fixture, view, played, kinds }) {
  const { api } = loadGame({ quiet: true, root: path.join(view, 'src') }), moments = momentsOf({ fixture, view: played });
  return Object.fromEntries(kinds.map(kind => [kind, moments[KINDS[kind].moments].flatMap(moment => KINDS[kind].playFrom({ api }, moment).map(run => ({ fixture, moment: moment.time, ...run })))]));
}

process.stdout.write(JSON.stringify(playHalf(JSON.parse(process.argv[2]))));
