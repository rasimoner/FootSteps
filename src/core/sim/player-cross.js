import PASS_DATA from '../../data/player-passes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { effectiveCareerSkill } from './career-attributes.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { standsOffside } from './offside-line.js';

const { area, shares, raceSeconds, goalMetreCost, hangingMetreCost, aerialWorth, unreachableCost, offsideCost } = PASS_DATA.cross, { pitch } = MATCH_SIM_DATA, { delivery } = RESTART_DATA;

const directionOf = ({ teams }, { teamId }) => teams.find(({ id }) => id === teamId).direction;

// From out wide in the last third a high ball into the box is a cross.
export const isWideForCross = (simulation, { position, teamId }) => position.x * directionOf(simulation, { teamId }) >= delivery.openPlayX && Math.abs(position.y) >= delivery.wideY;

export function isInTheBox(simulation, { position, teamId }) {
  return position.x * directionOf(simulation, { teamId }) >= pitch.length / 2 - pitch.penaltyDepth && Math.abs(position.y) <= pitch.penaltyWidth / 2;
}

/* In front of the goal, where he can be when the ball comes down: he goes on with his run, and as far towards the spot he would score from
   as there is time for. */
export function crossPlaces(scene, secondsToCome) {
  const { receiver: { position, velocity } } = scene, seconds = secondsToCome(scene, position), run = { x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds };
  const spot = scoringSpot(run, directionOf(scene.simulation, scene.receiver));
  return shares.map(share => insidePitch({ x: run.x + (spot.x - run.x) * share, y: run.y + (spot.y - run.y) * share })).map(target => ({ target, promise: promiseOf(scene, target) }));
}

const scoringSpot = ({ x, y }, direction) => ({ x: direction * clampSimValue(x * direction, pitch.length / 2 - area.farthestFromGoal, pitch.length / 2 - area.nearestToGoal), y: clampSimValue(y, -area.side, area.side) });
const insidePitch = ({ x, y }) => ({ x: clampSimValue(x, -pitch.length / 2, pitch.length / 2), y: clampSimValue(y, -pitch.width / 2, pitch.width / 2) });

// The right man is near the goal and not so far off that everybody gets there, good in the air, and not offside.
function promiseOf({ simulation, receiver, start }, target) {
  const goal = { x: directionOf(simulation, receiver) * pitch.length / 2, y: 0 };
  return raceSeconds - pointDistance(target, goal) * goalMetreCost - pointDistance(start, target) * hangingMetreCost + aerialSkill(receiver) * aerialWorth - (standsOffside(simulation, receiver) ? offsideCost : 0);
}

// And he is at the ball, before the men who mark him.
export function crossWorth(scene, { opponentSeconds, ballSeconds, reachable }, { promise }) {
  return promise - raceSeconds + clampSimValue(opponentSeconds - ballSeconds, -raceSeconds, raceSeconds) - (reachable ? 0 : unreachableCost);
}

function aerialSkill(player) {
  const { weights } = delivery.cornerTarget;
  return Object.entries(weights).reduce((sum, [skill, weight]) => sum + weight * effectiveCareerSkill(player, skill), 0) / MATCH_SIM_DATA.attributes.maximum;
}
