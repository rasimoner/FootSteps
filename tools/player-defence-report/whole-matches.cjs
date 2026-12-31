const { clock } = require('../../src/data/match-sim.json');
const { openCareerMatch } = require('../body-report/career-half.cjs');
const { theOthers, usersTeam } = require('../dribble-report/moments.cjs');
const { seededRandom } = require('../strike-report/seeded-random.cjs');
const { hasReacted, trembling } = require('./fingers.cjs');
const { selectedOf } = require('./habits.cjs');
const { watchRing } = require('./ring-watch.cjs');
const { defendWith } = require('./whole-halves.cjs');

const POKE = { action: 'tackle', footOnly: true };

/* Whole matches in which the user's team attacks by itself, and somebody defends: a person who runs at the ball, a little off, and presses 0.35 s after the ring; one who lets go of the
   stick; or the computer. What they concede says how hard the game is. */
const HANDS = { 'a person who presses 0.35 s after the ring': person, 'lets go of the stick': () => () => ({}), 'the computer': null };

function wholeMatches(match) {
  return Object.entries(HANDS).map(([hand, readerOf]) => ({ hand, ...playMatch(match, readerOf) }));
}

function playMatch(match, readerOf) {
  const { api } = openCareerMatch(match);
  defendWith(api, { read: readerOf?.(api) });
  return resultOf(api.M.simulation);
}

function person(api) {
  const { simulation } = api.M, hand = { simulation, session: api.careerControl(api.M), random: seededRandom(simulation.rngState), count: 0 }, ring = watchRing(api);
  return () => {
    hand.count = Math.round(simulation.time / clock.stepSeconds);
    const seen = ring.look(simulation, selectedOf(hand)), stick = trembling(hand);
    return { touchSteering: true, ...stick, ...(hasReacted(hand, seen) ? POKE : {}) };
  };
}

function resultOf(simulation) {
  const { match: { score }, statistics: { teams } } = simulation, ours = usersTeam(simulation).id, theirs = theOthers(simulation).id;
  return { conceded: score[theirs], scored: score[ours], theirShots: teams[theirs].shots, fouls: teams[ours].fouls };
}

module.exports = { wholeMatches };
