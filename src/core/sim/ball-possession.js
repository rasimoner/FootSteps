import { effectiveCareerSkill } from './career-attributes.js';
import { simulationReceivingTurnIntent, releaseSimulationReceivingTurn } from './receiving-turn.js';
import { prepareTemporaryCornerPass } from './goal-line-restart.js';
import { punchSimulationCross } from './keeper-cross.js';
import { keeperCanHandleSimulationBall, claimSimulationKeeperBall } from './keeper-possession.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue } from './geometry.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';
import { beginSimTransition } from './simulation-phases.js';
import { emitSimulationEvent, settleSimulationPass } from './ball-events.js';
import { endSimulationCarry, releaseSimulationFreeSkillContact } from './dribbling.js';
import { predictSimulationBall } from './ball-physics.js';
import { knocked } from './ball-impact.js';
import { rollingAlong } from './ball-motion.js';
import { noSpin } from './ball-spin.js';
import { beginSimulationControl, followSimulationControl, simulationControlKind, simulationMeeting, usesContinuousSimulationControl } from './first-control.js';
import { penalizeSimulationOffsideTouch, clearSimulationOffsideOnControl, simulationDeliberateOpponentPlay, captureSimulationOffside } from './offside.js';
import { redirectSimulationAerial } from './aerial-contact.js';
import { playOneTouchPass } from './one-touch-pass.js';
import { strikeManualHalfVolley } from './manual-half-volley.js';
import { simulationFirstTouchStyle } from './first-touch-technique.js';
import { holdSimulationPassBall } from './pass-technique.js';
import { usesNaturalMatchClock } from './simulation-clock.js';
import { activeStrike, strikeBallSpot } from './strike-process.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { shieldedBallSpot, standsShielding } from './shielding.js';
import { takesBallAlong } from './sharp-turn.js';

const { hypot, max, min, sin, cos, atan2, ceil, abs } = Math;

export function controlSimulationBall(simulation, contact, motion) {
  const seconds = motion.seconds ?? MATCH_SIM_DATA.clock.stepSeconds;
  const touching = predictSimulationBall(motion.before, contact.fraction * seconds);
  const time = (motion.startTime ?? simulation.time - seconds) + contact.fraction * seconds;
  if (penalizeSimulationOffsideTouch(simulation, contact.player, { position: contact.player.position, time })) return null;
  if (simulationDeliberateOpponentPlay(simulation, contact.player, { touching, time })) simulation.offside = null;
  if (redirectSimulationContact(simulation, contact, { touching, time })) return null;
  const remaining = (1 - contact.fraction) * seconds;
  const punch = punchSimulationCross(simulation, contact, { touching, time, remaining });
  if (punch) return punch;
  if (keeperCanHandleSimulationBall(simulation, contact.player, touching)) {
    Object.assign(simulation.ball, touching);
    claimSimulationKeeperBall(simulation, contact.player, { time });
    return null;
  }
  return resolveFirstTouch(simulation, contact, { touching, time, remaining, manualId: motion.manualId });
}

function resolveFirstTouch(simulation, contact, { touching, time, remaining, manualId }) {
  const returning = simulation.ball.carry?.playerId === contact.player.id;
  const success = returning || drawSimulationRandom(simulation) >= firstTouchRisk(contact.player, touching);
  const intent = success && !returning && contact.player.id !== manualId ? simulationReceivingTurnIntent(simulation, contact.player, touching) : null;
  const meeting = success && !intent ? simulationMeeting(simulation, contact, { touching, time }) : undefined;
  recordSimulationTouch(simulation, contact, { touching, time, success, intent, meeting });
  if (intent) {
    acquireSimulationBall(simulation, contact.player);
    return releaseSimulationReceivingTurn(simulation, contact.player, { touching, time, intent, remaining });
  }
  if (success) { completeSimulationControl(simulation, contact.player, { touching, time, meeting }); return null; }
  const deflected = deflectSimulationBall(simulation, contact.player, { touching, remaining, time });
  return { before: deflected, seconds: remaining, startTime: time };
}

function redirectSimulationContact(simulation, contact, result) {
  if (!contact.freeSkill) return redirectSimulationAerial(simulation, contact.player, result) || strikeManualHalfVolley(simulation, contact.player, result) || playOneTouchPass(simulation, contact.player, result);
  releaseSimulationFreeSkillContact(simulation, contact, result.touching);
  return true;
}

function completeSimulationControl(simulation, player, result) {
  acquireSimulationBall(simulation, player);
  if (!usesContinuousSimulationControl(simulation)) return;
  beginSimulationControl(simulation, player, result);
  followSimulationBallOwner(simulation);
  captureSimulationOffside(simulation, player);
}

function firstTouchRisk(player, ball) {
  const settings = MATCH_SIM_DATA.ball.firstTouch, scale = MATCH_SIM_DATA.attributes.maximum;
  const speed = hypot(ball.velocity.x, ball.velocity.y, ball.verticalVelocity);
  const touchError = 1 - effectiveCareerSkill(player, 'firstTouch') / scale, techniqueError = 1 - effectiveCareerSkill(player, 'technique') / scale;
  return clampSimValue(touchError * (settings.baseRisk + settings.speedRisk * speed / settings.referenceSpeed) + techniqueError * settings.techniqueRisk, 0, settings.maximumRisk);
}

function recordSimulationTouch(simulation, contact, result) {
  const { player, fraction, previous } = contact;
  const flight = simulation.ball.flight;
  if (simulation.ball.backpassTeamId !== player.teamId) simulation.ball.backpassTeamId = null;
  const fromId = flight?.fromId ?? simulation.ball.lastTouchId;
  const toPos = { x: previous.x + (player.position.x - previous.x) * fraction, y: previous.y + (player.position.y - previous.y) * fraction };
  const event = { time: result.time, fromId, toId: player.id, fromPos: { ...result.touching.position }, toPos,
    success: result.success, height: result.touching.height, speed: hypot(result.touching.velocity.x, result.touching.velocity.y), passId: flight?.eventIndex ?? null };
  emitSimulationEvent(simulation, { type: 'firstTouch', ...event,
    ...(usesContinuousSimulationControl(simulation) ? howTaken(simulation, player, result) : {}) });
  if (flight && player.teamId !== flight.teamId) {
    emitSimulationEvent(simulation, { type: 'interception', ...event });
    if (result.success) simulation.statistics.teams[player.teamId].interceptions++;
  }
  settleSimulationPass(simulation, { position: result.touching.position, controlled: result.success, playerId: player.id, teamId: player.teamId, time: result.time });
  simulation.ball.flight = null;
}

// With what he takes it, and when and where, if it is his before it has come to him.
function howTaken(simulation, player, { touching, time, intent, meeting = { time, ball: touching } }) {
  const { height, position } = meeting.ball;
  return { kind: simulationControlKind(height), ...(meeting.time > time ? { met: { time: meeting.time, height, position: { ...position } } } : {}), ...specialFirstTouch(simulation, player, { touching, intent }) };
}

function specialFirstTouch(simulation, player, result) {
  if (result.intent) return { style: 'pirouette' };
  const style = simulationFirstTouchStyle(simulation, player, result.touching);
  return style ? { style } : {};
}

function recordBallWin(simulation, teamId) {
  simulation.statistics.teams[teamId].ballWins++;
  simulation.ball.assist = null;
  simulation.ball.backpassTeamId = null;
  const team = simulation.teams.find(candidate => candidate.id === teamId);
  for (const player of team.players) {
    if (!player.duel.tackle?.interactive) continue;
    player.duel.tackle = null;
    player.duel.state = 'idle';
    player.motionMode = null;
  }
}

export function acquireSimulationBall(simulation, player) {
  clearSimulationOffsideOnControl(simulation, player);
  const ball = simulation.ball;
  delete ball.strike;
  delete ball.taking;
  const restart = ball.restart;
  const returning = ball.carry?.playerId === player.id;
  if (ball.teamId !== player.teamId) recordBallWin(simulation, player.teamId);
  if (ball.carry && !returning) endSimulationCarry(simulation);
  const ownerSinceTick = returning ? ball.carry.ownerSinceTick : simulation.tick;
  ball.shot = null;
  if (ball.teamId !== player.teamId) beginSimTransition(simulation, player.teamId);
  Object.assign(ball, { ownerId: player.id, teamId: player.teamId, lastTouchId: player.id, lastTouchTeamId: player.teamId,
    ownerSinceTick, restart: null, excludedId: null, height: 0, verticalVelocity: 0 });
  if (usesContinuousSimulationControl(simulation)) ball.control = null;
  if (!returning) {
    simulation.passing = { options: [], selected: null, requested: null, nextEvaluationTick: simulation.tick + player.limits.reactionTicks };
    simulation.ownerDecision.selected = null;
    simulation.statistics.teams[player.teamId].controls++;
  }
  followSimulationBallOwner(simulation);
  prepareTemporaryCornerPass(simulation, player, restart);
}

function deflectSimulationBall(simulation, player, { touching, remaining, time }) {
  const settings = MATCH_SIM_DATA.ball.firstTouch;
  const angle = atan2(touching.velocity.y, touching.velocity.x) + (drawSimulationRandom(simulation) * 2 - 1) * settings.deflectionAngle;
  const speed = max(settings.minimumDeflectionSpeed, hypot(touching.velocity.x, touching.velocity.y) * settings.deflectionSpeedFactor);
  const deflected = knocked(touching, { velocity: { x: cos(angle) * speed, y: sin(angle) * speed }, verticalVelocity: abs(touching.verticalVelocity) * settings.verticalDeflectionFactor });
  Object.assign(simulation.ball, predictSimulationBall(deflected, remaining), { ownerId: null, lastTouchId: player.id, lastTouchTeamId: player.teamId,
    excludedId: player.id, assist: null, controlAfterTick: simulation.tick + ceil(MATCH_SIM_DATA.ball.contactCooldownSeconds / MATCH_SIM_DATA.clock.stepSeconds) });
  emitSimulationEvent(simulation, { type: 'looseBall', time, fromId: player.id, fromPos: { ...touching.position }, toPos: { ...touching.position }, success: false });
  simulation.passing.options = [];
  return deflected;
}

export function followSimulationBallOwner(simulation) {
  const ball = simulation.ball, owner = simulationRuntime(simulation).byId.get(ball.ownerId);
  if (!owner) return;
  if (holdSimulationPassBall(simulation)) return;
  const pitch = MATCH_SIM_DATA.pitch, strike = activeStrike(ball);
  const led = strike || isShielding(simulation, owner), spot = strike ? strikeBallSpot(owner, strike) : carriedBallSpot(simulation, owner);
  const target = { x: clampSimValue(spot.x, -pitch.length / 2, pitch.length / 2), y: clampSimValue(spot.y, -pitch.width / 2, pitch.width / 2) };
  if (followSimulationControl(simulation, owner, target)) return;
  ball.position = usesNaturalMatchClock(simulation) && ball.heldBy == null ? rolledBallPosition(ball.position, owner, { target, led }) : target;
  Object.assign(ball, rollingAlong(owner.velocity));
  if (ball.heldBy != null) Object.assign(ball, { height: MATCH_SIM_DATA.goalkeeper.carryHeight, spin: noSpin() });
}

const isShielding = (simulation, owner) => usesCareerGameplayRules(simulation) && standsShielding(owner);

function carriedBallSpot(simulation, owner) {
  if (isShielding(simulation, owner)) return shieldedBallSpot(simulation, owner);
  const natural = usesNaturalMatchClock(simulation);
  const offset = natural ? carryOffset(owner, staysClose(simulation, owner)) : MATCH_SIM_DATA.ball.footOffset;
  const direction = natural ? carryDirection(owner, simulation.ball.position) : owner.heading;
  return { x: owner.position.x + cos(direction) * offset, y: owner.position.y + sin(direction) * offset };
}

// The ball stays under a carrier who is turning on the spot, and slides to his stride only once he moves; it never orbits him.
// Only a strike rolls it round with the body, to where the boot will meet it, and who shields it, away from the opponents.
function rolledBallPosition(current, owner, { target, led }) {
  const settings = MATCH_SIM_DATA.ball, speed = hypot(owner.velocity.x, owner.velocity.y);
  const planted = !led && speed < settings.carryPlantedSpeed && hypot(current.x - owner.position.x, current.y - owner.position.y) <= settings.carryPlantedRadius;
  if (planted) return current;
  const step = (speed + settings.carryCatchUpSpeed) * MATCH_SIM_DATA.clock.stepSeconds;
  const distance = hypot(target.x - current.x, target.y - current.y);
  if (distance <= step) return target;
  return { x: current.x + (target.x - current.x) * step / distance, y: current.y + (target.y - current.y) * step / distance };
}

// A runner pushes the ball along his path; a carrier turning on the spot keeps it where it lies, so it never orbits him.
function carryDirection(owner, ball) {
  const settings = MATCH_SIM_DATA.ball, way = atan2(owner.target.y - owner.position.y, owner.target.x - owner.position.x);
  if (owner.motionMode === 'sharpTurn' && takesBallAlong(owner.velocity, way)) return way;
  if (hypot(owner.velocity.x, owner.velocity.y) >= settings.carryPathSpeed) return atan2(owner.velocity.y, owner.velocity.x);
  const x = ball.x - owner.position.x, y = ball.y - owner.position.y, distance = hypot(x, y);
  return distance > settings.carryMinimumRadius && distance <= settings.carryPlantedRadius ? atan2(y, x) : owner.heading;
}

// A running carrier plays the ball a little ahead of his stride instead of under his feet.
// Who does not sprint keeps the ball at his feet.
const staysClose = (simulation, { gait }) => usesCareerGameplayRules(simulation) && gait !== 'sprint';

function carryOffset(owner, isClose) {
  const settings = MATCH_SIM_DATA.ball;
  return settings.footOffset + (isClose ? settings.closeLeadMetres : settings.carryLeadMetres) * min(1, hypot(owner.velocity.x, owner.velocity.y) / settings.carryLeadSpeed);
}
