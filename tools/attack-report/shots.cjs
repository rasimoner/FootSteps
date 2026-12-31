const { carrierId, defendingTeam, depthOf, metres, placeAt } = require('../defence-report/moments.cjs');
const { isAlone } = require('../keeper-report/duels.cjs');

const ENDS = ['goal', 'save', 'wide', 'post', 'block', 'ballOut'];

/* Every shot of open play: from how far, whether nobody but the keeper was before him as he struck it, whether no defender at all was nearer to
   the goal than the ball, how far out the keeper was, and what came of it. */
function shotWatcher() {
  const struck = new Map();
  let last = null, seen = 0;
  return { watch(simulation) {
    const { events } = simulation;
    for (; seen < events.length; seen++) if (isOpenPlay(events[seen])) struck.set(seen, whenStruck(simulation, events[seen], last));
    const team = defendingTeam(simulation);
    if (team) last = { id: carrierId(simulation) ?? last?.id, isAlone: isAlone(simulation, team), keeperOut: depthOf(team.players.find(({ slot }) => slot === 'GK').position, team) };
  }, shotsOf: ({ events }) => [...struck].map(([index, shot]) => ({ ...shot, outcome: events.slice(index + 1).find(({ type }) => ENDS.includes(type))?.type ?? null })) };
}

const isOpenPlay = ({ type, penalty, restartKind }) => type === 'shot' && !penalty && !restartKind;

// The teams change ends at half-time, so where the goal is has to be asked at once.
function whenStruck({ teams }, { fromPos, xg, style, teamId, fromId }, last) {
  const shooters = teams.find(({ id }) => id === teamId), rival = teams.find(({ id }) => id !== teamId), isKnown = last?.id === fromId;
  return { metres: metres(fromPos, placeAt(0, 0, rival)), xg, style, isAlone: isKnown && last.isAlone, isThrough: isThrough(rival, fromPos), keeperOut: isKnown ? last.keeperOut : null, skill: skillOf(shooters.players.find(({ id }) => id === fromId)) };
}

// Null for one who has been taken off in the very moment he struck it.
const skillOf = shooter => (shooter ? (shooter.attributes.finishing + shooter.attributes.technique + shooter.attributes.composure) / 3 : null);

// One against one: every defender is farther from the goal line than the ball.
function isThrough(rival, ball) {
  return !rival.players.some(({ slot, sentOff, position }) => slot !== 'GK' && !sentOff && depthOf(position, rival) < depthOf(ball, rival));
}

module.exports = { shotWatcher };
