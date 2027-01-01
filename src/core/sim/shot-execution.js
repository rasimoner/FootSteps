import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { simulationRuntime, drawSimulationRandom } from './simulation-runtime.js';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { endSimulationCarry } from './dribbling.js';
import { strikeContactFields } from './pass-execution.js';
import { emitSimulationEvent } from './ball-events.js';
import { armSimulationKeepers } from './keeper-reaction.js';
import { launchToArriveIn } from './ball-launch.js';
import { pointDistance } from './geometry.js';
import { struckSpin } from './ball-spin.js';
import { shotContact } from './shot-contact.js';
import { captureSimulationOffside } from './offside.js';
import { reportOpenPlayShot, updateSimulationShotExpectedGoals } from './shot-reporting.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

const FLAWLESS = Object.freeze({ angle: 0, power: 1, height: 0 });

export function requestSimulationShot(simulation) {
  const owner = simulationRuntime(simulation).byId.get(simulation.ball.ownerId);
  if (!owner || simulation.ball.heldBy != null || simulation.match.phase === 'ended' || (simulation.ball.control && simulation.ball.height > 0)) throw new TypeError('A controlled foot ball is required for a shot.');
  releaseOpenPlayShot(simulation, owner, evaluateSimulationShot(simulation, owner));
}

export function releaseOpenPlayShot(simulation, owner, option) {
  releaseSimulationShot(simulation, owner, option);
  reportOpenPlayShot(simulation, option);
}

// Every shot has the same fields, a penalty as well: the engine is compiled for them, and undefined ones are not saved.
export function releaseSimulationShot(simulation, owner, option) {
  captureSimulationOffside(simulation, owner);
  endSimulationCarry(simulation);
  const ball = simulation.ball, fromPos = { ...ball.position };
  const flight = createShotFlight(simulation, owner, option);
  if (ball.control) ball.control = null;
  const assistId = assistantOf(ball.assist, owner);
  const eventIndex = emitSimulationEvent(simulation, { type: 'shot', fromId: owner.id, fromPos, toPos: { ...option.target },
    ...strikeContactFields({ contactTime: option.contactTime, strike: option.strike }, ball),
    ...(usesCareerGameplayRules(simulation) ? { assistId } : {}),
    teamId: owner.teamId, xg: option.xg, distance: option.distance, angle: option.angle, blocked: option.blocked, pressure: option.pressure,
    power: Math.hypot(flight.velocity.x, flight.velocity.y), target: { ...option.target }, style: option.style, onTarget: false });
  Object.assign(ball, flight, { ownerId: null, heldBy: null, flight: null, carry: null, restart: null, excludedId: owner.id,
    controlAfterTick: simulation.tick + owner.limits.reactionTicks, lastTouchId: owner.id, lastTouchTeamId: owner.teamId,
    shot: { eventIndex, fromId: owner.id, teamId: owner.teamId, assistId, launchTick: simulation.tick, saved: false, penalty: option.penalty }, assist: null, backpassTeamId: null });
  const stats = simulation.statistics.teams[owner.teamId];
  stats.shots++; stats.xg += option.xg;
  simulation.shooting = { option, path: [fromPos], lastShotTick: simulation.tick };
  simulation.passing.selected = null;
  simulation.passing.requested = null;
  armSimulationKeepers(simulation);
}

// A pass that bounces back to the man who gave it is nobody's assist.
function assistantOf(assist, shooter) {
  const wasFed = assist?.teamId === shooter.teamId && assist.toId === shooter.id && assist.fromId !== shooter.id;
  return wasFed ? assist.fromId : null;
}

// The keeper has to know that it is a penalty before he sees it coming. Its pre-shot reporting probability is not the open-play decision score.
export function releaseSimulationPenalty(simulation, taker, option) {
  releaseSimulationShot(simulation, taker, { ...option, penalty: true });
  Object.assign(simulation.events[simulation.ball.shot.eventIndex], { penalty: true, restartKind: 'penalty' });
  updateSimulationShotExpectedGoals(simulation, RESTART_DATA.penalty.expectedGoals);
}

/* The ball leaves the foot so that it comes by the spot he means, however it bends on the way; his error is that he means another one. The
   power of a shot is its pace on the way there: what the air is going to take from it, the foot gives it at the start. */
const createShotFlight = (simulation, owner, option) => shotFlight(simulation.ball, owner, { ...option, errors: shotErrors(simulation, owner, option) });

// The shot as it leaves a foot that does exactly what he means.
export const flawlessShotFlight = (simulation, owner, option) => shotFlight(simulation.ball, owner, { ...option, errors: FLAWLESS });

function shotFlight({ position, height }, owner, { errors, ...option }) {
  const contact = shotContact(owner, option), pace = option.power * errors.power;
  const target = strayedTarget(position, option, errors), flight = launchToArriveIn({ position, height }, target, { seconds: pointDistance(position, target.position) / pace, contact });
  if (!option.range) return flight;
  const limited = { ...flight, verticalVelocity: limitedLift(flight.verticalVelocity, pace, option.range) };
  return { ...limited, spin: struckSpin(limited, contact) };
}

function strayedTarget(position, { target, range }, errors) {
  const angle = errors.angle * (range?.spread ?? 1), x = target.x - position.x, y = target.y - position.y;
  return { position: { x: position.x + x * Math.cos(angle) - y * Math.sin(angle), y: position.y + x * Math.sin(angle) + y * Math.cos(angle) }, height: target.height + errors.height };
}

function limitedLift(lift, speed, range) {
  return lift - range.weight * Math.max(0, lift - speed * range.slope);
}

function shotErrors(simulation, owner, option) {
  const spread = shotSpread(owner, option), drawEitherWay = () => drawSimulationRandom(simulation) * 2 - 1;
  return { angle: drawEitherWay() * spread.angle, power: 1 + drawEitherWay() * spread.power,
    height: drawEitherWay() * MATCH_SIM_DATA.shooting.heightError * spread.heightShare };
}

/* How far a shot may stray at most, either way: a sure foot, room and balance keep it small. `errorShares` is what the player's press
   makes of it. */
export function shotSpread(owner, option) {
  const settings = MATCH_SIM_DATA.shooting, scale = MATCH_SIM_DATA.attributes.maximum, shares = option.errorShares ?? { angle: 1, height: 1 };
  const skill = (effectiveCareerSkill(owner, 'finishing') + effectiveCareerSkill(owner, 'technique') + effectiveCareerSkill(owner, 'composure')) / (3 * scale);
  const angle = settings.minimumAngleError + (1 - skill) * settings.skillAngleError + option.pressure * settings.pressureAngleError
    + option.body.running * settings.runningAngleError + option.body.turn * settings.bodyAngleError;
  const power = settings.minimumPowerError + (1 - skill) * settings.skillPowerError + option.pressure * settings.pressurePowerError
    + option.body.running * settings.runningPowerError + option.body.turn * settings.bodyPowerError;
  return { angle: angle * shares.angle, power, heightShare: (1 - skill + option.pressure + option.body.turn) * shares.height };
}

export function markSimulationShotOnTarget(simulation) {
  const shot = simulation.ball.shot;
  if (!shot) return;
  const event = simulation.events[shot.eventIndex];
  if (!event.onTarget) { event.onTarget = true; simulation.statistics.teams[shot.teamId].shotsOnTarget++; }
}
