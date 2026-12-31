import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { pointDistance } from './geometry.js';
import { simulationOwnerPressure } from './pass-evaluation.js';
import { faceSimulationPlayer } from './player-movement.js';
import { followSimulationBallOwner } from './ball-possession.js';
import { releaseSimulationPass } from './pass-execution.js';
import { keepsAtTackle, tryManualTackle } from './manual-tackle.js';
import { simulationRuntime } from './simulation-runtime.js';
import { finishManualShot } from './manual-shot.js';
import { planPlayerPass } from './player-pass.js';
import { MOVES, prepareManualStrike, strikeAsked, strikeCommitted } from './manual-held-strike.js';
import { isOnTheRun, runningCourse } from './strike-run.js';
import { nearestSimulationSkillDefender } from './ground-skill-choice.js';
import { prepareSimulationCarrySkill, beginSimulationCarrySkill } from './ground-skills.js';
import { beginRunningMove, isRunning } from './running-moves.js';
import { endSimulationCarry, kickSimulationDribble, pushSimulationBallAhead } from './dribbling.js';
import { hasShielded, turnToShield } from './shielding.js';
import { standsUpToHim, stepUpToHim } from './defensive-stance.js';
import { timeFoot } from './foot-timing.js';
import { shadowBall } from './shadowing.js';
import { runAtLooseBall } from './loose-ball-run.js';
import { runUnderBall } from './under-the-ball.js';
import { steadyAtBall } from './steady-stick.js';
import { prepareOwnedBallShoulder, runShoulderToShoulder, staysInShoulderRun, runningAtChallengeSpeed } from './owned-ball-shoulder.js';

// Commands only select a target and gait. Acceleration, touches and challenges stay in the normal step.
export function prepareManualOwner(simulation, owner, control) {
  cancelReceivingTurn(simulation, control);
  if (MOVES.includes(control.action) && !strikeCommitted(simulation)) startManualMove(simulation, owner, control);
  if (prepareSimulationCarrySkill(simulation, owner)) return;
  steerOwner(simulation, owner, control);
  prepareManualStrike(simulation, owner, control);
}

function steerOwner(simulation, owner, control) {
  const { ball, ownerDecision } = simulation, stick = carryDirection(owner,control), gait = manualGait(control, SANTRA_DATA.stick);
  const touch = ball.carry && pointDistance(owner.position, ball.position) > MATCH_SIM_DATA.ball.controlRadius ? ball.position : null;
  const runsOn = !stick.strength && isOnTheRun(owner) && strikeAsked(simulation, control);
  const course = runsOn ? runningCourse(owner, { gait, touch }) : stickCourse(owner, { stick, gait, touch: control.career && stick.strength ? null : touch });
  ownerDecision.selected = course.dribbles ? 'dribble' : 'hold';
  ownerDecision.dribble = { target: course.ahead };
  ownerDecision.pressure = simulationOwnerPressure(simulation, owner);
  Object.assign(owner, { role: 'holder', motionMode: 'dribble', gait: course.gait, target: course.target });
  turnOnTheBall(simulation, owner, course);
}

function turnOnTheBall(simulation, owner, course) {
  if (shieldsBall(simulation, course)) turnToShield(simulation, owner);
  else if (course.dribbles && hasShielded(simulation, owner)) faceSimulationPlayer(owner, course.ahead);
}

// Whoever stands on the ball with an opponent coming at him puts his body in between, as a man does whom his team plays. One
// whose touch has rolled away goes after it first.
function shieldsBall(simulation, { dribbles, target, ahead }) {
  const opponentMetres = (1 - simulation.ownerDecision.pressure) * MATCH_SIM_DATA.passing.pressureDistance;
  return usesCareerGameplayRules(simulation) && !dribbles && target === ahead && opponentMetres <= BODY_DATA.shield.threatMetres;
}

function stickCourse({ position }, { stick, gait, touch }) {
  const { reach, power } = SANTRA_DATA.stick, distance = reach * stick.strength ** power;
  const ahead = { x: position.x + stick.x * distance, y: position.y + stick.y * distance };
  return { ahead, dribbles: distance > 0, gait, target: touch ? { ...touch } : ahead };
}

function cancelReceivingTurn(simulation, control) {
  if (simulation.ball.carry?.skill?.kind === 'pirouette' && (control.action || control.stick.strength)) endSimulationCarry(simulation);
}

function carryDirection(owner,control) {
  if (!control.burst || control.stick.strength) return control.stick;
  return { x:Math.cos(owner.heading), y:Math.sin(owner.heading), strength:1 };
}

function manualGait(control, settings) {
  if (control.run || (!control.derby && control.stick.strength > settings.run)) return 'sprint';
  return control.stick.strength > settings.jog ? 'run' : 'walk';
}

function finishManualPass(simulation, owner, control) {
  faceSimulationPlayer(owner, planPlayerPass(simulation, owner, control).target);
  followSimulationBallOwner(simulation);
  endSimulationCarry(simulation);
  releaseSimulationPass(simulation, owner, planPlayerPass(simulation, owner, control));
}

function startManualMove(simulation, owner, { action, request, stick }) {
  if (!isRunning(simulation, owner)) { if (action === 'skill') startManualSkill(simulation, owner, request); return; }
  simulation.ownerDecision.dribble ??= { target: { ...owner.position } };
  if (beginRunningMove(simulation, owner, { kind: request.kind, stick })) delete simulation.ball.strike;
}

function startManualSkill(simulation, owner, request) {
  const defender = nearestSimulationSkillDefender(simulation, owner);
  if (!defender) return;
  delete simulation.ball.strike;
  simulation.ownerDecision.dribble ??= { target: { ...owner.position } };
  beginSimulationCarrySkill(simulation, owner, { kind: request.kind, defenderId: defender.id });
}

export function finishManualAction(simulation, owner, control) {
  if (control.receiver) return finishManualPass(simulation, owner, control);
  followSimulationBallOwner(simulation);
  if (control.action === 'dash' && !simulation.ball.carry?.skill) return pushSimulationBallAhead(simulation,owner,control.stick);
  if (control.action === 'shot') return finishManualShot(simulation, owner, control.request);
  if (simulation.ownerDecision.selected !== 'dribble') return endSimulationCarry(simulation);
  finishManualCarry(simulation, owner, control);
}

function finishManualCarry(simulation, owner, control) {
  const skill = !!simulation.ball.carry?.skill;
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
  if (keepsAtTackle(player) || continueRun(players, control) || !canSteer(player)) return;
  const { ownerId, carry, heldBy } = simulation.ball, carrier = ownerId ?? carry?.playerId;
  if (player.id === carrier || heldBy) return;
  if (control.defend) runAtTheirBall(simulation, player, { ...control, victim: players.get(carrier) });
  else runWithoutBall(simulation, player, control);
}

function runAtTheirBall(simulation, player, asked) {
  const control = asked.career && asked.victim ? steadyAtBall(simulation, player, asked) : asked;
  if (!defendBall(simulation, player, control)) runWithoutBall(simulation, player, control);
}

function runWithoutBall(simulation, player, control) {
  if (runUnderBall(simulation, player, control)) return;
  if (isLetGo(control)) shadowBall(simulation, player, control);
  else if (!runAtLooseBall(simulation, player, control)) followStick(player, control);
}

const isLetGo = ({ defend, career, stick }) => defend && career && !stick.strength;

function followStick(player, { stick, run }) {
  const reach = SANTRA_DATA.stick.reach * stick.strength;
  player.motionMode = 'manualSteering';
  player.gait = run ? 'sprint' : 'run';
  player.target = { x: player.position.x + reach * stick.x, y: player.position.y + reach * stick.y };
}

function canSteer(player) {
  return player && player.slot !== 'GK' && !player.duel.tackle && !player.sentOff;
}

function defendBall(simulation, player, asked) {
  if (player.duel.state === 'grounded') return true;
  const request = timedByFinger(simulation, player, asked);
  if (staysInShoulderRun(simulation, player, request)) { runShoulderToShoulder(player, request.victim); return true; }
  if (standsUpToHim(player, request)) { stepUpToHim(player, request); return true; }
  if (request.action === 'press' || request.action === 'track') return trackBall(simulation, player, request);
  if (usesManualShoulder(player,request)) {
    prepareOwnedBallShoulder(simulation, player, request.victim);
    return false;
  }
  if (request.action === 'slide' || request.action === 'tackle') tryManualTackle(simulation, player, request);
  return !!player.duel.tackle;
}

const timedByFinger = (simulation, player, asked) => asked.career && !usesManualShoulder(player, asked) ? timeFoot(simulation, player, asked) : asked;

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
