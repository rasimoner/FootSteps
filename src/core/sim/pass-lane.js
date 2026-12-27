import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { pointDistance, projectOntoSegment } from './geometry.js';

const { legsMetres, stretchMetres, reflexSeconds } = BODY_DATA.taking, { reachableHeight } = MATCH_SIM_DATA.ball, STEP = MATCH_SIM_DATA.clock.stepSeconds / 2;

/* How many metres a pass leaves between itself and the opponent who gets nearest to it: less than nothing when he can put his foot in its
   way. He runs on as he runs until he has seen where it goes, and then as fast as he can to where it comes by. */
export function clearanceOfPass(way, opponents) {
  let least = Infinity, from = way.placeAfter(0);
  for (let seconds = STEP; seconds < way.ballSeconds + STEP; seconds += STEP) {
    const to = way.placeAfter(Math.min(seconds, way.ballSeconds));
    if (to.height <= reachableHeight) for (const opponent of opponents) least = Math.min(least, clearance(opponent, { from, to, seconds }));
    from = to;
  }
  return least;
}

function clearance(opponent, { from, to, seconds }) {
  const { velocity, limits } = opponent, before = Math.min(seconds, limits.reactionSeconds), after = seconds - before;
  const place = { x: opponent.position.x + velocity.x * before, y: opponent.position.y + velocity.y * before };
  const reach = (seconds <= reflexSeconds ? legsMetres : stretchMetres) + Math.min(limits.acceleration * after ** 2 / 2, limits.maxSpeed * after);
  return pointDistance(projectOntoSegment(place, from, to), place) - reach;
}
