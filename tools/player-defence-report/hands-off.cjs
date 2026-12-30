const { clock } = require('../../src/data/match-sim.json');
const { takeHand } = require('../dribble-report/hand.cjs');
const { endOf, selectedOf } = require('./habits.cjs');
const { metres, onHisFeet, usersTeam } = require('./moments.cjs');

const WATCHED_STEPS = Math.round(8 / clock.stepSeconds);

/* What becomes of the ball in the eight seconds in which the player does nothing about it: he has let go of the stick, or he leads somebody else
   while a team-mate is nearer to the ball. Beside them, the same moments with the computer in his place. */
const PLAYERS = {
  'lets go of the stick': { begin: takeHand, input: () => ({}) },
  'leads another man': { begin: takeAnother, input: runsBack },
  'the computer plays': { begin: letPlay, input: () => ({}) },
};

const nearestFirst = simulation => usersTeam(simulation).players.filter(onHisFeet).toSorted((left, right) => metres(left.position, simulation.ball.position) - metres(right.position, simulation.ball.position));

// The third nearest: he is not the one to go, and near enough for a player to have him in his hand.
function takeAnother(game, checkpoint) {
  const hand = takeHand(game, checkpoint), [, , another] = nearestFirst(hand.simulation);
  return { ...hand, another };
}

// Back towards his goal, and no pass of theirs makes the player take another man.
function runsBack({ simulation, session, another }) {
  Object.assign(session, { selectedId: another.id, defending: true });
  return { x: -usersTeam(simulation).direction, y: 0 };
}

function letPlay({ api }, checkpoint) {
  const simulation = api.restoreSimulation(JSON.parse(checkpoint));
  return { simulation, session: { selectedId: nearestFirst(simulation)[0].id }, step: () => api.stepSimulation(simulation) };
}

const handsOffFrom = (game, { checkpoint }) => Object.entries(PLAYERS).map(([hand, plays]) => ({ hand, ...playOut(game, checkpoint, plays) }));

function playOut(game, checkpoint, { begin, input }) {
  const hand = begin(game, checkpoint), { simulation } = hand, since = simulation.events.length;
  let end = null;
  for (let step = 0; !end && step < WATCHED_STEPS; step++) {
    const stick = input(hand), man = selectedOf(hand);
    hand.step(stick);
    end = endOf(simulation, since, man);
  }
  const tackles = simulation.events.slice(since).filter(({ type, fromId }) => type === 'tackle' && usersTeam(simulation).players.some(({ id }) => id === fromId));
  return { end: end ?? 'they keep it', tackles: tackles.length };
}

module.exports = { handsOffFrom };
