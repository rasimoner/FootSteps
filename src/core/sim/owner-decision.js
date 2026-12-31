import { effectiveCareerSkill } from './career-attributes.js';
import { motivatedReactionTicks } from './coach-response.js';
import { stabilizeSimulationOwnerPlan } from './owner-continuity.js';
import { prepareManualOwner, finishManualAction } from './manual-owner.js';
import { continuePlannedStrike, beginPlannedStrike } from './planned-strike.js';
import { activeStrike } from './strike-process.js';
import { finishStrike } from './strike-release.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { letsItRun } from './open-run.js';
import { releaseOpenPlayShot } from './shot-execution.js';
import { evaluateSimulationShot } from './shot-evaluation.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance, pointSquaredDistance } from './geometry.js';
import { validateSimPosition } from './validation.js';
import { simulationRuntime } from './simulation-runtime.js';
import { evaluateSimulationPass, simulationOwnerPressure } from './pass-evaluation.js';
import { evaluateSimulationOwnerOptions } from './owner-options.js';
import { followSimulationBallOwner } from './ball-possession.js';
import { releaseSimulationPass } from './pass-execution.js';
import { faceSimulationPlayer, plantForTurn } from './player-movement.js';
import { extraHoldSeconds } from './holder-choice.js';
import { simulationShieldTarget } from './dribble-evaluation.js';
import { runOnUnderShoulder } from './owned-ball-shoulder.js';
import { turnToShield } from './shielding.js';
import { kickSimulationDribble, endSimulationCarry } from './dribbling.js';
import { prepareSimulationMultiAirChoice } from './air-skills.js';
import { prepareSimulationCarrySkill } from './ground-skills.js';
import { prepareSimulationPassTechnique, simulationPassFacingTarget, simulationPassTechniqueReady } from './pass-technique.js';

const { abs, atan2, sin, cos, max, hypot } = Math;

export function requestSimulationPass(simulation, request) {
  if (simulation.ball.ownerId == null) throw new TypeError('A controlled ball is required for a pass.');
  if (request.target) validateSimPosition(request.target);
  evaluateSimulationPass(simulation, request);
  simulation.passing.requested = { toId: request.toId, lofted: !!request.lofted, ...(request.target ? { target: { ...request.target } } : {}) };
  simulation.passing.selected = null;
  simulation.ownerDecision.forcedPlayerId = null;
  simulation.passing.nextEvaluationTick = simulation.tick;
}

export function prepareSimulationOwner(simulation, control) {
  const owner = simulationRuntime(simulation).byId.get(simulation.ball.ownerId ?? simulation.ball.carry?.playerId);
  if (!owner) return;
  const turning = owner.motionMode === 'sharpTurn';
  if (turning) owner.motionMode = null;
  if (control?.playerId === owner.id) {
    delete simulation.ownerDecision.intent;
    prepareManualOwner(simulation, owner, control);
  } else prepareAutonomousOwner(simulation, owner);
  if (usesCareerGameplayRules(simulation)) plantForTurn(owner, turning);
}

// With the ball at his feet, or while it runs on ahead of him.
const thinksAgain = (simulation, owner) => (simulation.ball.ownerId != null || letsItRun(simulation, owner)) && simulation.tick >= simulation.passing.nextEvaluationTick;

function prepareAutonomousOwner(simulation, owner) {
  if (continuePlannedStrike(simulation, owner, () => refreshSimulationOwnerPlan(simulation, owner))) return;
  if (prepareSimulationCarrySkill(simulation, owner)) return;
  if (prepareOwnerFirstControl(simulation, owner)) return;
  if (thinksAgain(simulation, owner)) refreshSimulationOwnerPlan(simulation, owner);
  runOnUnderShoulder(simulation, owner);
  const decision = simulation.ownerDecision;
  if (decision.selected === 'dribble' && prepareSimulationMultiAirChoice(simulation, owner)) return prepareSimulationCarrySkill(simulation, owner);
  owner.role = 'holder';
  owner.gait = 'walk';
  owner.target = { ...owner.position };
  if (decision.selected === 'dribble') {
    owner.target = carryMovementTarget(simulation, owner);
    owner.gait = 'sprint';
    owner.motionMode = 'dribble';
  }
  if (decision.selected === 'shield') shieldAsPlanned(simulation, owner);
  prepareSimulationPassTechnique(simulation, owner);
  beginPlannedStrike(simulation, owner, passHoldSeconds(simulation, owner));
}

function shieldAsPlanned(simulation, owner) {
  if (usesCareerGameplayRules(simulation)) return turnToShield(simulation, owner, simulation.ownerDecision.pass?.option?.target);
  Object.assign(owner, { target: simulationShieldTarget(simulation, owner), motionMode: 'shield' });
}

function prepareOwnerFirstControl(simulation, owner) {
  if (!simulation.ball.control || simulation.ball.height <= 0) return false;
  owner.target = { ...owner.position }; owner.gait = 'walk'; owner.role = 'holder'; owner.motionMode = 'control';
  return true;
}

function refreshSimulationOwnerPlan(simulation, owner) {
  const options = stabilizeSimulationOwnerPlan(simulation, owner, evaluateSimulationOwnerOptions(simulation, owner));
  const forced = simulation.ownerDecision.forcedPlayerId;
  const shieldSinceTick = retainedShieldStart(simulation);
  simulation.ownerDecision = { ...options, forcedPlayerId: forced, shieldSinceTick };
  simulation.passing.options = options.passOptions;
  const manual = simulation.passing.requested;
  if (manual) {
    simulation.ownerDecision.selected = 'pass';
    simulation.passing.selected = evaluateSimulationPass(simulation, manual);
  } else {
    simulation.ownerDecision.selected = simulation.automaticPasses ? options.selected : 'shield';
    if (forced === owner.id) simulation.ownerDecision.selected = 'dribble';
    simulation.passing.selected = simulation.ownerDecision.selected === 'pass' ? options.pass.option : null;
  }
  simulation.passing.nextEvaluationTick = simulation.tick + (owner.coachResponse ? motivatedReactionTicks(simulation, owner) : owner.limits.reactionTicks);
}

export function finishSimulationOwnerStep(simulation, control) {
  const owner = simulationRuntime(simulation).byId.get(simulation.ball.ownerId);
  if (!owner) return;
  if (ownerAwaitsAirControl(simulation)) { followSimulationBallOwner(simulation); return; }
  if (activeStrike(simulation.ball)) return finishStrike(simulation, owner);
  if (control?.playerId === owner.id) return finishManualAction(simulation, owner, control);
  finishPlannedAction(simulation, owner);
}

function finishPlannedAction(simulation, owner) {
  if (simulation.ownerDecision.selected === 'shot') { finishOwnerShot(simulation, owner); return; }
  const option = simulation.passing.selected;
  if (option && simulation.ownerDecision.selected === 'pass') faceCurrentPass(simulation, owner, option);
  followSimulationBallOwner(simulation);
  if (simulation.ownerDecision.selected === 'dribble') { kickSimulationDribble(simulation, owner); return; }
  endSimulationCarry(simulation);
  if (option && ownerCanRelease(simulation, owner, option)) releaseCurrentOwnerPass(simulation, owner, option);
}

function ownerAwaitsAirControl(simulation) {
  return simulation.ball.control && simulation.ball.height > 0;
}

function faceCurrentPass(simulation, owner, option) {
  if (!simulation.passing.technique) faceSimulationPlayer(owner, option.target);
}

function releaseCurrentOwnerPass(simulation, owner, option) {
  const current = evaluateSimulationPass(simulation, option);
  if (simulation.passing.requested || (current.reachable && current.safe)) {
    endSimulationCarry(simulation);
    releaseSimulationPass(simulation, owner, { ...current, autonomous: !simulation.passing.requested });
  } else { simulation.passing.selected = null; simulation.passing.nextEvaluationTick = simulation.tick; }
}

function passHoldSeconds(simulation, owner) {
  const settings = MATCH_SIM_DATA.passing;
  const skill = (owner.attributes.reactions + effectiveCareerSkill(owner, 'technique')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  return max(owner.limits.reactionSeconds, settings.holdMinimumSeconds + (1 - skill) * settings.holdSkillSeconds - simulationOwnerPressure(simulation, owner) * settings.pressureHoldReduction + extraHoldSeconds(simulation, owner));
}

// Career passes leave through a strike; only a flair technique and the reference fixtures still release here.
function ownerCanRelease(simulation, owner, option) {
  if (usesCareerGameplayRules(simulation) && !simulation.passing.technique) return false;
  const settings = MATCH_SIM_DATA.passing;
  const waiting = (simulation.tick - simulation.ball.ownerSinceTick) * MATCH_SIM_DATA.clock.stepSeconds;
  const target = simulationPassFacingTarget(simulation, owner, option);
  const angle = atan2(target.y - owner.position.y, target.x - owner.position.x) - owner.heading;
  const aligned = abs(atan2(sin(angle), cos(angle))) <= settings.angleTolerance;
  return waiting >= passHoldSeconds(simulation, owner) && aligned && simulationPassTechniqueReady(simulation) && hypot(owner.velocity.x, owner.velocity.y) <= settings.recoverySpeedThreshold && pointDistance(owner.position, option.target) > MATCH_SIM_DATA.movement.arrivalRadius;
}

function carryMovementTarget(simulation, owner) {
  const ball = simulation.ball;
  const chasing = ball.carry && pointSquaredDistance(owner.position, ball.position) > MATCH_SIM_DATA.ball.controlRadius ** 2;
  return chasing ? ball.position : simulation.ownerDecision.dribble.target;
}

function retainedShieldStart(simulation) {
  if (!simulation.clock.pauseHalfPreparation) return simulation.ownerDecision.selected === 'shield' ? simulation.ownerDecision.shieldSinceTick : simulation.tick;
  const carry = simulation.ball.carry;
  const progressed = carry && simulation.events[carry.eventIndex].distance >= MATCH_SIM_DATA.dribbling.minimumLookAhead;
  const since = simulation.ownerDecision.shieldSinceTick;
  return !progressed && since >= simulation.ball.ownerSinceTick ? since : simulation.tick;
}

function finishOwnerShot(simulation, owner) {
  const option = evaluateSimulationShot(simulation, owner);
  if (!Number.isFinite(option.score)) { simulation.ownerDecision.selected = 'shield'; simulation.passing.nextEvaluationTick = simulation.tick; return; }
  faceSimulationPlayer(owner, option.target);
  followSimulationBallOwner(simulation);
  const waiting = (simulation.tick - simulation.ball.ownerSinceTick) * MATCH_SIM_DATA.clock.stepSeconds;
  if (waiting >= MATCH_SIM_DATA.shooting.releaseSeconds) releaseOpenPlayShot(simulation, owner, option);
}
