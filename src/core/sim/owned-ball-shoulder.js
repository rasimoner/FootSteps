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

/* Side by side with the man on the ball he puts his shoulder in. On the run he comes up to him from farther off, the two lean on
   each other for a few strides, the longer the more even they are, and then one of them has got in front. A man who only walks
   is moved off the ball at once. */
export function prepareOwnedBallShoulder(simulation, defender, carrier) {
  const runs = !!carrier && speed(carrier) >= settings.strideSpeed, within = runs ? settings.seeks : settings;
  if (!runningAtChallengeSpeed(defender) || !canShoulder(simulation, { defender, carrier, within }) || !runningSideBySide(defender, carrier, within)) return false;
  simulation.defending.shoulderRun = { defenderId: defender.id, carrierId: carrier.id, sinceTick: simulation.tick, leant: 0,
    lasts: runs ? simulationDurationTicks(struggleSeconds(gainOver(defender, carrier))) : 0, gained: 0, luck: (drawSimulationRandom(simulation) * 2 - 1) * settings.luck };
  return true;
}

function struggleSeconds(gain) {
  const uneven = Math.min(1, Math.abs(gain) / settings.clearGain);
  return settings.longestSeconds - uneven * (settings.longestSeconds - settings.shortestSeconds);
}

function canShoulder(simulation, { defender, carrier, within }) {
  if (!carrier || simulation.defending.shoulderRun || carrier.teamId === defender.teamId || !simulationPlayerAvailable(carrier) || simulation.referee.stoppage) return false;
  if (planningDistance(defender.position, carrier.position) > within.reach) return false;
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

/* He keeps pace with the man on the ball, comes up beside him and leans on him. Neither gets away from the other but by his
   strength or a turn. */
export function runShoulderToShoulder(defender, carrier) {
  const pace = speed(carrier);
  if (!pace) return;
  const { ahead, aside, direction } = besideHim(defender, carrier), apart = Math.abs(aside) - settings.leanMetres;
  const along = pace - ahead * settings.catchUpRate, across = -Math.sign(aside) * Math.min(settings.closeInSpeed, apart * settings.catchUpRate);
  const way = { x: direction.x * along - direction.y * across, y: direction.y * along + direction.x * across }, soon = velocity => ({ x: defender.position.x + velocity.x * settings.lookSeconds, y: defender.position.y + velocity.y * settings.lookSeconds });
  Object.assign(defender, { gait: 'sprint', motionMode: 'shoulderRun', target: soon(way), facingTarget: soon(carrier.velocity),
    shoulderSpeedRatio: Math.min(1, Math.hypot(way.x, way.y) / defender.limits.maxSpeed) });
}

export function finishOwnedBallShoulder(simulation) {
  const { defending, tick } = simulation, run = defending.shoulderRun;
  if (!run) return;
  const { byId } = simulationRuntime(simulation), defender = byId.get(run.defenderId), carrier = byId.get(run.carrierId);
  if (tick - run.sinceTick - run.leant > simulationDurationTicks(settings.closeInSeconds) || !areStillAtIt(simulation, defender, carrier)) { endRun(simulation, [defender, carrier]); return; }
  if (run.lasts && planningDistance(defender.position, carrier.position) > settings.touchMetres) return;
  run.leant++;
  run.gained += gainOver(defender, carrier);
  if (run.leant < run.lasts) return;
  settleRun(simulation, { defender, carrier, gain: run.gained / run.leant + run.luck });
  endRun(simulation, [defender, carrier]);
}

// One who does not get near him, turns away, stops, plays the ball, goes down or leaves the pitch has taken himself out of it.
function areStillAtIt({ ball }, defender, carrier) {
  return !!defender && !!carrier && (ball.ownerId ?? ball.carry?.playerId) === carrier.id && [defender, carrier].every(player => simulationPlayerAvailable(player) && !player.duel.tackle)
    && planningDistance(defender.position, carrier.position) <= settings.stays.reach && speed(defender) > 0 && runningSideBySide(defender, carrier, settings.stays);
}

function endRun({ defending, tick }, pair) {
  delete defending.shoulderRun;
  for (const player of pair.filter(Boolean)) player.shoulderAfterTick = tick + simulationDurationTicks(MATCH_SIM_DATA.duels.shoulderCooldownSeconds);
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
