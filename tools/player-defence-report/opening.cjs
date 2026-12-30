const { duels } = require('../../src/data/match-sim.json');
const { holderId, metres } = require('./moments.cjs');

/* When a foot may be put in, as somebody who watches the match would say: from the front or the side, near enough, and with the ball in the
   open, not behind the legs of the man who has it. The game's own idea of it is left out on purpose. */
const FRONT_COSINE = 0.2, REACH_METRES = 1.35, BEHIND_COSINE = -0.35, BESIDE_LEGS_METRES = 0.3;

function timingOf(simulation, defender) {
  const { ball } = simulation, carrier = simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === holderId(simulation));
  if (!carrier) return 'free ball';
  const facing = Math.cos(wayTo(carrier, defender.position) - carrier.heading);
  if (facing < BEHIND_COSINE) return 'from behind';
  if (metres(defender.position, ball.position) > REACH_METRES) return 'too far';
  if (facing < FRONT_COSINE || besideLegs(carrier.position, defender.position, ball.position) < BESIDE_LEGS_METRES) return 'covered';
  return 'in time';
}

const wayTo = ({ position }, to) => Math.atan2(to.y - position.y, to.x - position.x);

// How far the straight way of a boot to the ball passes the man's legs.
function besideLegs(legs, from, ball) {
  const way = { x: ball.x - from.x, y: ball.y - from.y }, length = way.x ** 2 + way.y ** 2;
  const share = length ? Math.min(1, Math.max(0, ((legs.x - from.x) * way.x + (legs.y - from.y) * way.y) / length)) : 0;
  return metres({ x: from.x + way.x * share, y: from.y + way.y * share }, legs);
}

const mayTackle = (simulation, { duel }) => !duel.tackle && !duel.unsteady && duel.state !== 'grounded' && duel.nextTackleTick <= simulation.tick;
const REACHES = { tackle: duels.standingReach, slide: duels.slidingReach };

module.exports = { timingOf, mayTackle, REACHES };
