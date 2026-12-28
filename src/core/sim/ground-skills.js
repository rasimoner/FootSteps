import { effectiveCareerSkill } from './career-attributes.js';
import { prepareSimulationReceivingTurn } from './receiving-turn.js';
import { canPrepareFlairNutmeg, flairNutmegContactAngle, flairNutmegRoute } from './flair-nutmeg.js';
import { simulationNutmegRoute, simulationNutmegProgress } from './nutmeg-geometry.js';
import SKILL_DATA from '../../data/match-sim-skills.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { chooseSimulationGroundSkill } from './ground-skill-choice.js';
import { startCarry, endSimulationCarry } from './dribbling.js';
import { emitSimulationEvent } from './ball-events.js';
import { simulationRuntime } from './simulation-runtime.js';
import { pointDistance } from './geometry.js';
import { fitCarryTarget } from './dribble-evaluation.js';
import { faceSimulationPlayer } from './player-movement.js';
import { carrySkillPattern, simulationCarrySkillData } from './carry-skill-data.js';
import { answerMove, sellFeint } from './feints.js';
import { prepareRunningMove, runningTouch } from './running-moves.js';
import { canStartMultiAirSkill, missedFreeSkillContact, pendingFreeSkillContact, completedMultiAirSkill, multiAirReleasePattern, recoveringJuggle } from './multi-air-contact.js';
import { chooseSimulationAirSkill, simulationSkillLandingTarget } from './air-skills.js';

export function beginSimulationGroundSkill(simulation, owner, choice) {
  return !!SKILL_DATA.ground[choice.kind] && beginSimulationCarrySkill(simulation, owner, choice);
}

export function beginSimulationCarrySkill(simulation, owner, choice) {
  const pattern = simulationCarrySkillData(choice.kind), defender = simulationRuntime(simulation).byId.get(choice.defenderId);
  if (!pattern || pattern.receiving || !defender || defender.teamId === owner.teamId || simulation.ball.ownerId !== owner.id) return false;
  if (!skillPreparationAvailable(simulation, owner, { choice, defender })) return false;
  if (!canStartMultiAirSkill(simulation, owner, pattern)) return false;
  if (!simulation.ball.carry) startCarry(simulation, owner);
  const lateral = (defender.position.y - owner.position.y) * Math.cos(owner.heading) - (defender.position.x - owner.position.x) * Math.sin(owner.heading);
  simulation.ball.carry.skill = { kind: choice.kind, defenderId: defender.id, startedAt: simulation.time, heading: owner.heading,
    side: lateral >= 0 ? -1 : 1, phase: 0, position: { ...simulation.ball.position }, lastTouch: null };
  simulation.ownerDecision.selected = 'dribble';
  return true;
}

function skillPreparationAvailable(simulation, owner, { choice, defender }) {
  if (simulation.ball.height > SKILL_DATA.maximumBallHeight || pointDistance(owner.position, defender.position) > SKILL_DATA.maximumDefenderDistance) return false;
  return choice.kind !== 'flairnutmeg' || canPrepareFlairNutmeg(simulation, owner, defender);
}

export function prepareSimulationCarrySkill(simulation, owner) {
  const skill = simulation.ball.carry?.skill;
  if (!skill) return false;
  return skill.onTheRun ? prepareRunningMove(simulation, owner) : prepareStandingMove(simulation, owner, skill);
}

function prepareStandingMove(simulation, owner, skill) {
  const pattern = simulationCarrySkillData(skill.kind), elapsed = simulation.time - skill.startedAt;
  if (elapsed >= pattern.duration || missedFreeSkillContact(simulation, owner) || collectedMultiAirBall(simulation, owner)) { expireSimulationSkill(simulation, pattern); return false; }
  sellFeint(simulation, owner, { skill, pattern });
  if (!simulation.ball.carry.skill) return false;
  prepareSkillMovement(simulation, owner, pattern);
  if (isSpecialExit(skill, pattern)) return prepareSpecialExit(simulation, owner, skill);
  prepareSimulationNutmegRoute(simulation, owner, { skill, pattern });
  const heading = skill.heading + (pattern.spin ?? 0) * Math.min(1, elapsed / (pattern.spinSeconds ?? pattern.duration));
  owner.facingTarget = { x: owner.position.x + Math.cos(heading), y: owner.position.y + Math.sin(heading) };
  if (pointDistance(owner.position, owner.target) <= MATCH_SIM_DATA.movement.arrivalRadius) faceSimulationPlayer(owner, owner.facingTarget);
  return true;
}

function collectedMultiAirBall(simulation, owner) {
  return simulation.ball.ownerId === owner.id && completedMultiAirSkill(simulation.ball)
    && (!recoveringJuggle(simulation.ball, owner) || simulation.ball.height === 0);
}

function prepareSkillMovement(simulation, owner, pattern) {
  owner.role = 'holder'; owner.gait = 'walk'; owner.motionMode = 'jockey';
  owner.target = simulation.ball.ownerId == null ? simulation.ball.position : { ...owner.position };
  if (recoveringJuggle(simulation.ball, owner) && simulation.ball.ownerId === owner.id) {
    owner.target = juggleRunningTarget(simulation.ball.position, owner.velocity); owner.gait = 'sprint'; owner.motionMode = null;
    return;
  }
  if (pendingFreeSkillContact(simulation.ball, owner)) owner.target = { ...owner.position };
  else prepareSimulationAirSkillTarget(simulation, owner, pattern);
}

function expireSimulationSkill(simulation, pattern) {
  if (pattern.receiving) endSimulationCarry(simulation);
  else simulation.ball.carry.skill = null;
  simulation.passing.nextEvaluationTick = simulation.tick;
}

function isSpecialExit(skill, pattern) { return pattern.receiving || skill.kind === 'flairnutmeg' && skill.phase > 0; }

function prepareSpecialExit(simulation, owner, skill) {
  return skill.kind === 'pirouette' ? prepareSimulationReceivingTurn(simulation, owner, skill) : prepareFlairExit(simulation, owner, skill);
}

function prepareFlairExit(simulation, owner, skill) {
  const defender = simulationRuntime(simulation).byId.get(skill.defenderId);
  const route = skill.phase === 1 && defender ? flairNutmegRoute(defender, skill) : simulation.ownerDecision.dribble.target;
  if (skill.phase === 2 && pointDistance(owner.position, route) < SKILL_DATA.flairNutmeg.clearanceArrival) skill.phase = 3;
  owner.target = fitCarryTarget(skill.phase === 3 ? simulation.ball.position : route);
  owner.gait = 'sprint'; owner.motionMode = null;
  return true;
}

function prepareSimulationNutmegRoute(simulation, owner, { skill, pattern }) {
  if (!pattern.throughLegs || skill.phase !== 1) return;
  const defender = simulationRuntime(simulation).byId.get(skill.defenderId);
  owner.target = simulationNutmegRoute(defender, skill); owner.gait = 'sprint'; owner.motionMode = 'dribble';
}

function prepareSimulationAirSkillTarget(simulation, owner, pattern) {
  if (!pattern.air || simulation.ball.ownerId != null || simulation.ball.height <= 0) return;
  const landing = simulationSkillLandingTarget(simulation.ball);
  owner.target = recoveringJuggle(simulation.ball, owner) ? juggleRunningTarget(landing, simulation.ball.velocity) : landing;
  owner.gait = 'sprint';
  owner.motionMode = completedMultiAirSkill(simulation.ball) ? null : 'dribble';
}

function juggleRunningTarget(point, velocity) {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed === 0) return point;
  const lead = SKILL_DATA.multiAirChoice.juggleRecoveryLead / speed;
  return fitCarryTarget({ x: point.x + velocity.x * lead, y: point.y + velocity.y * lead });
}

export function simulationCarrySkillTouch(simulation, owner) {
  let skill = simulation.ball.carry?.skill;
  if (!skill) {
    const choice = chooseSimulationAirSkill(simulation, owner) ?? chooseSimulationGroundSkill(simulation, owner);
    if (!choice || !beginSimulationCarrySkill(simulation, owner, choice)) return null;
    skill = simulation.ball.carry.skill;
  }
  const pattern = carrySkillPattern(skill), phase = pattern.contacts[skill.phase];
  if (!phase || phase.freeContact || simulation.time - skill.startedAt + MATCH_SIM_DATA.clock.epsilon < phase.at) return false;
  const angle = skillContactAngle(simulation, owner, { skill, phase });
  if (angle === null) return false;
  return simulationSkillRelease(simulation, { skill, phase, angle });
}

export function simulationSkillRelease(simulation, { skill, phase, angle }) {
  if (skill.onTheRun) return runningTouch(simulation, { skill, contact: phase });
  const release = multiAirReleasePattern(simulation, { skill, phase });
  return { angle: angle ?? skill.heading + release.angle * skill.side, distance: release.distance,
    duration: release.seconds, speed: release.speed, height: simulation.ball.height, verticalVelocity: release.verticalVelocity };
}

function skillContactAngle(simulation, owner, { skill, phase }) {
  if (skill.kind !== 'flairnutmeg') return skill.heading + phase.angle * skill.side;
  const defender = simulationRuntime(simulation).byId.get(skill.defenderId);
  const angle = flairNutmegContactAngle(simulation.ball, owner, { skill, defender });
  if (angle === null && simulation.time - skill.startedAt > phase.at + SKILL_DATA.flairNutmeg.maximumReleaseDelay) simulation.ball.carry.skill = null;
  return angle;
}

export function recordSimulationSkillTouch(simulation, owner) {
  const skill = simulation.ball.carry?.skill;
  if (!skill) return;
  if (skill.kind === 'flairnutmeg') skill.position = { ...simulation.ball.position };
  skill.phase++; skill.lastTouch = simulation.time;
  const pattern = carrySkillPattern(skill);
  if (skill.phase !== pattern.contacts.length) return;
  if (pattern.fools) answerMove(simulation, skill);
  if (!pattern.throughLegs && !pattern.isPlain) emitSimulationSkill(simulation, owner, skill);
  const heading = skill.heading + (pattern.exitAngle ?? 0) * skill.side;
  simulation.ownerDecision.dribble.target = fitCarryTarget({ x: owner.position.x + Math.cos(heading) * SKILL_DATA.exitDistance,
    y: owner.position.y + Math.sin(heading) * SKILL_DATA.exitDistance });
}

function emitSimulationSkill(simulation, owner, skill) {
  emitSimulationEvent(simulation, { type: 'skill', kind: skill.kind, fromId: owner.id, toId: skill.defenderId,
    teamId: owner.teamId, fromPos: { ...skill.position }, toPos: { ...simulation.ball.position },
    startedAt: skill.startedAt, heading: skill.heading, side: skill.side, observed: false, ...skill.onTheRun && { onTheRun: true } });
}

export function recordSimulationNutmeg(simulation, before) {
  const skill = simulation.ball.carry?.skill;
  if (skill?.kind === 'flairnutmeg' && skill.phase === 3) return finishFlairNutmeg(simulation, skill);
  if (!awaitingNutmegGap(skill)) return;
  const runtime = simulationRuntime(simulation);
  const defender = runtime.byId.get(skill.defenderId), index = runtime.players.indexOf(defender);
  const previous = { x: runtime.previousPositions[index * 2], y: runtime.previousPositions[index * 2 + 1] };
  if (!simulationNutmegProgress(simulation.ball, defender, { skill, before, previous })) return;
  skill.phase = 2;
  if (skill.kind === 'flairnutmeg') simulation.ownerDecision.dribble.target = fitCarryTarget(flairNutmegRoute(defender, skill));
  else emitSimulationSkill(simulation, runtime.byId.get(simulation.ball.carry.playerId), skill);
}

function awaitingNutmegGap(skill) {
  return SKILL_DATA.ground[skill?.kind]?.throughLegs && skill.phase === 1;
}

function finishFlairNutmeg(simulation, skill) {
  const carrierId = simulation.ball.carry.playerId;
  if (simulation.ball.ownerId !== carrierId) return;
  emitSimulationSkill(simulation, simulationRuntime(simulation).byId.get(carrierId), skill);
  simulation.ball.carry.skill = null;
}

export function simulationSkillDefenderTarget(simulation, defender, target) {
  const skill = simulation.ball.carry?.skill;
  if (!skill || skill.defenderId !== defender.id) return target;
  const pattern = carrySkillPattern(skill), elapsed = simulation.time - skill.startedAt;
  if (pattern.throughLegs || pattern.receiving) return target;
  if (elapsed < SKILL_DATA.feintStartSeconds || elapsed > pattern.contacts[0].at) return target;
  const error = 1 - (effectiveCareerSkill(defender, 'positioning') + defender.attributes.reactions) / (2 * MATCH_SIM_DATA.attributes.maximum);
  const side = skill.heading - skill.side * Math.PI / 2, distance = error * SKILL_DATA.feintReadDistance;
  return fitCarryTarget({ x: target.x + Math.cos(side) * distance, y: target.y + Math.sin(side) * distance });
}
