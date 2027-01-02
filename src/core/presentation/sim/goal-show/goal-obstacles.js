import MATCH_SIM_DATA from '../../../../data/match-sim.json';
import GOAL_SHOW from '../../../../data/goal-show.json';

const { length, goalWidth } = MATCH_SIM_DATA.pitch, { goal, edge } = GOAL_SHOW.motion;
const line = length / 2, post = goalWidth / 2 + MATCH_SIM_DATA.pitch.goalPostRadius;
export const POSTS = [-1, 1].flatMap(end => [-1, 1].map(side => ({ x: end * line, z: side * post })));

/* Where a man gets to who wants to go `to`: round a post, not through a net, and not over the boards. Whoever is in a goal leaves
   it by its mouth. */
export function clearOfGoal(from, to) {
  const place = { x: clamp(to.x, edge.x), z: clamp(to.z, edge.z) };
  keepOffNet(from, place);
  for (const { x, z } of POSTS) {
    const acrossX = place.x - x, acrossZ = place.z - z, distance = Math.hypot(acrossX, acrossZ);
    if (distance < goal.postMetres && distance > 0) { place.x = x + acrossX / distance * goal.postMetres; place.z = z + acrossZ / distance * goal.postMetres; }
  }
  return place;
}

function keepOffNet(from, place) {
  const depth = Math.abs(place.x) - line, inside = goalWidth / 2 - goal.sideMetres, outside = goalWidth / 2 + goal.sideMetres;
  if (depth <= 0 || depth > goal.netDepth + goal.sideMetres || Math.abs(place.z) >= outside) return;
  if (Math.abs(from.z) < goalWidth / 2) {
    place.z = clamp(place.z, inside);
    place.x = Math.sign(place.x) * Math.min(Math.abs(place.x), line + goal.netDepth - goal.sideMetres);
  } else if (Math.abs(from.x) - line > goal.netDepth) place.x = Math.sign(place.x) * (line + goal.netDepth + goal.sideMetres);
  else place.z = Math.sign(from.z) * outside;
}

const clamp = (value, most) => Math.max(-most, Math.min(most, value));
