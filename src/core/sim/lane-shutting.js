import DEFENCE_DATA from '../../data/match-sim-team-defence.json';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance, projectOntoSegment } from './geometry.js';
import { metresFromOwnGoal } from './own-goal.js';

const settings = DEFENCE_DATA.shutsPass;

/* Who steps into the way of the short pass that would hurt his team the most while somebody else goes to the man on the ball, and where he stands for it. He
   comes out of the midfield, and only as far as he can without leaving a hole there. */
export function whoShutsPass(defence, presser) {
  const { simulation: { ball, teams }, team, available, plan } = defence, helpers = available.filter(({ line }) => line !== 'defence');
  const passerId = ball.ownerId ?? ball.carry?.playerId, others = team.players.filter(player => player.id !== presser.id && simulationPlayerAvailable(player));
  if (passerId == null) return null;
  return teams.find(({ id }) => id !== team.id).players.filter(rival => rival.id !== passerId && simulationPlayerAvailable(rival) && isWithinReach(rival, { ball, team }))
    .map(outlet => ({ outlet, danger: dangerOf(outlet, team, others), ...nearestTo({ from: ball.position, to: outlet.position }, helpers, plan) }))
    .filter(({ metres, player, outlet }) => metres <= settings.stepsOutMetres && !isShut({ from: ball.position, to: outlet.position }, others.filter(other => other !== player)))
    .toSorted((left, right) => right.danger - left.danger)[0];
}

// A short pass, and one that brings them nearer to the goal.
function isWithinReach({ slot, position }, { ball, team }) {
  const metres = pointDistance(position, ball.position);
  return slot !== 'GK' && metres >= settings.leastMetres && metres <= settings.mostMetres && metresFromOwnGoal(position, team) <= metresFromOwnGoal(ball.position, team);
}

// The nearer to the goal and the farther from everybody he gets it, the worse.
function dangerOf({ position }, team, others) {
  return Math.min(settings.freeMetres, ...others.map(other => pointDistance(other.position, position))) - metresFromOwnGoal(position, team);
}

function nearestTo(lane, helpers, plan) {
  return helpers.map(player => ({ player, place: placeInLane(player, lane) }))
    .map(({ player, place }) => ({ player, place, metres: Math.max(pointDistance(player.position, place), pointDistance(plan.get(player.id).target, place)) }))
    .toSorted((left, right) => left.metres - right.metres)[0] ?? { metres: Infinity };
}

// He takes the shortest way into it, but does not stand at the feet of either of them.
function placeInLane({ position }, { from, to }) {
  const share = clampSimValue(pointDistance(from, projectOntoSegment(position, from, to)) / pointDistance(from, to), settings.leastShare, settings.mostShare);
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

// Whoever stands beside the man it would go to is his marker, and does not shut anything.
const isShut = ({ from, to }, others) => others.some(({ position }) => pointDistance(position, to) > settings.besideMetres && pointDistance(projectOntoSegment(position, from, to), position) <= settings.shutMetres);
