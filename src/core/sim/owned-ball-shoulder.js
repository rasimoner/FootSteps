import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime } from './simulation-runtime.js';
import { planningDistance } from './geometry.js';
import { simulationDurationTicks, simulationPlayerAvailable } from './duel-state.js';
import { shoulderForce } from './shoulder-duels.js';
import { endSimulationCarry } from './dribbling.js';
import { goForBall } from './ball-taking.js';
import { emitSimulationEvent } from './ball-events.js';

const settings = MATCH_SIM_DATA.duels.ownedBallShoulder;

export function runningAtChallengeSpeed(player) {
  return speed(player) >= settings.runningSpeed;
}

export function prepareOwnedBallShoulder(simulation, defender, carrier) {
  if (!runningAtChallengeSpeed(defender) || !canShoulder(simulation, defender, carrier) || !runningSideBySide(defender, carrier)) return false;
  const gain = shoulderForce(defender) - shoulderForce(carrier);
  const slowed = gain >= 0 ? carrier : defender;
  slowed.shoulderSpeedRatio = MATCH_SIM_DATA.duels.shoulderSpeedRatio;
  defender.shoulderAfterTick = carrier.shoulderAfterTick = simulation.tick + simulationDurationTicks(MATCH_SIM_DATA.duels.shoulderCooldownSeconds);
  simulationRuntime(simulation).ownedBallShoulder = { defender, carrier, slowed, gain };
  return true;
}

function canShoulder(simulation, defender, carrier) {
  if (!carrier || carrier.teamId === defender.teamId || !simulationPlayerAvailable(carrier) || simulation.referee.stoppage) return false;
  if (planningDistance(defender.position, carrier.position) > settings.reach) return false;
  return simulation.tick >= Math.max(defender.shoulderAfterTick ?? 0, carrier.shoulderAfterTick ?? 0);
}

function runningSideBySide(defender, carrier) {
  const defenderSpeed = speed(defender), carrierSpeed = speed(carrier);
  if (carrierSpeed < settings.carrierSpeed) return false;
  const direction = { x: carrier.velocity.x / carrierSpeed, y: carrier.velocity.y / carrierSpeed };
  const alignment = dot(defender.velocity, direction) / defenderSpeed;
  const gap = { x: defender.position.x - carrier.position.x, y: defender.position.y - carrier.position.y };
  const sideways = Math.abs(gap.x * direction.y - gap.y * direction.x);
  return alignment >= settings.minimumAlignment && Math.abs(dot(gap,direction)) <= settings.maximumForeAft && sideways >= settings.minimumSideGap;
}

export function finishOwnedBallShoulder(simulation) {
  const runtime = simulationRuntime(simulation), contact = runtime.ownedBallShoulder;
  if (!contact) return;
  runtime.ownedBallShoulder = null;
  const { defender, carrier, slowed, gain } = contact;
  const won = gain >= settings.forceMargin && ballWithinReach(simulation.ball, defender, carrier);
  if (won) knockOffBall(simulation, contact);
  emitSimulationEvent(simulation, { type: 'duel', kind: 'shoulder', fromId: defender.id, toId: carrier.id,
    fromPos: { ...defender.position }, toPos: { ...carrier.position }, slowedId: slowed.id, success: won });
  for (const player of [defender, carrier]) simulation.statistics.teams[player.teamId].duels++;
}

/* A shoulder moves the man, not the ball: it rolls on without him, and he needs a moment before he can play it again. The
   winner goes for it, and has it when his boot is there. */
function knockOffBall(simulation, { defender, carrier }) {
  const { ball } = simulation;
  endSimulationCarry(simulation);
  delete ball.strike;
  Object.assign(ball, { ownerId: null, velocity: { x: carrier.velocity.x * settings.looseSpeedShare, y: carrier.velocity.y * settings.looseSpeedShare },
    lastTouchId: carrier.id, lastTouchTeamId: carrier.teamId, excludedId: carrier.id, controlAfterTick: simulation.tick + carrier.limits.reactionTicks });
  if (ball.control) ball.control = null;
  goForBall(simulation, defender);
}

function ballWithinReach(ball, defender, carrier) {
  return (ball.ownerId ?? ball.carry?.playerId) === carrier.id && planningDistance(defender.position, ball.position) <= settings.controlReach;
}

const speed = ({ velocity }) => Math.hypot(velocity.x, velocity.y);
const dot = (left, right) => left.x * right.x + left.y * right.y;
