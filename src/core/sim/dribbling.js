import { effectiveCareerSkill } from './career-attributes.js';
import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime, drawSimulationRandom } from './simulation-runtime.js';
import { planningDistance } from './geometry.js';
import { emitSimulationEvent } from './ball-events.js';
import { simulationDurationTicks } from './duel-state.js';
import { simulationCarrySkillTouch, recordSimulationSkillTouch, simulationSkillRelease } from './ground-skills.js';
import { usesNaturalMatchClock } from './simulation-clock.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { keepTackleFirstTouchClose } from './tackle-first-touch.js';
import { runsInTheOpen } from './open-run.js';
import { rollingAlong } from './ball-motion.js';
import { paceToRoll } from './ball-rolling.js';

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

export function releaseSimulationFreeSkillContact(simulation, contact, touching) {
  Object.assign(simulation.ball, touching);
  releaseCarryTouch(simulation, contact.player, simulationSkillRelease(simulation, contact.freeSkill));
}

function releaseCarryTouch(simulation, owner, special) {
  const ball = simulation.ball, settings = MATCH_SIM_DATA.dribbling;
  const error = 1 - (effectiveCareerSkill(owner, 'dribbling') + effectiveCareerSkill(owner, 'technique')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  const touch = special || !runsInTheOpen(simulation, owner) ? closeTouch(simulation, owner, { error, special }) : knockOn(simulation, owner);
  const angle = touch.angle + (drawSimulationRandom(simulation) * 2 - 1) * settings.touchErrorAngle * error;
  const speed = touch.speed + (drawSimulationRandom(simulation) * 2 - 1) * settings.touchErrorDistance * error;
  Object.assign(ball, rollingAlong({ x: Math.cos(angle) * speed, y: Math.sin(angle) * speed }), { ownerId: null, excludedId: owner.id, controlAfterTick: simulation.tick + simulationDurationTicks(special ? touch.duration : secondsToNextTouch(simulation, touch)) });
  if (special) flickUp(ball, special);
  if (ball.control) ball.control = null;
  ball.carry.touchTick = simulation.tick;
  simulation.events[ball.carry.eventIndex].touches++;
  if (special) recordSimulationSkillTouch(simulation, owner);
}

function closeTouch(simulation, owner, { error, special }) {
  const push = carryTouchGeometry(owner, touchContext(simulation, owner, { error, special }), special);
  return special || !outruns(simulation, owner, push) ? push : pullPastHim(simulation, owner);
}

// So that he is nearly at it again a good second later.
function knockOn(simulation, owner) {
  const { seconds, catchMetres } = MATCH_SIM_DATA.dribbling.openRun;
  return { angle: owner.heading, duration: seconds, speed: paceToRoll(metresRun(owner, seconds) + catchMetres - metresAhead(simulation, owner), seconds) };
}

// Whoever dribbles in a career match can play the ball again with his next step, however slowly it rolls.
const secondsToNextTouch = (simulation, { duration }) => usesCareerGameplayRules(simulation) ? Math.min(duration, MATCH_SIM_DATA.dribbling.touchMinimumSeconds) : duration;

// A trick may lift the ball; its foot rolls over it, so it turns as it goes.
function flickUp(ball, { height = 0, verticalVelocity = 0 }) { Object.assign(ball, { height, verticalVelocity }); }

function touchContext(simulation, owner, { error, special }) {
  const settings = MATCH_SIM_DATA.dribbling, speedRatio = Math.hypot(owner.velocity.x, owner.velocity.y) / owner.limits.maxSpeed;
  return { settings, speedRatio, pressure: simulation.ownerDecision.pressure ?? 0, error, lead: usesNaturalMatchClock(simulation) && !special ? 1 + settings.naturalTouchLead : 1 };
}

function carryTouchGeometry(owner, context, special) {
  const { settings, speedRatio, pressure, error, lead } = context;
  const distance = special?.distance ?? (settings.touchMinimum + speedRatio * settings.touchSpeedDistance + error * settings.touchSkillDistance) * (1 - pressure * settings.touchPressureFactor) * lead;
  const duration = special?.duration ?? Math.max(settings.touchMinimumSeconds, distance / Math.max(1, Math.hypot(owner.velocity.x, owner.velocity.y)));
  return { angle: special?.angle ?? owner.heading, duration, distance,
    speed: special?.speed ?? paceToRoll(distance, duration) };
}

const metresAhead = ({ ball }, { position, heading }) => (ball.position.x - position.x) * Math.cos(heading) + (ball.position.y - position.y) * Math.sin(heading);
const metresBeside = ({ ball }, { position, heading }) => Math.abs((ball.position.y - position.y) * Math.cos(heading) - (ball.position.x - position.x) * Math.sin(heading));

function metresRun({ velocity, limits, carrySpeedRatio }, seconds) {
  const speed = Math.hypot(velocity.x, velocity.y);
  return seconds * (speed + Math.min(limits.maxSpeed * carrySpeedRatio, speed + limits.acceleration * seconds)) / 2;
}

// Who sets off meets a ball that lies in his way again in his stride; past any other he would run before he may play it again.
function outruns(simulation, owner, { duration, distance }) {
  if (!usesCareerGameplayRules(simulation) || Math.hypot(owner.velocity.x, owner.velocity.y) > MATCH_SIM_DATA.dribbling.setsOffSpeed) return false;
  const ahead = metresAhead(simulation, owner), isInHisWay = ahead >= 0 && metresBeside(simulation, owner) <= MATCH_SIM_DATA.dribbling.inHisWayMetres;
  return !isInHisWay && metresRun(owner, duration) > ahead + distance;
}

// The ball he has stopped behind or beside him comes along with him while he sets off.
function pullPastHim(simulation, owner) {
  const { dribbling: { touchMinimumSeconds: duration }, ball: { footOffset } } = MATCH_SIM_DATA;
  const distance = metresRun(owner, duration) - metresAhead(simulation, owner) + footOffset;
  return { angle: owner.heading, duration, speed: paceToRoll(distance, duration) };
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
