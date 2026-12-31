import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import WATCHING from '../../data/match-sim-watching.json';
import { takerOf } from './ball-taking.js';
import { preparingBicycleId } from './bicycle.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { footworkSpeed } from './player-movement.js';
import { angleBetween, bearing } from './shielding.js';
import { placeToStrikeAt } from './first-time-strike.js';
import { simulationRuntime } from './simulation-runtime.js';

const { abs, hypot, cos, sin, PI } = Math;
const { marking, crossing } = WATCHING, RADIANS = PI / 180;
// These are on their way to the ball itself, with nothing else to look at.
const GOES_FOR_BALL = ['press', 'receive', 'intercept', 'recover', 'holder', 'aerial'];

/* Where everybody without the ball looks while he goes where he is wanted. As long as his feet get him there in time he
   keeps the ball in front of him and steps sideways or backwards; when it is too far, or his man runs away from him, he
   turns round and runs. */
export function watchSimulationBall(simulation, control) {
  if (!usesCareerGameplayRules(simulation)) return;
  const { ball } = simulation, { players, byId } = simulationRuntime(simulation), busy = [steeredId(byId, control), ...withTheBall(simulation)];
  if (ball.heldBy != null) lookUpfield(simulation, byId.get(ball.heldBy));
  for (const player of players.filter(({ id }) => !busy.includes(id)).filter(isFreeToLook)) {
    const man = player.role === 'mark' ? byId.get(player.laneTargetId) : null;
    lookWhileMoving(player, { look: placeToWatch(player, ball, man ? { ...marking, at: man.position } : goalToHeadAt(simulation, player)), man });
  }
  openToStrike(simulation, byId.get(control?.playerId));
}

// He who waits for the ball with his shot let go stands as one who waits for a cross.
function openToStrike(simulation, player) {
  const at = player && placeToStrikeAt(simulation, player);
  if (at) Object.assign(player, { motionMode: 'watch', facingTarget: placeToWatch(player, simulation.ball, { ...crossing, at }) });
}

// The stick tells a keeper whom to serve, and never where to go.
const steeredId = (byId, control) => byId.get(control?.playerId)?.slot === 'GK' ? null : control?.playerId;

// Whoever goes for the ball runs, whatever his place in the team.
const withTheBall = simulation => [simulation.ball.ownerId, simulation.ball.carry?.playerId, simulation.ball.heldBy, takerOf(simulation)?.id, preparingBicycleId(simulation)];

// With the ball in his hands he looks for a team-mate, not at his own goal.
function lookUpfield({ teams, ball }, keeper) {
  if (keeper.slot !== 'GK' || keeper.motionMode || keeper.keeper.asked || ball.keeperPunt || ball.keeperThrow) return;
  const { direction } = teams.find(({ id }) => id === keeper.teamId);
  Object.assign(keeper, { motionMode: 'watch', facingTarget: { x: keeper.position.x + direction, y: keeper.position.y } });
}

// A keeper who has just punted the ball is still on one leg.
const isFreeToLook = player => !player.motionMode && player.keeper?.puntRecoveryUntilTick == null && simulationPlayerAvailable(player);

// However far his goal is, a keeper goes back to it facing a ball that is near and in front of him.
const retreats = ({ slot, position, target }, look) => slot === 'GK' && pointDistance(position, look) < WATCHING.keeper.retreatsWithinMetres && cos(bearing(position, look) - bearing(position, target)) < 0;

function lookWhileMoving(player, { look, man }) {
  if (retreats(player, look) || !runsThere(player, { look, man })) Object.assign(player, { motionMode: 'watch', facingTarget: look });
  else if (isTurningIntoRun(player)) Object.assign(player, { motionMode: 'watch', facingTarget: player.target });
}

/* He runs when it is far, when he still goes faster than anybody can sideways or backwards, and when the man he marks
   goes that fast. */
function runsThere(player, { look, man }) {
  const settings = WATCHING[man ? 'marker' : player.slot === 'GK' ? 'keeper' : 'outfield'], distance = pointDistance(player.position, player.target);
  if (distance <= settings.standsWithinMetres) return false;
  const at = bearing(player.position, look), looks = abs(angleBetween(player.heading, at)) < settings.seesDegrees * RADIANS;
  if (distance > (looks ? settings.keepsLookingMetres : settings.runsFromMetres)) return true;
  if (GOES_FOR_BALL.includes(player.role) && player.slot !== 'GK') return true;
  return isTooFastFor(player, player, { at, settings }) || !!man && isTooFastFor(player, man, { at, settings });
}

function isTooFastFor(player, { velocity }, { at, settings }) {
  const speed = hypot(velocity.x, velocity.y);
  return speed > settings.slowEnough * footworkSpeed(player, angleBetween(at, Math.atan2(velocity.y, velocity.x)));
}

// He is already on his way there and has only his body to bring round.
function isTurningIntoRun({ position, target, heading, velocity }) {
  const way = bearing(position, target), along = velocity.x * cos(way) + velocity.y * sin(way);
  return cos(way - heading) < WATCHING.turning.aheadCosine && along > WATCHING.turning.goesSpeed;
}

// He meets a team-mate's cross with his body open to the goal: turned to the winger he could only play it back.
function goalToHeadAt({ teams, ball }, { teamId, position }) {
  if (!ball.flight?.cross || ball.flight.teamId !== teamId) return null;
  const at = { x: teams.find(({ id }) => id === teamId).direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 };
  return pointDistance(position, at) <= RESTART_DATA.aerial.maximumShotDistance ? { ...crossing, at } : null;
}

// Half turned between the ball and his man or the goal, so that he has both before his eyes. A ball that leaves his hands is not anywhere yet.
function placeToWatch({ position, heading }, ball, other) {
  if (pointDistance(position, ball.position) < WATCHING.atHimMetres) return { x: position.x + cos(heading), y: position.y + sin(heading) };
  if (!other) return ball.position;
  const at = bearing(position, ball.position), most = other.halfTurnDegrees * RADIANS, turn = clampSimValue(angleBetween(at, bearing(position, other.at)) * other.share, -most, most);
  return { x: position.x + cos(at + turn), y: position.y + sin(at + turn) };
}
