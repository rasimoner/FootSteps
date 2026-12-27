import { recoverSimulationDefender } from './duel-state.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { emitSimulationEvent, settleSimulationPass } from './ball-events.js';
import { endSimulationCarry } from './dribbling.js';
import { acquireSimulationBall } from './ball-possession.js';
import { releaseSimulationPass } from './pass-execution.js';
import { integrateSimPlayer, faceSimulationPlayer } from './player-movement.js';
import { separateSimulationBodies } from './body-contact.js';
import { pointDistance } from './geometry.js';
import { isKeeperDown, landBeatenKeepers, standKeeperUp } from './keeper-fall.js';
import { isPostGoalKickoff, usesNaturalMatchClock } from './simulation-clock.js';

import { shouldDelayFinalWhistle } from './final-whistle.js';
import { manualRestartPass } from './manual-strike.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { beginDeadBallPass, deadBallStance } from './dead-ball-pass.js';
import { lyingStill } from './ball-motion.js';

export function createSimulationMatch(input) {
  return { enabled: input.match === true, phase: input.match === true && input.ball.ownerId == null ? 'kickoff' : 'playing', half: 1,
    score: Object.fromEntries(input.teams.map(team => [team.id, 0])), kickoffTeamId: input.teams[0].id, phaseSinceTick: 0,
    firstKickoffTeamId: input.teams[0].id, restart: null };
}

export function prepareSimulationMatch(simulation, control) {
  const match = simulation.match;
  if (matchClockStopped(simulation)) return true;
  if (!match.enabled && match.phase !== 'goal') return false;
  if (match.phase === 'playing') return false;
  if (match.phase === 'goal' && usesNaturalMatchClock(simulation)) return prepareCareerGoalRestart(simulation);
  prepareKickoffPlayers(simulation);
  for (const team of simulation.teams) for (const player of team.players) { recoverSimulationDefender(simulation, player); integrateSimPlayer(player); }
  separateSimulationBodies(simulation);
  faceKickoffReceiver(simulation);
  acceptKickoffInput(match.restart, control);
  if (kickoffReady(simulation)) stageKickoff(simulation, control);
  return true;
}

function prepareCareerGoalRestart(simulation) {
  const elapsed = (simulation.tick - simulation.match.phaseSinceTick) * MATCH_SIM_DATA.clock.stepSeconds;
  if (elapsed < MATCH_SIM_DATA.match.goalPauseSeconds) {
    simulation.match.restart ??= kickoffParticipants(simulation);
    landBeatenKeepers(simulation);
    return true;
  }
  relocateTeamsToKickoff(simulation);
  simulation.match.phase = 'kickoff';
  simulation.match.phaseSinceTick = simulation.tick;
  return true;
}

export function recordSimulationGoal(simulation, crossing) {
  const ball = simulation.ball, shot = ball.shot, match = simulation.match;
  if (!shot) return;
  undoUnsuccessfulSave(simulation, shot);
  match.score[shot.teamId]++;
  simulation.statistics.teams[shot.teamId].goals++;
  emitSimulationEvent(simulation, { type: 'goal', time: crossing.time, fromId: shot.fromId, toId: shot.assistId,
    fromPos: { ...simulation.events[shot.eventIndex].fromPos }, toPos: { ...crossing.position }, height: crossing.height,
    teamId: shot.teamId, assistId: shot.assistId, shotId: shot.eventIndex, success: true, score: { ...match.score }, ballOver: crossing.ball });
  const conceding = simulation.teams.find(team => team.id !== shot.teamId);
  stopSimulationAttack(simulation);
  match.kickoffTeamId = conceding.id;
  match.phaseSinceTick = simulation.tick;
  match.phase = 'goal';
  match.restart = null;
}

function beginSimulationHalf(simulation) {
  stopSimulationAttack(simulation);
  for (const team of simulation.teams) team.direction *= -1;
  Object.assign(simulation.match, { half: 2, phase: 'half', phaseSinceTick: simulation.tick, restart: null,
    kickoffTeamId: simulation.teams.find(team => team.id !== simulation.match.firstKickoffTeamId).id });
  emitSimulationEvent(simulation, { type: 'half', fromPos: { x: 0, y: 0 }, toPos: { x: 0, y: 0 }, success: true, half: 2 });
  if (usesNaturalMatchClock(simulation)) relocateTeamsToKickoff(simulation);
}

// The teams swap ends during the break; nobody needs to watch a squad jog the length of the pitch, so they start in place.
export function relocateTeamsToKickoff(simulation) {
  prepareKickoffPlayers(simulation);
  for (const team of simulation.teams) for (const player of team.players) {
    player.position = { ...player.target };
    player.velocity = { x: 0, y: 0 };
    player.heading = team.direction > 0 ? 0 : Math.PI;
    if (isKeeperDown(player)) standKeeperUp(simulation, player);
  }
  if (usesCareerGameplayRules(simulation)) {
    const { taker, receiver } = kickoffPair(simulation);
    taker.heading = Math.atan2(receiver.position.y - taker.position.y, receiver.position.x - taker.position.x);
  }
}

function endSimulationMatch(simulation) {
  stopSimulationAttack(simulation);
  simulation.match.phase = 'ended';
  emitSimulationEvent(simulation, { type: 'end', fromPos: { ...simulation.ball.position }, toPos: { ...simulation.ball.position }, success: true, score: { ...simulation.match.score } });
}

function stopSimulationAttack(simulation) {
  settleSimulationPass(simulation, { position: simulation.ball.position, controlled: false });
  endSimulationCarry(simulation);
  Object.assign(simulation.ball, { ownerId: null, heldBy: null, flight: null, shot: null, assist: null, carry: null, restart: null, ...lyingStill() });
  if (simulation.ball.control) simulation.ball.control = null;
  delete simulation.ball.keeperPunt;
  delete simulation.ball.keeperThrow;
  simulation.referee.advantage = null;
  simulation.referee.stoppage = null;
  simulation.ownerDecision.selected = null;
  simulation.passing = { options: [], selected: null, requested: null, nextEvaluationTick: simulation.tick };
  for (const team of simulation.teams) for (const player of team.players) {
    player.duel.tackle = null;
    player.motionMode = null;
    if (player.slot === 'GK' && player.keeper.puntRecoveryUntilTick != null) delete player.keeper.puntRecoveryUntilTick;
  }
}

function prepareKickoffPlayers(simulation) {
  const match = simulation.match;
  if (!match.restart) match.restart = kickoffParticipants(simulation);
  for (const team of simulation.teams) for (const player of team.players) {
    player.target = kickoffTarget(simulation, team, player);
    player.gait = 'sprint';
    player.motionMode = null;
  }
  simulation.ball.position = { x: 0, y: 0 };
  simulation.ball.teamId = match.kickoffTeamId;
}

function kickoffParticipants(simulation) {
  const team = simulation.teams.find(candidate => candidate.id === simulation.match.kickoffTeamId);
  const players = team.players.filter(player => player.slot !== 'GK' && !player.sentOff);
  const taker = players.reduce((best, player) => player.anchor.x > best.anchor.x ? player : best);
  const target = { x: -MATCH_SIM_DATA.match.kickoffReceiverBack * team.direction, y: MATCH_SIM_DATA.match.kickoffReceiverSide };
  const receiver = players.filter(player => player.id !== taker.id).reduce((best, player) => pointDistance(player.position, target) < pointDistance(best.position, target) ? player : best);
  return { takerId: taker.id, receiverId: receiver.id };
}

function kickoffTarget(simulation, team, player) {
  const settings = MATCH_SIM_DATA.match, restart = simulation.match.restart;
  const receiving = { x: -settings.kickoffReceiverBack * team.direction, y: settings.kickoffReceiverSide };
  if (player.id === restart.takerId) return usesCareerGameplayRules(simulation) ? deadBallStance({ x: 0, y: 0 }, receiving) : { x: 0, y: 0 };
  if (player.id === restart.receiverId) return receiving;
  if (player.slot === 'GK') return { x: (-MATCH_SIM_DATA.pitch.length / 2 + MATCH_SIM_DATA.goalkeeper.threatDepth) * team.direction, y: 0 };
  const localX = Math.min(-settings.kickoffOwnHalfMargin, player.anchor.x * MATCH_SIM_DATA.shape.attacking.length - MATCH_SIM_DATA.shape.attacking.length / 2);
  const y = player.anchor.y * MATCH_SIM_DATA.shape.defending.width;
  const x = team.id !== simulation.match.kickoffTeamId && Math.hypot(localX, y) < MATCH_SIM_DATA.pitch.centerCircleRadius + settings.kickoffPositionTolerance ? -MATCH_SIM_DATA.pitch.centerCircleRadius - settings.kickoffPositionTolerance : localX;
  return { x: x * team.direction, y };
}

function kickoffReady(simulation) {
  if (isPostGoalKickoff(simulation)) return postGoalKickoffReady(simulation);
  if (simulation.match.phase === 'kickoff' && simulation.match.restart.input) return kickoffPairSettled(simulation);
  const settings = MATCH_SIM_DATA.match, match = simulation.match;
  const pause = match.phase === 'goal' ? settings.goalPauseSeconds : match.phase === 'half' ? settings.halfPauseSeconds : settings.kickoffMinimumSeconds;
  if ((simulation.tick - match.phaseSinceTick) * MATCH_SIM_DATA.clock.stepSeconds < pause || !kickoffPairSettled(simulation)) return false;
  return simulation.teams.every(team => team.players.filter(player => !player.sentOff).every(player => {
    const distance = pointDistance(player.position, player.target);
    const ownHalf = player.id === match.restart.takerId || player.position.x * team.direction <= MATCH_SIM_DATA.clock.epsilon;
    const outsideCircle = team.id === match.kickoffTeamId || Math.hypot(player.position.x, player.position.y) >= MATCH_SIM_DATA.pitch.centerCircleRadius;
    return distance <= Math.min(settings.kickoffPositionTolerance, MATCH_SIM_DATA.ball.controlRadius) && ownHalf && outsideCircle;
  }));
}

function postGoalKickoffReady(simulation) {
  const elapsed = (simulation.tick - simulation.match.phaseSinceTick) * MATCH_SIM_DATA.clock.stepSeconds;
  return elapsed >= MATCH_SIM_DATA.match.kickoffMinimumSeconds && kickoffPairSettled(simulation);
}

function acceptKickoffInput(restart, control) {
  if (control?.restart && restart.takerId === control.playerId) restart.input = control.restart;
}

function stageKickoff(simulation, control) {
  const { takerId: taker, input } = simulation.match.restart;
  if (control?.derby && control.playerId === taker && !input) {
    // A ready restart must stay settled while waiting for the player's input.
    if (usesNaturalMatchClock(simulation)) relocateTeamsToKickoff(simulation);
    control.waiting = 'kickoff';
    return;
  }
  releaseSimulationKickoff(simulation, input);
}

function releaseSimulationKickoff(simulation, input) {
  const team = simulation.teams.find(candidate => candidate.id === simulation.match.kickoffTeamId);
  const restart = simulation.match.restart, { taker, receiver } = kickoffPair(simulation);
  acquireSimulationBall(simulation, taker);
  simulation.ball.position = { x: 0, y: 0 };
  const pass = input ? manualRestartPass(simulation, { ...restart, position: simulation.ball.position, kind: 'kickoff', teamId: team.id }, input)
    : { toId: receiver.id, target: { ...receiver.position }, lofted: false };
  emitSimulationEvent(simulation, { type: 'kickoff', fromId: taker.id, toId: pass.toId, teamId: team.id,
    fromPos: { x: 0, y: 0 }, toPos: { ...pass.target }, success: true, half: simulation.match.half });
  if (usesCareerGameplayRules(simulation)) beginDeadBallPass(simulation, taker, pass);
  else releaseSimulationPass(simulation, taker, pass);
  simulation.match.phase = 'playing';
  simulation.match.restart = null;
}

function kickoffPair(simulation) {
  const { takerId, receiverId } = simulation.match.restart;
  const team = simulation.teams.find(candidate => candidate.id === simulation.match.kickoffTeamId), find = id => team.players.find(player => player.id === id);
  return { taker: find(takerId), receiver: find(receiverId) };
}

// The taker waits on the far side of the ball, looking at the man he will play it to.
function faceKickoffReceiver(simulation) {
  if (!usesCareerGameplayRules(simulation)) return;
  const { taker, receiver } = kickoffPair(simulation);
  if (pointDistance(taker.position, taker.target) <= MATCH_SIM_DATA.movement.arrivalRadius) faceSimulationPlayer(taker, receiver.position);
}

function matchClockStopped(simulation) {
  const match = simulation.match;
  if (!match.enabled) return false;
  if (simulation.matchTime >= MATCH_SIM_DATA.match.fullSeconds) return prepareFullTime(simulation);
  if (simulation.matchTime >= MATCH_SIM_DATA.match.halfSeconds && match.half === 1) beginSimulationHalf(simulation);
  return false;
}

function prepareFullTime(simulation) {
  if (shouldDelayFinalWhistle(simulation)) return simulation.match.phase === 'goal';
  endSimulationMatch(simulation);
  return true;
}

function undoUnsuccessfulSave(simulation, shot) {
  if (shot.saveEventIndex == null) return;
  const save = simulation.events[shot.saveEventIndex];
  const keeperTeam = simulation.teams.find(team => team.players.some(player => player.id === save.fromId));
  if (save.onTarget) simulation.statistics.teams[keeperTeam.id].saves--;
  save.success = false;
  save.goalAfterTouch = true;
  simulation.events[shot.eventIndex].keeper.saved = false;
}

function kickoffPairSettled(simulation) {
  const restart = simulation.match.restart;
  return simulation.teams.flatMap(team => team.players).filter(player => player.id === restart.takerId || player.id === restart.receiverId)
    .every(player => Math.hypot(player.velocity.x, player.velocity.y) <= MATCH_SIM_DATA.match.kickoffReadySpeed);
}
