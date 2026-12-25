import MATCH_SIM_DATA from '../../data/match-sim.json';
import SANTRA_DATA from '../../data/santra.json';

const { gaits } = MATCH_SIM_DATA.movement, { reach } = SANTRA_DATA.stick;

/* A stick let go under the strike button does not mean "stop". He goes on the way he was running, at the gait he was
   running in, and the leg swings out of that run; a touch still ahead of him he runs down first. */
export function runIntoStrike(owner, { gait, touch }) {
  const reached = gaitReached(owner);
  if (!reached) return;
  const { x, y } = owner.velocity, stride = reach / Math.hypot(x, y);
  owner.gait = gaits[gait] > gaits[reached] ? gait : reached;
  owner.target = touch ? { ...touch } : { x: owner.position.x + x * stride, y: owner.position.y + y * stride };
}

// The gait his speed is nearest to, or null for a player who is as good as standing.
function gaitReached({ velocity, limits, carrySpeedRatio }) {
  const share = Math.hypot(velocity.x, velocity.y) / (limits.maxSpeed * carrySpeedRatio), distance = pace => Math.abs(pace - share);
  const nearest = Object.keys(gaits).reduce((best, gait) => distance(gaits[gait]) < distance(gaits[best]) ? gait : best);
  return distance(gaits[nearest]) < distance(0) ? nearest : null;
}
