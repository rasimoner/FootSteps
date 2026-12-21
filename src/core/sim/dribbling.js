import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime, drawSimulationRandom } from './simulation-runtime.js';
import { planningDistance } from './geometry.js';
import { emitSimulationEvent } from './ball-events.js';
import { simulationDurationTicks } from './duel-state.js';
import { simulationCarrySkillTouch, recordSimulationSkillTouch } from './ground-skills.js';
import { usesNaturalMatchClock } from './simulation-clock.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { keepTackleFirstTouchClose } from './tackle-first-touch.js';

export function forceSimulationDribble(simulation, playerId) {
  const player = simulationRuntime(simulation).byId.get(playerId);
  if (!player || player.sentOff) throw new TypeError('Dribbling requires an available player.');
  simulation.ownerDecision.forcedPlayerId = playerId;
  simulation.passing.requested = null;
  simulation.passing.nextEvaluationTick = simulation.tick;
}

export function kickSimulationDribble(simulation, owner, allowSkill = true) {
  const ball = simulation.ball;
  if (!ball.carry && keepTackleFirstTouchClose(simulation, owner)) return;
  if (!ball.carry) startCarry(simulation, owner);
  const special = allowSkill ? simulationCarrySkillTouch(simulation, owner) : null;
  if (special === false) return;
  if (!special && simulation.clock.pauseHalfPreparation && !carryTouchAligned(simulation, owner)) return;
  releaseCarryTouch(simulation, owner, special);
}

export function pushSimulationBallAhead(simulation, owner, stick) {
  if (!simulation.ball.carry) startCarry(simulation,owner);
  const angle = stick.strength ? Math.atan2(stick.y,stick.x) : owner.heading;
  const duration = SANTRA_DATA.derby.chargeMs / 1000;
  releaseCarryTouch(simulation,owner,{ angle, duration, distance:SANTRA_DATA.derby.dashDistance });
}

function releaseCarryTouch(simulation, owner, special) {
  const ball = simulation.ball;
  const settings = MATCH_SIM_DATA.dribbling;
  const skill = (owner.attributes.dribbling + owner.attributes.technique) / (2 * MATCH_SIM_DATA.attributes.maximum);
  const speedRatio = Math.hypot(owner.velocity.x, owner.velocity.y) / owner.limits.maxSpeed;
  const pressure = simulation.ownerDecision.pressure ?? 0;
  const error = 1 - skill;
  const lead = usesNaturalMatchClock(simulation) && !special ? 1 + settings.naturalTouchLead : 1;
  const accelerating = usesAcceleratingTouch(simulation, owner, special);
  const touch = carryTouchGeometry(owner, { settings, speedRatio, pressure, error, lead, accelerating }, special);
  const angle = touch.angle + (drawSimulationRandom(simulation) * 2 - 1) * settings.touchErrorAngle * error;
  const speed = touch.speed + (drawSimulationRandom(simulation) * 2 - 1) * settings.touchErrorDistance * error;
  const duration = touch.duration;
  Object.assign(ball, { ownerId: null, velocity: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
    excludedId: owner.id, controlAfterTick: simulation.tick + simulationDurationTicks(duration), height: special?.height ?? 0, verticalVelocity: special?.verticalVelocity ?? 0 });
  if (ball.control) ball.control = null;
  ball.carry.touchTick = simulation.tick;
  simulation.events[ball.carry.eventIndex].touches++;
  if (special) recordSimulationSkillTouch(simulation, owner);
}

function usesAcceleratingTouch(simulation, owner, special) {
  return usesCareerGameplayRules(simulation) && !special && owner.motionMode === 'dribble';
}

function carryTouchGeometry(owner, context, special) {
  const { settings, speedRatio, pressure, error, lead, accelerating } = context;
  const distance = special?.distance ?? (settings.touchMinimum + speedRatio * settings.touchSpeedDistance + error * settings.touchSkillDistance) * (1 - pressure * settings.touchPressureFactor) * lead;
  const speed = Math.hypot(owner.velocity.x, owner.velocity.y);
  const duration = special?.duration ?? Math.max(settings.touchMinimumSeconds, accelerating ? acceleratingTouchDuration(owner, distance) : distance / Math.max(1, speed));
  return { angle: special?.angle ?? owner.heading, duration,
    speed: special?.speed ?? distance / duration + MATCH_SIM_DATA.ball.rollingDeceleration * duration / 2 };
}

// The runner accelerates while the ball is free. A lock based solely on his
// current speed makes him overrun a slow first touch long before he can retake it.
function acceleratingTouchDuration(owner, distance) {
  const speed = Math.hypot(owner.velocity.x, owner.velocity.y);
  const maximum = owner.limits.maxSpeed * owner.carrySpeedRatio * MATCH_SIM_DATA.movement.gaits[owner.gait];
  const acceleration = owner.limits.acceleration;
  if (speed >= maximum || acceleration <= 0) return distance / Math.max(1, speed);
  const peak = Math.min(maximum, Math.sqrt(speed ** 2 + 2 * acceleration * distance));
  const ramp = (peak - speed) / acceleration;
  return ramp + Math.max(0, distance - (speed + peak) * ramp / 2) / Math.max(1, peak);
}

export function startCarry(simulation, owner) {
  const eventIndex = emitSimulationEvent(simulation, { type: 'dribble', fromId: owner.id, toId: owner.id,
    fromPos: { ...owner.position }, toPos: { ...owner.position }, teamId: owner.teamId, distance: 0, touches: 0, success: true });
  simulation.ball.carry = { playerId: owner.id, teamId: owner.teamId, ownerSinceTick: simulation.ball.ownerSinceTick,
    eventIndex, previousPosition: { ...owner.position }, touchTick: null };
  simulation.statistics.teams[owner.teamId].dribbles++;
}

function carryTouchAligned(simulation, owner) {
  const target = simulation.ownerDecision.dribble.target;
  const turn = Math.atan2(target.y - owner.position.y, target.x - owner.position.x) - owner.heading;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= MATCH_SIM_DATA.passing.angleTolerance;
}

export function recordSimulationCarryDistance(simulation) {
  const carry = simulation.ball.carry;
  if (!carry) return;
  const owner = simulationRuntime(simulation).byId.get(carry.playerId);
  const distance = planningDistance(owner.position, carry.previousPosition);
  simulation.statistics.teams[owner.teamId].dribbleDistance += distance;
  const event = simulation.events[carry.eventIndex];
  event.distance += distance;
  event.toPos = { ...owner.position };
  carry.previousPosition = { ...owner.position };
}

export function endSimulationCarry(simulation) {
  if (simulation.ball.carry) simulation.events[simulation.ball.carry.eventIndex].resolvedAt = simulation.time;
  simulation.ball.carry = null;
}
