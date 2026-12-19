import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance } from './geometry.js';
import { evaluateSimulationPass, simulationOwnerPressure } from './pass-evaluation.js';
import { faceSimulationPlayer } from './player-movement.js';
import { followSimulationBallOwner } from './ball-possession.js';
import { releaseSimulationPass } from './pass-execution.js';
import { beginSimulationTackle } from './defending.js';
import { simulationRuntime } from './simulation-runtime.js';
import { finishManualShot, manualPassFactor, careerGroundPassSpeed } from './manual-strike.js';
import { nearestSimulationSkillDefender } from './ground-skill-choice.js';
import { prepareSimulationCarrySkill, beginSimulationCarrySkill } from './ground-skills.js';
import { endSimulationCarry, kickSimulationDribble, pushSimulationBallAhead } from './dribbling.js';
import { prepareCareerCloseMark } from './career-close-mark.js';
import { keepTackleFirstTouchClose } from './tackle-first-touch.js';
import { prepareManualShoulder, runningAtChallengeSpeed } from './manual-shoulder.js';

// Commands only select a target and gait. Acceleration, touches and challenges stay in the normal step.
export function prepareManualOwner(simulation, owner, control) {
  if (control.action === 'skill') startManualSkill(simulation, owner, control.request);
  if (prepareSimulationCarrySkill(simulation, owner)) return;
  const stick = carryDirection(owner,control);
  const { position } = owner, ball = simulation.ball, settings = SANTRA_DATA.stick;
  const distance = settings.reach * stick.strength ** settings.power;
  const target = { x: position.x + stick.x * distance, y: position.y + stick.y * distance };
  const recovering = ball.carry && pointDistance(position, ball.position) > MATCH_SIM_DATA.ball.controlRadius;
  simulation.ownerDecision.selected = distance ? 'dribble' : 'hold';
  simulation.ownerDecision.dribble = { target };
  simulation.ownerDecision.pressure = simulationOwnerPressure(simulation, owner);
  owner.role = 'holder';
  owner.motionMode = 'dribble';
  owner.gait = manualGait(control, settings);
  owner.target = recovering && !(control.career && stick.strength) ? { ...ball.position } : target;
}

function carryDirection(owner,control) {
  if (!control.burst || control.stick.strength) return control.stick;
  return { x:Math.cos(owner.heading), y:Math.sin(owner.heading), strength:1 };
}

function manualGait(control, settings) {
  if (control.run || (!control.derby && control.stick.strength > settings.run)) return 'sprint';
  return control.stick.strength > settings.jog ? 'run' : 'walk';
}

// A tap commits the player's decision, including a risky pass, at the next controlled touch.
function manualPassTarget(simulation, owner, control) {
  if (control.crossTarget) return control.crossTarget;
  const { receiver, request } = control;
  const lead = request?.kind === 'inside' ? SANTRA_DATA.derby.shortLead : SANTRA_DATA.pass.lead;
  const target = { x: receiver.position.x + receiver.velocity.x * lead, y: receiver.position.y + receiver.velocity.y * lead };
  if (request?.kind === 'through') target.x += simulation.teams.find(t => t.id === owner.teamId).direction * SANTRA_DATA.derby.throughLead;
  return target;
}

function finishManualPass(simulation, owner, control) {
  const { receiver, request } = control;
  const target = manualPassTarget(simulation,owner,control);
  faceSimulationPlayer(owner, target);
  followSimulationBallOwner(simulation);
  endSimulationCarry(simulation);
  const cross = !!control.crossTarget;
  const option = evaluateSimulationPass(simulation, { toId: receiver.id, target, cross, lofted: cross || request?.kind === 'loft' });
  if (cross) option.cross = true;
  if (request) option.powerFactor = manualPassFactor(request);
  if (control.career) tuneCareerPass(option, simulation.ball.position, request);
  releaseSimulationPass(simulation, owner, option);
}

function tuneCareerPass(option, position, request) {
  if (option.lofted) option.landingSpeedFactor = SANTRA_DATA.careerLoftLandingSpeedFactor;
  else option.speedLimit = careerGroundPassSpeed(pointDistance(position, option.target), request);
}

function startManualSkill(simulation, owner, request) {
  const defender = nearestSimulationSkillDefender(simulation, owner);
  if (!defender) return;
  simulation.ownerDecision.dribble ??= { target: { ...owner.position } };
  beginSimulationCarrySkill(simulation, owner, { kind: request.kind, defenderId: defender.id });
}

export function finishManualAction(simulation, owner, control) {
  if (control.receiver) return finishManualPass(simulation, owner, control);
  followSimulationBallOwner(simulation);
  if (control.action === 'dash') return pushSimulationBallAhead(simulation,owner,control.stick);
  if (control.action === 'shot') return finishManualShot(simulation, owner, control.request);
  if (simulation.ownerDecision.selected !== 'dribble') return endSimulationCarry(simulation);
  finishManualCarry(simulation, owner, control);
}

function finishManualCarry(simulation, owner, control) {
  const skill = !!simulation.ball.carry?.skill;
  if (!skill && keepTackleFirstTouchClose(simulation, owner, control)) return;
  kickSimulationDribble(simulation, owner, skill);
  // A standing touch estimates travel at walking speed. Recheck contact as the carrier accelerates.
  const ball = simulation.ball;
  if (control.derby && !skill && ball.excludedId === owner.id) {
    ball.controlAfterTick = Math.min(ball.controlAfterTick, simulation.tick + SANTRA_DATA.derby.touchTicks);
  }
}

function continueRun(players, control) {
  const runner = control.runner;
  if (!runner || (control.playerId === runner.id && control.stick.strength)) return false;
  const player = players.get(runner.id);
  if (!canSteer(player)) return false;
  player.gait = 'sprint';
  player.target = { x: player.position.x + runner.direction * SANTRA_DATA.stick.reach, y: player.position.y };
  return control.playerId === runner.id;
}

export function steerManualPlayer(simulation, control) {
  const players = simulationRuntime(simulation).byId, player = players.get(control.playerId);
  if (continueRun(players, control) || !canSteer(player)) return;
  const ball = simulation.ball, carrier = ball.ownerId ?? ball.carry?.playerId;
  if (player.id === carrier || ball.heldBy) return;
  const victim = players.get(carrier);
  if (control.defend && defendBall(simulation, player, { ...control, victim })) return;
  const { stick } = control, reach = SANTRA_DATA.stick.reach * stick.strength;
  player.motionMode = 'manualSteering';
  player.gait = control.run ? 'sprint' : 'run';
  player.target = { x: player.position.x + reach * stick.x, y: player.position.y + reach * stick.y };
}

function canSteer(player) {
  return player && player.slot !== 'GK' && !player.duel.tackle && !player.sentOff;
}

function defendBall(simulation, player, request) {
  if (player.duel.state === 'grounded') return true;
  if (request.action === 'mark') {
    return prepareCareerCloseMark({ simulation, player, victim:request.victim, stick:request.stick });
  }
  if (request.action === 'press' || request.action === 'track') return trackBall(simulation, player, request);
  if (usesManualShoulder(player,request)) {
    prepareManualShoulder(simulation, player, request.victim);
    return false;
  }
  if (request.action === 'slide' || request.action === 'tackle') tryManualTackle(simulation, player, request);
  return !!player.duel.tackle;
}

function trackBall(simulation, player, request) {
  player.target = { ...simulation.ball.position };
  player.gait = 'sprint';
  player.motionMode = null;
  if (request.action === 'press') tryManualTackle(simulation, player, request);
  return true;
}

function usesManualShoulder(player,request) {
  return request.career && !request.footOnly && request.action === 'tackle' && runningAtChallengeSpeed(player);
}

function tryManualTackle(simulation, player, { victim, action }) {
  if (!victim || victim.teamId === player.teamId || player.duel.nextTackleTick > simulation.tick) return;
  const distance = pointDistance(player.position, simulation.ball.position);
  const settings = MATCH_SIM_DATA.duels;
  const sliding = action === 'slide';
  if (distance > (sliding ? settings.slidingReach : settings.standingReach)) return;
  const kind = sliding ? 'sliding' : 'standing';
  beginSimulationTackle(simulation, player, { victim, kind, manual:true });
}
