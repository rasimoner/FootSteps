const { metres, onThePitch, carrierId, defendingTeam, depthOf, placeAt } = require('./moments.cjs');
const { pitch } = require('../../src/data/match-sim.json');

const POST_DEPTH_METRES = 4, PENALTY_SPOT_METRES = 11, CROSSING_DEPTH_METRES = 18, WIDE_METRES = 14, BETWEEN_MOMENTS_SECONDS = 0.5;

/* Who stands at the near post, the far post and the penalty spot while an opponent has the ball where a cross comes from: the distance of
   the nearest defender to each. Crosses themselves are too rare in a half to count. */
function crossWatcher() {
  const crosses = [];
  let nextAt = 0;
  return { crosses, watch(simulation) {
    const team = defendingTeam(simulation);
    if (!team || simulation.time < nextAt || !canBeCrossed(simulation, team)) return;
    nextAt = simulation.time + BETWEEN_MOMENTS_SECONDS;
    crosses.push(lookAt(simulation.ball.position, team));
  } };
}

const canBeCrossed = (simulation, team) => carrierId(simulation) != null && Math.abs(simulation.ball.position.y) > WIDE_METRES && depthOf(simulation.ball.position, team) < CROSSING_DEPTH_METRES;

function lookAt(ball, team) {
  const defenders = onThePitch(team), side = Math.sign(ball.y), post = pitch.goalWidth / 2;
  const nearestTo = (depth, y) => Math.min(...defenders.map(({ position }) => metres(position, placeAt(depth, y, team))));
  return { near: nearestTo(POST_DEPTH_METRES, side * post), spot: nearestTo(PENALTY_SPOT_METRES, 0), far: nearestTo(POST_DEPTH_METRES, -side * post) };
}

module.exports = { crossWatcher };
