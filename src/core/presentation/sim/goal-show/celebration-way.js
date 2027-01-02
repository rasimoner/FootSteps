import MATCH_SIM_DATA from '../../../../data/match-sim.json';
import GOAL_SHOW from '../../../../data/goal-show.json';

const { way: tune, motion } = GOAL_SHOW, { length, width, goalWidth } = MATCH_SIM_DATA.pitch;

/* Which way the scorer runs off: where there is room, towards the corner and the people behind it, without turning on his heel. `others`
   are the men who are near him, `end` is which goal the ball is in, 1 or -1. */
export function celebrationWay(scorer, others, end) {
  const ways = Array.from({ length: tune.directions }, (_, index) => 2 * Math.PI * index / tune.directions).map(angle => ({ x: Math.sin(angle), z: Math.cos(angle) }));
  const worth = way => roomOf(scorer, way) * tune.edge + appeal(scorer, way, end) - others.reduce((sum, other) => sum + crowding(scorer, way, other), 0);
  return ways.filter(way => !isInMouth(scorer) || -end * way.x >= tune.leavesGoal).map(way => ({ way, worth: worth(way) })).reduce((best, next) => next.worth > best.worth ? next : best).way;
}

function appeal({ x, z, vx, vz }, way, end) {
  const toX = end * length / 2 - x, toZ = (Math.sign(z) || 1) * width / 2 - z, corner = Math.hypot(toX, toZ) || 1, speed = Math.hypot(vx, vz);
  return tune.crowd * way.x * end * tune.corner + tune.corner * (way.x * toX + way.z * toZ) / corner + tune.turn * (way.x * vx + way.z * vz) / (speed + 1);
}

// Whoever stands there can only go back on to the pitch: behind him is the net and beside him are the posts.
const isInMouth = ({ x, z }) => Math.abs(x) > length / 2 - tune.edgeMetres && Math.abs(z) < goalWidth / 2 + motion.goal.sideMetres;

// What share of the way he would like to run is on the pitch and not into the goal.
function roomOf({ x, z }, way) {
  const free = (at, step, most) => step === 0 ? Infinity : (Math.sign(step) * most - at) / step;
  const toEdge = Math.min(free(x, way.x, length / 2 - tune.edgeMetres), free(z, way.z, width / 2 - tune.edgeMetres)), toLine = free(x, way.x, length / 2 - tune.edgeMetres);
  const intoGoal = toLine < tune.lookMetres && Math.abs(z + way.z * toLine) < goalWidth / 2 + motion.goal.sideMetres;
  return Math.max(0, Math.min(1, (intoGoal ? toLine / 2 : toEdge) / tune.lookMetres));
}

function crowding(scorer, way, { x, z }) {
  const along = Math.max(0, Math.min(tune.lookMetres, (x - scorer.x) * way.x + (z - scorer.z) * way.z)), off = Math.hypot(scorer.x + way.x * along - x, scorer.z + way.z * along - z);
  return along === 0 ? 0 : tune.crowded * Math.max(0, 1 - off / tune.clearMetres);
}
