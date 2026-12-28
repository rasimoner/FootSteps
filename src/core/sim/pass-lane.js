import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import PASS_DATA from '../../data/player-passes.json';
import { pointDistance, projectOntoSegment } from './geometry.js';

const { legsMetres, stretchMetres, reflexSeconds } = BODY_DATA.taking, { reachableHeight } = MATCH_SIM_DATA.ball, { enoughMetres } = PASS_DATA.openness;
const STEP = MATCH_SIM_DATA.clock.stepSeconds / 2;

/* How many metres a pass leaves between itself and the opponent who gets nearest to it: less than nothing when he can put his foot in its
   way, and never more than are enough. He runs on as he runs until he has seen where it goes, and then as fast as he can to where it comes by. */
export function clearanceOfPass(way, opponents) {
  const lane = lookAlong(way);
  return opponents.reduce((least, opponent) => leastClearance(opponent, lane, least), enoughMetres);
}

function lookAlong(way) {
  const looks = Math.ceil(way.ballSeconds / STEP), places = [];
  const placeAt = look => places[look] ??= way.placeAfter(Math.min(look * STEP, way.ballSeconds));
  return { looks, placeAt, stride: pointDistance(placeAt(0), placeAt(1)) };
}

/* The same as from every single look, for a fraction of the work: he and the ball can only come so much nearer to each other from one look
   to the next, so those that cannot bring him nearer than `least` are left out. */
function leastClearance(opponent, { looks, placeAt, stride }, least) {
  const closing = stride + opponent.limits.maxSpeed * STEP;
  for (let look = 1; look <= looks;) {
    const seconds = look * STEP, to = placeAt(look), metres = clearance(opponent, { from: placeAt(look - 1), to, seconds });
    if (to.height <= reachableHeight) least = Math.min(least, metres);
    const suddenly = seconds <= reflexSeconds ? stretchMetres - legsMetres : 0;
    look += Math.max(1, Math.floor((metres - suddenly - least) / closing));
  }
  return least;
}

function clearance(opponent, { from, to, seconds }) {
  const { velocity, limits } = opponent, before = Math.min(seconds, limits.reactionSeconds), after = seconds - before;
  const place = { x: opponent.position.x + velocity.x * before, y: opponent.position.y + velocity.y * before };
  const reach = (seconds <= reflexSeconds ? legsMetres : stretchMetres) + Math.min(limits.acceleration * after ** 2 / 2, limits.maxSpeed * after);
  return pointDistance(projectOntoSegment(place, from, to), place) - reach;
}
