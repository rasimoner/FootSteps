import RESTART_DATA from '../../data/match-sim-restarts.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { usesNaturalMatchClock } from './simulation-clock.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { movesFor } from '../players/move-eligibility.js';
import { simulationContactFraction } from './ball-contact.js';
import { predictSimulationBall } from './ball-physics.js';
import { emitSimulationEvent } from './ball-events.js';
import { pointDistance } from './geometry.js';

const tune = RESTART_DATA.aerial.bicycle;
const step = MATCH_SIM_DATA.clock.stepSeconds;

// Preparation is an ordinary timestamped event, so restoring a checkpoint also
// restores the committed movement. It never claims or repositions the ball.
export function prepareSimulationBicycle(simulation, control) {
  if (usesCareerGameplayRules(simulation) || !usesNaturalMatchClock(simulation) || simulation.match.phase !== 'playing' || simulation.referee.stoppage) return;
  const previous = activeBicyclePreparation(simulation);
  if (previous) { maintainBicyclePreparation(simulation, previous); return; }
  if (simulation.ball.ownerId != null) return;
  beginBicycleTakeoff(simulation, control);
}

function beginBicycleTakeoff(simulation, control) {
  const flight = simulation.ball.flight;
  if (!flight?.cross) return;
  const player = simulationRuntime(simulation).byId.get(flight.toId);
  if (!player || player.teamId !== flight.teamId || !canPrepareBicycle(simulation, player, control)) return;
  const predicted = predictedContact(simulation.ball, player);
  if (!predicted) return;
  emitSimulationEvent(simulation, { type: 'bicyclePreparation', time: simulation.time - step,
    fromId: player.id, teamId: player.teamId, fromPos: predicted.ball.position,
    height: predicted.ball.height, technique: { contactTime: simulation.time - step + predicted.seconds,
      flightIndex: flight.eventIndex, half: simulation.match.half } });
  holdBicyclePosition(player);
}

function activeBicyclePreparation(simulation) {
  for (let index = simulation.events.length - 1; index >= 0; index--) {
    const event = simulation.events[index];
    if (simulation.time - event.time > tune.maximumLeadSeconds + tune.recoverySeconds) return null;
    if (event.type === 'bicyclePreparation' && event.technique.half === simulation.match.half
        && simulation.time - step < event.technique.contactTime + tune.recoverySeconds) return event;
  }
  return null;
}

export const preparingBicycleId = simulation => usesNaturalMatchClock(simulation) ? activeBicyclePreparation(simulation)?.fromId : undefined;

function maintainBicyclePreparation(simulation, event) {
  const player = simulationRuntime(simulation).byId.get(event.fromId);
  if (!player || player.sentOff || simulation.ball.ownerId === player.id) return;
  // On a missed/intercepted cross the player still needs to come down.
  if (simulation.time - step > event.technique.contactTime + tune.contactToleranceSeconds) {
    recoverBicyclePlayer(simulation, player, event.technique.contactTime);
  }
  holdBicyclePosition(player);
}

function holdBicyclePosition(player) {
  player.target = { ...player.position };
  player.gait = 'walk';
}

function canPrepareBicycle(simulation, player, control) {
  if (manualBicycleOverride(player, control) || !bicyclePlayerAvailable(player)) return false;
  if (Math.hypot(player.velocity.x, player.velocity.y) > tune.maximumPlayerSpeed) return false;
  if (!eligibleBicycleSituation(simulation, player)) return false;
  return movesFor(name => player.attributes[name] ?? 0, player.slot).moves.includes('bicycle');
}

function manualBicycleOverride(player, control) {
  return control?.playerId === player.id && (control.stick?.strength || control.action);
}

function bicyclePlayerAvailable(player) {
  return simulationPlayerAvailable(player) && !player.duel.tackle && player.slot === 'ST';
}

function eligibleBicycleSituation(simulation, player) {
  const team = simulation.teams.find(candidate => candidate.id === player.teamId);
  const goal = { x: team.direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 };
  if (pointDistance(player.position, goal) > tune.maximumShotDistance) return false;
  if (!behindDirection(player, goal)) return false;
  return simulationRuntime(simulation).players.every(other => other.teamId === player.teamId
    || !simulationPlayerAvailable(other) || pointDistance(other.position, player.position) >= tune.minimumOpponentDistance);
}

function behindDirection(player, point) {
  const distance = pointDistance(player.position, point);
  if (!distance) return false;
  const dx = point.x - player.position.x, dy = point.y - player.position.y;
  return (dx * Math.cos(player.heading) + dy * Math.sin(player.heading)) / distance <= -tune.minimumBackwardAlignment;
}

function predictedContact(ball, player) {
  const seconds = secondsUntilContact(ball, player);
  if (seconds === null || seconds < tune.minimumLeadSeconds) return null;
  const predicted = predictSimulationBall(ball, seconds);
  return validContact(player, predicted) ? { ball: predicted, seconds } : null;
}

// He looks along the way of the ball piece by piece, for it is no straight one.
function secondsUntilContact(ball, player) {
  for (let begins = 0; begins < tune.maximumLeadSeconds; begins += step) {
    const seconds = Math.min(step, tune.maximumLeadSeconds - begins), before = predictSimulationBall(ball, begins), after = predictSimulationBall(ball, begins + seconds);
    const fraction = simulationContactFraction(player, player.position, { before, after, radius: RESTART_DATA.aerial.horizontalReach, seconds });
    if (fraction !== null) return begins + fraction * seconds;
  }
  return null;
}

function validContact(player, touching) {
  const dx = touching.position.x - player.position.x, dy = touching.position.y - player.position.y;
  return touching.height >= tune.minimumHeight && touching.height <= MATCH_SIM_DATA.ball.reachableHeight
    && touching.verticalVelocity < 0 && behindDirection(player, touching.position)
    && Math.abs(dx * Math.sin(player.heading) - dy * Math.cos(player.heading)) <= tune.maximumLateralMetres;
}

export function preparedBicycleChoice(simulation, player, { touching, time, shot }) {
  const event = activeBicyclePreparation(simulation);
  if (!event || event.fromId !== player.id || event.technique.flightIndex !== simulation.ball.flight?.eventIndex) return null;
  if (Math.abs(time - event.technique.contactTime) > tune.contactToleranceSeconds) return null;
  if (!validContact(player, touching) || !eligibleBicycleSituation(simulation, player)) return null;
  return { kind: 'bicycle', result: 'shot', option: { ...shot, style: 'bicycle', power: shot.power * tune.powerFactor } };
}

export function recoverBicyclePlayer(simulation, player, time) {
  const untilTick = Math.ceil((time + tune.recoverySeconds) / step);
  if (simulation.tick >= untilTick) return;
  player.duel.state = 'grounded';
  player.duel.untilTick = Math.max(player.duel.untilTick, untilTick);
}
