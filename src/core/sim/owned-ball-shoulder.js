import MATCH_SIM_DATA from '../../data/match-sim.json';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';
import { planningDistance } from './geometry.js';
import { isInShoulderRun, simulationDurationTicks, simulationPlayerAvailable } from './duel-state.js';
import { fitCarryTarget } from './dribble-evaluation.js';
import { shoulderForce } from './shoulder-duels.js';
import { loseTheBall } from './lost-ball.js';
import { loseBalance } from './unsteady.js';
import { goForBall } from './ball-taking.js';
import { emitSimulationEvent } from './ball-events.js';

const settings = MATCH_SIM_DATA.duels.ownedBallShoulder;

export function runningAtChallengeSpeed(player) {
  return speed(player) >= settings.runningSpeed;
}

/* Side by side with the man on the ball he puts his shoulder in. On the run the two lean on each other for a few strides, the
   longer the more even they are, and then one of them has got in front. A man who only walks is moved off the ball at once. */
export function prepareOwnedBallShoulder(simulation, defender, carrier) {
  if (!runningAtChallengeSpeed(defender) || !canShoulder(simulation, defender, carrier) || !runningSideBySide(defender, carrier, settings)) return false;
  const seconds = speed(carrier) < settings.strideSpeed ? 0 : struggleSeconds(gainOver(defender, carrier));
  simulation.defending.shoulderRun = { defenderId: defender.id, carrierId: carrier.id, sinceTick: simulation.tick, untilTick: simulation.tick + simulationDurationTicks(seconds),
    gained: 0, luck: (drawSimulationRandom(simulation) * 2 - 1) * settings.luck };
  return true;
}

function struggleSeconds(gain) {
  const uneven = Math.min(1, Math.abs(gain) / settings.clearGain);
  return settings.longestSeconds - uneven * (settings.longestSeconds - settings.shortestSeconds);
}

function canShoulder(simulation, defender, carrier) {
  if (!carrier || simulation.defending.shoulderRun || carrier.teamId === defender.teamId || !simulationPlayerAvailable(carrier) || simulation.referee.stoppage) return false;
  if (planningDistance(defender.position, carrier.position) > settings.reach) return false;
  return simulation.tick >= Math.max(defender.shoulderAfterTick ?? 0, carrier.shoulderAfterTick ?? 0);
}

function runningSideBySide(defender, carrier, { minimumAlignment, maximumForeAft, minimumSideGap }) {
  const carrierSpeed = speed(carrier);
  if (carrierSpeed < settings.carrierSpeed) return false;
  const { ahead, aside, direction } = besideHim(defender, carrier);
  return dot(defender.velocity, direction) / speed(defender) >= minimumAlignment && Math.abs(ahead) <= maximumForeAft && Math.abs(aside) >= minimumSideGap;
}

// Where he is from the man on the ball, along the way that one runs and to its left.
function besideHim({ position }, carrier) {
  const pace = speed(carrier), direction = { x: carrier.velocity.x / pace, y: carrier.velocity.y / pace };
  const gap = { x: position.x - carrier.position.x, y: position.y - carrier.position.y };
  return { ahead: dot(gap, direction), aside: gap.y * direction.x - gap.x * direction.y, direction };
}

// A stick that points elsewhere takes him out of it.
export const staysInShoulderRun = (simulation, player, { stick, victim }) => !!victim && isInShoulderRun(simulation, player)
  && (!stick.strength || dot(stick, victim.velocity) >= settings.stays.minimumAlignment * speed(victim));

// Whoever is leant on on the run does not stop to shield the ball: he runs on and leans back.
export function runOnUnderShoulder({ defending, ownerDecision }, owner) {
  const pace = speed(owner);
  if (defending.shoulderRun?.carrierId !== owner.id || ownerDecision.selected !== 'shield' || !pace) return;
  const stride = settings.lookMetres / pace;
  Object.assign(ownerDecision, { selected: 'dribble', dribble: { target: fitCarryTarget({ x: owner.position.x + owner.velocity.x * stride, y: owner.position.y + owner.velocity.y * stride }) } });
}

// He keeps pace with the man on the ball and leans on him. Neither gets away from the other but by his strength or a turn.
export function runShoulderToShoulder(defender, carrier) {
  const pace = speed(carrier);
  if (!pace) return;
  const { ahead, aside, direction } = besideHim(defender, carrier), side = (Math.sign(aside) || 1) * settings.leanMetres, reach = settings.lookMetres;
  Object.assign(defender, { gait: 'sprint', motionMode: null, target: { x: carrier.position.x + direction.x * reach - direction.y * side, y: carrier.position.y + direction.y * reach + direction.x * side },
    shoulderSpeedRatio: Math.min(1, (pace - ahead * settings.catchUpRate) / defender.limits.maxSpeed) });
}

export function finishOwnedBallShoulder(simulation) {
  const { defending, tick } = simulation, run = defending.shoulderRun;
  if (!run) return;
  const { byId } = simulationRuntime(simulation), defender = byId.get(run.defenderId), carrier = byId.get(run.carrierId);
  if (!areStillAtIt(simulation, defender, carrier)) { endRun(simulation, defender, carrier); return; }
  run.gained += gainOver(defender, carrier);
  if (tick < run.untilTick) return;
  settleRun(simulation, { defender, carrier, gain: run.gained / (tick - run.sinceTick + 1) + run.luck });
  endRun(simulation, defender, carrier);
}

// One who turns away, stops, plays the ball or goes down has taken himself out of it.
function areStillAtIt({ ball }, defender, carrier) {
  return (ball.ownerId ?? ball.carry?.playerId) === carrier.id && [defender, carrier].every(player => simulationPlayerAvailable(player) && !player.duel.tackle)
    && planningDistance(defender.position, carrier.position) <= settings.stays.reach && speed(defender) > 0 && runningSideBySide(defender, carrier, settings.stays);
}

function endRun({ defending, tick }, defender, carrier) {
  delete defending.shoulderRun;
  defender.shoulderAfterTick = carrier.shoulderAfterTick = tick + simulationDurationTicks(MATCH_SIM_DATA.duels.shoulderCooldownSeconds);
}

function settleRun(simulation, { defender, carrier, gain }) {
  const won = gain >= settings.forceMargin && planningDistance(defender.position, simulation.ball.position) <= settings.controlReach;
  if (won) knockOffBall(simulation, { defender, carrier });
  else if (gain <= -settings.forceMargin) holdOff(simulation, { defender, carrier });
  emitSimulationEvent(simulation, { type: 'duel', kind: 'shoulder', fromId: defender.id, toId: carrier.id,
    fromPos: { ...defender.position }, toPos: { ...carrier.position }, slowedId: (gain >= 0 ? carrier : defender).id, success: won });
  for (const player of [defender, carrier]) simulation.statistics.teams[player.teamId].duels++;
}

// The winner goes for the ball, and has it when his boot is there.
function knockOffBall(simulation, { defender, carrier }) {
  loseBalance(simulation, carrier, { kind: 'outmuscled', thrown: awayFrom(defender, carrier) });
  loseTheBall(simulation, carrier);
  goForBall(simulation, defender);
}

// The one who was not to be moved sees at once that the way is free.
function holdOff(simulation, { defender, carrier }) {
  loseBalance(simulation, defender, { kind: 'outmuscled', thrown: awayFrom(carrier, defender) });
  simulation.passing.nextEvaluationTick = simulation.tick;
}

const gainOver = (defender, carrier) => shoulderForce(defender) - shoulderForce(carrier);
const awayFrom = (other, { position }) => ({ x: position.x - other.position.x, y: position.y - other.position.y });
const speed = ({ velocity }) => Math.hypot(velocity.x, velocity.y);
const dot = (left, right) => left.x * right.x + left.y * right.y;
