import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { pointDistance, projectOntoSegment } from './geometry.js';

const { quickThrow } = KEEPER_DECISIONS, { goalkeeper, passing, pitch, instructions } = MATCH_SIM_DATA;

/* As long as the other team has not run back he looks for a man in front of him whom he can start an attack with: nobody near him, nobody on
   the way to him, room to run into, and enough of the others left behind by the throw. */
export function outletForFastAttack(simulation, team, keeper) {
  const rivals = rivalsOf(simulation, team), mates = matesOf(simulation, team), waysOut = mates.filter(mate => isOpenAhead(mate, { keeper, team, rivals }) && isWayOpen(keeper, mate, [...mates, ...rivals]));
  return waysOut.reduce((farthest, mate) => !farthest || upfield(mate, team) > upfield(farthest, team) ? mate : farthest, null);
}

function isOpenAhead({ position }, { keeper, team, rivals }) {
  const metres = pointDistance(keeper.position, position), ahead = { x: position.x + team.direction * quickThrow.roomAheadMetres, y: position.y };
  if (metres < quickThrow.nearestMetres || metres > quickThrow.farthestMetres || Math.abs(ahead.x) > pitch.length / 2) return false;
  if (rivals.filter(rival => upfield(rival, team) < upfield({ position }, team)).length < quickThrow.rivalsCaughtUpfield) return false;
  return rivals.every(rival => pointDistance(rival.position, position) >= quickThrow.freeMetres && pointDistance(rival.position, ahead) >= quickThrow.freeMetres);
}

// Whoever of the two teams stands in the way takes the ball instead of the one it is meant for.
function isWayOpen(keeper, mate, everybody) {
  return everybody.every(({ id, position }) => id === mate.id || pointDistance(position, projectOntoSegment(position, keeper.position, mate.position)) >= quickThrow.laneMetres);
}

const upfield = ({ position }, { direction }) => position.x * direction;

const matesOf = (simulation, team) => team.players.filter(player => player.slot !== 'GK' && !player.sentOff && (!usesCareerGameplayRules(simulation) || simulationPlayerAvailable(player)));

const rivalsOf = (simulation, team) => simulation.teams.find(candidate => candidate.id !== team.id).players.filter(simulationPlayerAvailable);

/* When there is no hurry: somebody about as far away as he likes to play it, with nobody close to him. In a career match one whom the ball gets to
   comes before all the others. */
export function safestOutlet(simulation, team, keeper) {
  if (!usesCareerGameplayRules(simulation)) return nearestToHisRange(keeper, matesOf(simulation, team), []);
  return openOutlet(simulation, team, keeper) ?? nearestToHisRange(keeper, notTooNear(simulation, team, keeper), rivalsOf(simulation, team));
}

// Null as long as somebody of either team stands in the way to every one of them: then it is better to wait.
export function openOutlet(simulation, team, keeper) {
  const rivals = rivalsOf(simulation, team), everybody = [...matesOf(simulation, team), ...rivals];
  const open = notTooNear(simulation, team, keeper).filter(mate => isWayOpen(keeper, mate, everybody));
  return nearestToHisRange(keeper, open, rivals);
}

const notTooNear = (simulation, team, keeper) => matesOf(simulation, team).filter(({ position }) => pointDistance(keeper.position, position) >= passing.minimumDistance);

function nearestToHisRange(keeper, mates, rivals) {
  const preferred = instructions[keeper.instruction]?.distributionDistance ?? goalkeeper.distributionDistance;
  const costOf = ({ position }) => Math.abs(pointDistance(keeper.position, position) - preferred) + markingCost({ position }, rivals);
  return mates.reduce((best, mate) => !best || costOf(mate) < costOf(best) ? mate : best, null);
}

function markingCost(player, rivals) {
  const { freeDistance, distanceCost } = goalkeeper.outletMarking;
  const space = rivals.reduce((closest, rival) => Math.min(closest, pointDistance(player.position, rival.position)), freeDistance);
  return (freeDistance - space) * distanceCost;
}
