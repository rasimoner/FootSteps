import SKILL_DATA from '../../data/match-sim-skills.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationSkillSituation, nearestSimulationSkillDefender } from './ground-skill-choice.js';
import { usesNaturalMatchClock } from './simulation-clock.js';
import { movesFor } from '../players/move-eligibility.js';
import { simulationRuntime } from './simulation-runtime.js';
import { predictSimulationBall, simulationBallTravelSeconds } from './ball-physics.js';
import { fitCarryTarget } from './dribble-evaluation.js';
import { emitSimulationEvent } from './ball-events.js';
import { startCarry } from './dribbling.js';
import { pointDistance } from './geometry.js';
import { rollingAlong } from './ball-motion.js';
import { simulationInterceptTarget } from './ball-chasing.js';

const settings = SKILL_DATA.receivingTurn;
const phase = { ball: 1, body: 2, chase: 4 };

export function simulationReceivingTurnIntent(simulation, player, ball) {
  if (!usesNaturalMatchClock(simulation) || !simulationSkillSituation(simulation, player)) return null;
  if (!eligibleReceivingPass(simulation, player, ball)) return null;
  const direction = simulation.teams.find(team => team.id === player.teamId).direction;
  if (Math.cos(player.heading) * direction > -settings.facingCosine || ball.velocity.x * direction < settings.minimumApproachSpeed) return null;
  const side = Math.sign(player.velocity.y), defender = nearestSimulationSkillDefender(simulation, player);
  if (Math.abs(player.velocity.y) < settings.minimumLateralSpeed || !defender) return null;
  return markerCanBeRounded(player, defender, { direction, side }) ? { defender, direction, side } : null;
}

function eligibleReceivingPass(simulation, player, ball) {
  const flight = simulation.ball.flight;
  return flight?.toId === player.id && flight.teamId === player.teamId && !flight.cross &&
    ball.height <= SKILL_DATA.maximumBallHeight && Math.abs(ball.velocity.y) <= settings.maximumApproachSide &&
    Math.abs(ball.position.y - player.position.y) <= settings.maximumBallSide &&
    player.attributes.firstTouch >= settings.minimumFirstTouch && movesFor(name => player.attributes[name] ?? 0, player.slot).moves.includes('pirouette');
}

function markerCanBeRounded(player, defender, { direction, side }) {
  const ahead = (defender.position.x - player.position.x) * direction;
  const lateral = (defender.position.y - player.position.y) * side;
  return ahead >= settings.minimumMarkerDistance && ahead <= settings.maximumMarkerDistance &&
    lateral >= settings.minimumMarkerSide && lateral <= settings.maximumMarkerSide &&
    defender.velocity.x * direction <= -settings.minimumClosingSpeed;
}

export function simulationReceivingTurnMotion(simulation, player, motion) {
  return player.id !== motion.control?.playerId && simulationReceivingTurnIntent(simulation, player, motion.before) ? { ...motion, radius: settings.contactReach } : motion;
}

export function releaseSimulationReceivingTurn(simulation, player, { touching, time, remaining, intent }) {
  const { defender, direction, side } = intent;
  startCarry(simulation, player);
  const ball = simulation.ball, heading = direction > 0 ? 0 : Math.PI;
  ball.carry.skill = { kind: 'pirouette', defenderId: defender.id, startedAt: time, heading, side, phase: 0,
    position: { ...touching.position }, lastTouch: time };
  ball.carry.touchTick = simulation.tick;
  simulation.ownerDecision.selected = 'dribble'; simulation.ownerDecision.dribble ??= {};
  simulation.ownerDecision.dribble.target = fitCarryTarget({ x: defender.position.x + direction * settings.routeForward,
    y: defender.position.y + side * settings.routeSide });
  simulation.events[ball.carry.eventIndex].touches++;
  const outgoing = receivingTurnBall(touching, intent);
  Object.assign(ball, predictSimulationBall(outgoing, remaining), { ownerId: null, excludedId: player.id,
    controlAfterTick: Math.ceil((time + settings.minimumRecoverySeconds) / MATCH_SIM_DATA.clock.stepSeconds) });
  return { before: outgoing, seconds: remaining, startTime: time };
}

function receivingTurnBall(touching, { direction, side }) {
  return { ...touching, ...rollingAlong({ x: direction * settings.outgoingSpeed * Math.cos(settings.exitAngle), y: -side * settings.outgoingSpeed * Math.sin(settings.exitAngle) }) };
}

export function receivingTurnBallFree(ball) {
  return ball.ownerId == null && ball.carry?.skill?.kind === 'pirouette';
}

// A marker closing on an incoming pass continues the committed plan for his
// normal reaction time. A defender already reading the redirected ball can
// replan immediately. Actual contact and all movement limits remain available.
export function receivingTurnReadPending(simulation, player) {
  const skill = simulation.ball.carry?.skill, velocity = simulation.ball.velocity;
  if (!receivingTurnBallFree(simulation.ball) || skill.defenderId !== player.id) return false;
  if (simulation.time - skill.startedAt >= player.limits.reactionSeconds) return false;
  const direction = Math.cos(skill.heading);
  return (player.target.x - player.position.x) * direction < -MATCH_SIM_DATA.movement.arrivalRadius &&
    player.velocity.x * direction < 0 && velocity.x * Math.cos(player.heading) + velocity.y * Math.sin(player.heading) < 0;
}

export function prepareSimulationReceivingTurn(simulation, owner, skill) {
  const route = simulation.ownerDecision.dribble.target;
  const defender = simulationRuntime(simulation).byId.get(skill.defenderId);
  const lateral = (owner.position.y - (route.y - skill.side * settings.routeSide)) * skill.side;
  const ahead = (owner.position.x - defender.position.x) * Math.cos(skill.heading);
  if (pointDistance(owner.position, route) < settings.routeArrival ||
    lateral > -settings.routeSide * settings.earlyRouteRatio && ahead >= -settings.earlyAhead) skill.phase |= phase.chase;
  owner.target = skill.phase & phase.chase ? simulationInterceptTarget(owner, simulation.ball) : route;
  owner.gait = 'sprint'; owner.motionMode = Math.cos(owner.heading) * Math.cos(skill.heading) < 0 ? 'jockey' : null;
  owner.facingTarget = owner.target;
  return true;
}

export function observeSimulationReceivingTurn(simulation) {
  const carry = simulation.ball.carry, skill = carry?.skill;
  if (skill?.kind !== 'pirouette') return;
  const runtime = simulationRuntime(simulation), defender = runtime.byId.get(skill.defenderId);
  const owner = runtime.byId.get(carry.playerId), direction = Math.cos(skill.heading), ball = simulation.ball;
  if (ball.ownerId == null) return observeOppositeSides(skill, { ball, defender, owner });
  if (ball.ownerId === owner.id && (skill.phase & (phase.ball | phase.body)) === (phase.ball | phase.body) &&
      (owner.position.x - defender.position.x) * direction >= 0) emitReceivingTurn(simulation, { owner, skill });
  carry.skill = null;
}

function observeOppositeSides(skill, { ball, defender, owner }) {
  const direction = Math.cos(skill.heading);
  if ((ball.position.x - defender.position.x) * direction >= 0 &&
      (ball.position.y - defender.position.y) * skill.side < -settings.clearance) skill.phase |= phase.ball;
  if ((owner.position.x - defender.position.x) * direction >= 0 &&
      (owner.position.y - defender.position.y) * skill.side > settings.clearance) skill.phase |= phase.body;
}

function emitReceivingTurn(simulation, { owner, skill }) {
  emitSimulationEvent(simulation, { type: 'skill', kind: skill.kind, fromId: owner.id, toId: skill.defenderId,
    teamId: owner.teamId, fromPos: { ...skill.position }, toPos: { ...simulation.ball.position },
    startedAt: skill.startedAt, heading: skill.heading, side: skill.side, observed: false });
}

// A read-only pose cue for the approaching ball, not a promise that the move succeeds.
export function captureSimulationReceivingTurnIntent(simulation) {
  const ball = simulation.ball, player = simulationRuntime(simulation).byId.get(ball.flight?.toId);
  if (!player || player.motionMode === 'manualSteering') return null;
  const intent = simulationReceivingTurnIntent(simulation, player, ball);
  if (!intent) return null;
  const metres = Math.max(0, pointDistance(player.position, ball.position) - settings.contactReach);
  const seconds = simulationBallTravelSeconds(ball, metres);
  if (!Number.isFinite(seconds) || seconds > settings.poseAnticipationSeconds) return null;
  return { playerId: player.id, defenderId: intent.defender.id, side: intent.side,
    heading: intent.direction > 0 ? 0 : Math.PI, contactTime: simulation.time + seconds };
}
