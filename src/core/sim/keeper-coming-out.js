import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerKeeperSkill, effectiveCareerSkill } from './career-attributes.js';
import { simulationInterceptPlan } from './ball-chasing.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { pointDistance, pointTowards, projectOntoSegment, valueInTable } from './geometry.js';
import { metresFromOwnGoal, ownGoal } from './own-goal.js';
import { simulationRuntime } from './simulation-runtime.js';

const { alone, race } = KEEPER_DECISIONS, { pitch, attributes } = MATCH_SIM_DATA;

/* The keeper leaves his line for two things: a ball that nobody has and that he gets to first, and a man who comes at him with nobody in
   between. For everything else he stays, so that he is never caught half-way. */

// Where he takes a ball that nobody has, if he is surely the first at it. The better he reads the game, the less he needs to be ahead.
export function ballToGoFor(simulation, team, keeper) {
  const { ball } = simulation;
  if (!isAnybodysBall(ball, team) || metresFromOwnGoal(ball.position, team) > race.withinMetres) return null;
  const { reachable, seconds, target } = simulationInterceptPlan(keeper, ball);
  if (!reachable || !isInHisBox(target, team)) return null;
  const ahead = race.aheadSeconds + (1 - skillOf(keeper)) * race.unsureSeconds;
  return rivalsOf(simulation, team).some(rival => soonestAt(rival, ball) < seconds + ahead) ? null : target;
}

function isAnybodysBall(ball, team) {
  const isTaken = ball.ownerId != null || ball.heldBy != null || ball.restart || ball.carry, isOnItsWay = ball.flight?.cross || ball.flight?.teamId === team.id;
  return !isTaken && !isOnItsWay && !isUnmetShot(ball);
}

const isUnmetShot = ({ shot }) => !!shot && !shot.saved && !shot.rebound;

function isInHisBox(place, team) {
  return metresFromOwnGoal(place, team) <= pitch.penaltyDepth - race.insideBoxMetres && Math.abs(place.y) <= pitch.penaltyWidth / 2 - race.insideBoxMetres;
}

function rivalsOf({ teams, ball }, { id }) {
  return teams.find(team => team.id !== id).players.filter(player => simulationPlayerAvailable(player) && pointDistance(player.position, ball.position) <= race.rivalsWithinMetres);
}

function soonestAt(player, ball) {
  const { reachable, seconds } = simulationInterceptPlan(player, ball);
  return reachable ? seconds : Infinity;
}

const skillOf = keeper => (effectiveCareerKeeperSkill(keeper, 'oneOnOne') + effectiveCareerSkill(keeper, 'positioning')) / (2 * attributes.maximum);

/* Before a man who comes at him alone he is out while that one is still too far away to shoot, and stands there with the angle closed when the
   shot comes. The nearer the ball gets, the less far he has to be from his line. */
export function placeBeforeLoneAttacker(simulation, team, keeper) {
  const at = placeOfLoneAttacker(simulation, team);
  if (!at) return null;
  const goal = ownGoal(team), away = pointDistance(at, goal), out = valueInTable(alone.outMetresByBall, away) * (alone.leastShare + (1 - alone.leastShare) * skillOf(keeper));
  return pointTowards({ x: goal.x, y: at.y * alone.nearPostShare }, at, out);
}

export function placeOfLoneAttacker(simulation, team) {
  const attacker = attackerWithBall(simulation, team);
  if (!attacker) return null;
  const { ball } = simulation, at = ball.flight ? simulationInterceptPlan(attacker, ball).target : ball.position, goal = ownGoal(team);
  if (pointDistance(at, goal) > alone.fromMetres || Math.abs(at.y) > alone.besideMetres) return null;
  return team.players.some(player => isInTheWay(player, at, goal)) ? null : at;
}

// Who has it, has just pushed it ahead of him or is about to get it.
function attackerWithBall(simulation, team) {
  const { ball } = simulation, attacker = simulationRuntime(simulation).byId.get(ball.ownerId ?? ball.carry?.playerId ?? ball.flight?.toId);
  return attacker && attacker.teamId !== team.id && !isOutOfHisReach(ball) ? attacker : null;
}

const isOutOfHisReach = ({ shot, heldBy, flight }) => !!shot || heldBy != null || !!flight?.cross;

function isInTheWay(player, at, goal) {
  if (player.slot === 'GK' || !simulationPlayerAvailable(player)) return false;
  const nearest = projectOntoSegment(player.position, at, goal);
  return pointDistance(nearest, player.position) <= alone.coverWidthMetres && pointDistance(nearest, at) > 0;
}
