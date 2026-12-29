const { clock } = require('../../src/data/match-sim.json');
const { takeHand } = require('../dribble-report/hand.cjs');
const { holderId, metres, usersTeam } = require('./moments.cjs');
const { mayTackle, timingOf } = require('./opening.cjs');

const WATCHED_SECONDS = 8, FOOT_METRES = 1.7, SLIDE_METRES = 2.6, SEES_AFTER_STEPS = 2, NEAR_METRES = 2.2;
const POKE = { action: 'tackle', footOnly: true };

/* What people do when the opponent has the ball. `timed` watches the ball and puts his foot in when it is in the open; it takes him a
   moment to see that. */
const HABITS = {
  'runs at the ball and tackles': hand => at(hand, FOOT_METRES, POKE) ?? { ...towardsBall(hand), run: true },
  'follows closely and tackles': hand => at(hand, FOOT_METRES, POKE) ?? follow(hand),
  'runs at the ball and slides': hand => at(hand, SLIDE_METRES, { action: 'slide' }) ?? { ...towardsBall(hand), run: true },
  'holds the press button': () => ({ action: 'press' }),
  'calls the second man': () => ({ help: true }),
  'waits for the opening': hand => (hand.openSteps >= SEES_AFTER_STEPS ? POKE : follow(hand)),
  'does nothing': () => ({}),
};

function duelsFrom(game, { checkpoint }) {
  return Object.keys(HABITS).map(habit => ({ habit, ...playOut(game, checkpoint, HABITS[habit]) }));
}

function playOut(game, checkpoint, habit) {
  const hand = takeHand(game, checkpoint), { simulation } = hand, since = simulation.events.length, timings = [];
  let steps = 0, end = null;
  while (!end && steps < WATCHED_SECONDS / clock.stepSeconds) {
    const man = selectedOf(hand);
    hand.openSteps = timingOf(simulation, man) === 'in time' && mayTackle(simulation, man) ? (hand.openSteps ?? 0) + 1 : 0;
    const input = habit(hand);
    if (['tackle', 'slide'].includes(input.action) && mayTackle(simulation, man)) timings.push(timingOf(simulation, man));
    hand.step(input);
    steps++;
    end = endOf(simulation, since, man);
  }
  return { end: end ?? 'they keep it', seconds: Number((steps * clock.stepSeconds).toFixed(1)), timings };
}

const selectedOf = ({ simulation, session }) => usersTeam(simulation).players.find(({ id }) => id === session.selectedId);

// Whoever wins the ball is in the player's hand from then on: `man` is the one he had until then.
function endOf(simulation, since, man) {
  const { ball, match, events } = simulation, ours = usersTeam(simulation).players;
  if (events.slice(since).some(({ type, fromId }) => type === 'foul' && ours.some(({ id }) => id === fromId))) return 'foul';
  const holder = ours.find(({ id }) => id === holderId(simulation));
  if (holder) return holder.id === man.id ? 'won' : 'won by a team-mate';
  return ball.restart || match.phase !== 'playing' ? 'over' : null;
}

function at(hand, reach, press) {
  const { simulation } = hand, man = selectedOf(hand);
  return metres(man.position, simulation.ball.position) <= reach && mayTackle(simulation, man) ? { ...towardsBall(hand), ...press } : null;
}

function towardsBall({ simulation, session }) {
  const { ball } = simulation, { position } = selectedOf({ simulation, session }), away = metres(position, ball.position) || 1;
  return { x: (ball.position.x - position.x) / away, y: (ball.position.y - position.y) / away };
}

// Far from the man the button has nobody to follow yet: he runs there first.
function follow(hand) {
  const { simulation } = hand, isNear = metres(selectedOf(hand).position, simulation.ball.position) <= NEAR_METRES;
  return isNear ? { action: 'mark' } : { ...towardsBall(hand), action: 'mark' };
}

module.exports = { duelsFrom, selectedOf, towardsBall, HABITS };
